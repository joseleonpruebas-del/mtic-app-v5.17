// ===== Google Drive: inicio de sesión por código (OAuth «dispositivo»), carpeta única «MinTIC Mantenimientos» con una subcarpeta por IB.
// Sube cada Excel apenas se genera y las fotos tomadas con la app. Subida automática o manual (botón Sincronizar).
// Las credenciales y la sesión se guardan en claves «gd_*» (no entran en los respaldos).
const GDS='https://www.googleapis.com/auth/drive.file',GDROOT='MinTIC Mantenimientos';
const GDA={get:()=>LS.g('gd_auth')||{},set:o=>LS.s('gd_auth',o),clear:()=>{const a=GDA.get();LS.s('gd_auth',{cid:a.cid,sec:a.sec})}};
const GDC={get:()=>Object.assign({auto:true,f:{},last:0,err:''},LS.g('gd_cfg')||{}),set:o=>LS.s('gd_cfg',o)};
const GDQ={get:()=>LS.g('gd_q')||[],set:q=>LS.s('gd_q',q)};
let GDBUSY=false,GDFLOW=null;
const gdIn=()=>{const a=GDA.get();return !!(a.refresh||a.nat)};
const gdOn=()=>gdIn();
const gdSan=s=>String(s||'').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,90);

async function gdForm(url,obj){
 const body=new URLSearchParams(obj).toString();
 try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});return await r.json()}
 catch(e){const H=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.CapacitorHttp;if(!H)throw new Error('Sin conexión con Google');const r=await H.post({url,headers:{'Content-Type':'application/x-www-form-urlencoded'},data:obj});return typeof r.data==='string'?JSON.parse(r.data):r.data}}
async function gdToken(force){
 const a=GDA.get();if(!a.refresh&&!a.nat)throw new Error('Inicia sesión en Google Drive');
 if(!force&&a.at&&a.exp>Date.now()+60000)return a.at;
 if(a.nat){const D=PL('Drive');if(!D)throw new Error('La conexión con la cuenta del teléfono no está disponible.');
  const r=await D.token({account:a.user});a.at=r.accessToken;a.exp=Date.now()+55*60000;GDA.set(a);return a.at}
 const r=await gdForm('https://oauth2.googleapis.com/token',{client_id:a.cid,client_secret:a.sec,refresh_token:a.refresh,grant_type:'refresh_token'});
 if(!r.access_token){if(r.error==='invalid_grant'){GDA.clear();throw new Error('La sesión de Google venció. Vuelve a iniciar sesión.')}throw new Error(r.error_description||r.error||'No se pudo renovar la sesión')}
 a.at=r.access_token;a.exp=Date.now()+(r.expires_in||3600)*1000;GDA.set(a);return a.at}
async function gdApi(url,opt,retry){
 const t=await gdToken(),o=Object.assign({},opt||{});o.headers=Object.assign({Authorization:'Bearer '+t},o.headers||{});
 const r=await fetch(url,o);
 if(r.status===401&&!retry){await gdToken(true);return gdApi(url,opt,true)}
 return r}
async function gdJson(url,opt){const r=await gdApi(url,opt);const t=await r.text();let j={};try{j=JSON.parse(t)}catch(e){}if(!r.ok){const e=new Error((j.error&&j.error.message)||('Drive respondió '+r.status));e.status=r.status;throw e}return j}
const gdQ=s=>String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
async function gdFolder(name,parent,cacheKey){
 const c=GDC.get();if(c.f[cacheKey])return c.f[cacheKey];
 let q="mimeType='application/vnd.google-apps.folder' and trashed=false and name='"+gdQ(name)+"'"+(parent?" and '"+parent+"' in parents":'');
 const l=await gdJson('https://www.googleapis.com/drive/v3/files?fields=files(id)&pageSize=5&q='+encodeURIComponent(q));
 let id=l.files&&l.files[0]&&l.files[0].id;
 if(!id){const m={name,mimeType:'application/vnd.google-apps.folder'};if(parent)m.parents=[parent];id=(await gdJson('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m)})).id}
 const c2=GDC.get();c2.f[cacheKey]=id;GDC.set(c2);return id}
async function gdPath(ib,sub){
 const root=await gdFolder(GDROOT,null,'root'),fi=await gdFolder('IB '+ib,root,'IB '+ib);
 return sub?gdFolder(sub,fi,'IB '+ib+'/'+sub):fi}
async function gdPut(parent,name,mime,blob){
 const q="trashed=false and name='"+gdQ(name)+"' and '"+parent+"' in parents",l=await gdJson('https://www.googleapis.com/drive/v3/files?fields=files(id)&pageSize=1&q='+encodeURIComponent(q)),ex=l.files&&l.files[0]&&l.files[0].id;
 const url=ex?'https://www.googleapis.com/upload/drive/v3/files/'+ex+'?uploadType=resumable&fields=id':'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id';
 const meta=ex?{name}:{name,parents:[parent]};
 const ini=await gdApi(url,{method:ex?'PATCH':'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime},body:JSON.stringify(meta)});
 if(!ini.ok){const e=new Error('Drive no aceptó el archivo ('+ini.status+')');e.status=ini.status;throw e}
 const loc=ini.headers.get('Location');if(!loc)throw new Error('Drive no devolvió la dirección de subida');
 const up=await fetch(loc,{method:'PUT',headers:{'Content-Type':mime},body:blob});
 if(!up.ok){const e=new Error('Falló la subida ('+up.status+')');e.status=up.status;throw e}
 return true}
function gdBlob(v,mime){
 if(v&&v.d){const m=String(v.d).split(',');const bin=atob(m[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:'image/jpeg'})}
 return v instanceof Blob?v:new Blob([v],{type:mime})}
async function gdOne(it){
 const v=await idbGet(it.store,it.key);if(v==null)return 'skip';
 const blob=gdBlob(v,it.mime);
 for(let t=0;t<2;t++){
  try{const parent=await gdPath(it.ib,it.sub);await gdPut(parent,it.name,it.mime,blob);return 'ok'}
  catch(e){if(t===0&&(e.status===404||e.status===403)){const c=GDC.get();c.f={};GDC.set(c);continue}throw e}}}
function gdSay(t){const n=document.getElementById('gd-st');if(n)n.textContent=t}
async function gdRun(manual){
 if(GDBUSY||!gdIn())return;if(!manual&&!GDC.get().auto)return;
 if(navigator.onLine===false){if(manual)gdSay('Sin conexión: se subirá cuando haya internet.');return}
 GDBUSY=true;let ok=0,err='';
 try{
  while(true){
   const q=GDQ.get();if(!q.length)break;const it=q[0];
   gdSay('Subiendo a Drive… '+it.name+' ('+q.length+' pendientes)');
   let r;try{r=await gdOne(it)}catch(e){it.tries=(it.tries||0)+1;err=(e&&e.message)||String(e);const q2=GDQ.get();if(q2[0]&&q2[0].key===it.key&&q2[0].name===it.name){if(it.tries>=5||/vencid|inicia sesi/i.test(err)){q2.shift()}else q2[0]=it;GDQ.set(q2)}if(/Failed to fetch|NetworkError|conexi/i.test(err)){err='Sin conexión con Drive. Se reintentará.';break}if(/vencid|inicia sesi/i.test(err))break;continue}
   const q3=GDQ.get();if(q3[0]&&q3[0].key===it.key&&q3[0].name===it.name)q3.shift();else{const i=q3.findIndex(x=>x.key===it.key&&x.name===it.name);if(i>=0)q3.splice(i,1)}GDQ.set(q3);
   if(it.store==='xl'&&String(it.key).startsWith('gdq|'))await idbDel('xl',it.key);
   if(r==='ok')ok++}
 }finally{GDBUSY=false}
 const c=GDC.get();if(ok)c.last=Date.now();c.err=err;GDC.set(c);gdRender();
 if(ok&&manual){toast('Drive: '+ok+' archivo'+(ok===1?'':'s')+' subido'+(ok===1?'':'s'));setTimeout(()=>toast(''),3000)}}
function gdEnq(it){const q=GDQ.get().filter(x=>!(x.key===it.key&&x.name===it.name));q.push(Object.assign({tries:0},it));GDQ.set(q)}
async function gdEnqFile(ib,f){
 const v=f.load?await f.load():f.u8;if(!v)return;const key='gdq|'+Date.now()+'|'+f.fn;
 await idbPut('xl',key,v);gdEnq({ib,sub:'',name:gdSan(f.fn)+(/\.(xlsx|xlsm)$/i.test(f.fn)?'':''),store:'xl',key,mime:f.mime||(/\.xlsm$/i.test(f.fn)?'application/vnd.ms-excel.sheet.macroEnabled.12':XLSX_T)})}
function gdPhotoName(j,ns,k){
 let l=k;try{if(ns==='x'&&typeof mPlan==='function'&&MCUR){const e=mPlan().pho.find(x=>x.key===k);if(e)l=e.name+' '+(e.r&&e.r.cap||'')}else{const s=slotOf(ns,k);if(s&&s.s&&s.s.l)l=s.s.l;else if(ns==='p'&&F.P_SLOTS[+k])l=F.P_SLOTS[+k].l}}catch(e){}
 return gdSan((j.f&&j.f.fecha||today())+' '+(SDBFMT[j.mode]||j.mode)+' '+l+' ['+ns+k+']')+'.jpg'}
function gdEnqPhoto(j,ns,k){if(!gdIn()||!j)return;gdEnq({ib:j.ib,sub:'Fotos',name:gdPhotoName(j,ns,k),store:'ph',key:(typeof photoPrefix==='function'?photoPrefix(j):j.ib+'|')+ns+'|'+k,mime:'image/jpeg'});gdRun(false)}
async function gdScanAll(){
 let n=0;
 for(const ib of Object.keys(JI)){
  for(const w of (JI[ib].works||[])){const j=LS.g(workKey(ib,w.id));if(!j)continue;
   for(const [k,v] of await idbRange('ph',photoPrefix(j))){if(!v||!v.d)continue;const s=String(k).split('|'),off=j.id?2:1;if(s[off]==='x'&&!(MCUR&&job&&job.id===j.id))continue;gdEnq({ib,sub:'Fotos',name:gdPhotoName(j,s[off],s[off+1]),store:'ph',key:k,mime:'image/jpeg'});n++}}
  for(const x of (JI[ib].xl||[])){const v=await idbGet('xl',x.id);if(v){gdEnq({ib,sub:'',name:gdSan(x.fn),store:'xl',key:x.id,mime:/\.xlsm$/i.test(x.fn)?'application/vnd.ms-excel.sheet.macroEnabled.12':XLSX_T});n++}}}
 return n}

// --- enganches: Excel generados y fotos tomadas
{const _g=guardar;guardar=async function(files,opt){
  try{if(gdIn()&&job&&job.ib){let n=0;for(const f of files)if(/\.(xlsx|xlsm)$/i.test(f.fn)){await gdEnqFile(job.ib,f);n++}if(n)gdRun(false)}}catch(e){}
  return _g.apply(this,arguments)}}
{const _p=proc;proc=async function(ns,k,fl,mk){const r=await _p.apply(this,arguments);if(mk&&job)gdEnqPhoto(job,ns,k);return r}}
{const _t=tomar;tomar=async function(ns,k){const b=PH[ns]&&PH[ns][k];const r=await _t.apply(this,arguments);if(job&&PH[ns]&&PH[ns][k]&&PH[ns][k]!==b)gdEnqPhoto(job,ns,k);return r}}
window.addEventListener('online',()=>gdRun(false));
setTimeout(()=>gdRun(false),4000);

// --- inicio de sesión por código
async function gdLogin(){
 const a=GDA.get();if(!a.cid||!a.sec)return alert('Escribe el ID de cliente y el secreto de Google.');
 gdSay('Pidiendo el código a Google…');
 const r=await gdForm('https://oauth2.googleapis.com/device/code',{client_id:a.cid,scope:GDS});
 if(!r.device_code)return alert('Google no entregó el código: '+(r.error_description||r.error||'revisa el ID de cliente (debe ser de tipo «Televisores y dispositivos de entrada limitada»).'));
 GDFLOW={code:r.user_code,url:r.verification_url||'https://www.google.com/device',dev:r.device_code,exp:Date.now()+(r.expires_in||1800)*1000,iv:Math.max(3,r.interval||5),stop:false,msg:'Esperando que autorices en Google…'};
 gdRender();gdPoll()}
async function gdPick(){
 const D=PL('Drive');if(!D)return alert('Esta opción solo funciona en la app instalada en el teléfono.');
 gdSay('Elige la cuenta…');
 const r=await D.pick(),a=GDA.get();
 if(a.user&&a.user!==r.account){const c=GDC.get();c.f={};GDC.set(c);GDQ.set([])}
 a.nat=1;a.user=r.account;a.at=r.accessToken;a.exp=Date.now()+55*60000;a.refresh='';GDA.set(a);GDFLOW=null;gdRender();gdRun(false)}
async function gdPoll(){
 const f=GDFLOW;if(!f)return;
 while(GDFLOW===f&&!f.stop){
  await new Promise(r=>setTimeout(r,f.iv*1000));if(GDFLOW!==f||f.stop)return;
  if(Date.now()>f.exp){GDFLOW=null;gdRender('El código venció. Inicia el proceso otra vez.');return}
  const a=GDA.get();let r;try{r=await gdForm('https://oauth2.googleapis.com/token',{client_id:a.cid,client_secret:a.sec,device_code:f.dev,grant_type:'urn:ietf:params:oauth:grant-type:device_code'})}catch(e){continue}
  if(r.access_token){a.at=r.access_token;a.exp=Date.now()+(r.expires_in||3600)*1000;a.refresh=r.refresh_token;a.user='';GDA.set(a);GDFLOW=null;
   try{const u=await gdJson('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)');a.user=(u.user&&(u.user.emailAddress||u.user.displayName))||'';GDA.set(a)}catch(e){}
   gdRender();gdRun(false);return}
  if(r.error==='slow_down')f.iv+=5;
  else if(r.error&&r.error!=='authorization_pending'){GDFLOW=null;gdRender('Google rechazó el acceso: '+(r.error_description||r.error));return}}}
function gdRender(note){
 let sec=document.getElementById('gd-sec');
 if(!sec){const ref=[...document.querySelectorAll('#app .s')].find(s=>/Datos y almacenamiento/.test(s.textContent));if(!ref)return;ref.insertAdjacentHTML('beforebegin','<div class="s" id="gd-sec"></div>');sec=document.getElementById('gd-sec')}
 const a=GDA.get(),c=GDC.get(),n=GDQ.get().length,when=c.last?new Date(c.last).toLocaleString('es-CO'):'Aún no se ha subido nada';
 let h='<h2>Google Drive</h2>';
 if(GDFLOW){h+='<div class="m">1) Abre <b>'+esc(GDFLOW.url)+'</b> en cualquier navegador e inicia sesión con tu cuenta de Google.<br>2) Escribe este código:</div><div style="font-size:26px;font-weight:700;letter-spacing:3px;margin:8px 0">'+esc(GDFLOW.code)+'</div><div class="r"><button data-x="gd-open">Abrir la página</button><button data-x="gd-copy">Copiar código</button><button data-x="gd-cancel">Cancelar</button></div><div class="m">'+esc(GDFLOW.msg)+'</div>'}
 else if(!gdIn()){h+=(PL('Drive')?'<div class="m">Sincroniza los Excel y las fotos con tu Google Drive, en la carpeta «'+GDROOT+'» con una subcarpeta por IB. Elige una de las cuentas de Google que ya tienes en el teléfono.</div><button class="p" data-x="gd-pick" style="margin-top:8px">Conectar con una cuenta del teléfono</button>'+(note?'<div class="m">'+esc(note)+'</div>':'')+'<details style="margin-top:10px"><summary class="m">Otro método: código de Google (avanzado)</summary>':'')+'<div class="m">Sincroniza los Excel y las fotos con tu Google Drive, en la carpeta «'+GDROOT+'» con una subcarpeta por IB. La app solo ve lo que ella misma sube. Necesitas un cliente OAuth de tipo «Televisores y dispositivos de entrada limitada» (ver LEEME).</div><label>ID de cliente de Google<input data-gd="cid" autocomplete="off" value="'+esc(a.cid||'')+'"></label><label>Secreto del cliente<input data-gd="sec" autocomplete="off" value="'+esc(a.sec||'')+'"></label><button class="p" data-x="gd-login" style="margin-top:8px">Guardar e iniciar sesión</button>'+(PL('Drive')?'</details>':(note?'<div class="m">'+esc(note)+'</div>':''))}
 else{h+='<div class="m">Conectado'+(a.user?' como <b>'+esc(a.user)+'</b>':'')+'. Carpeta: «'+GDROOT+'» (una subcarpeta por IB).</div><label>Subida<select data-gd="auto"><option value="1"'+(c.auto?' selected':'')+'>Automática: apenas se genera un Excel o se toma una foto</option><option value="0"'+(!c.auto?' selected':'')+'>Manual: solo con el botón Sincronizar</option></select></label><div class="r" style="margin-top:8px"><button class="p" data-x="gd-sync">Sincronizar ahora</button><button data-x="gd-all">Subir todo lo guardado</button>'+(a.nat&&PL('Drive')?'<button data-x="gd-pick">Cambiar de cuenta</button>':'')+'<button data-x="gd-out">Cerrar sesión</button></div><div class="m" id="gd-st">Pendientes por subir: '+n+' · Última subida: '+esc(when)+(c.err?' · '+esc(c.err):'')+'</div>'+(note?'<div class="m">'+esc(note)+'</div>':'')}
 sec.innerHTML=h}
{const _o=opt;opt=async function(){await _o.apply(this,arguments);gdRender()}}
document.addEventListener('input',e=>{const d=e.target.dataset;if(d&&(d.gd==='cid'||d.gd==='sec')){const a=GDA.get();a[d.gd]=e.target.value.trim();GDA.set(a)}});
document.addEventListener('change',e=>{const d=e.target.dataset;if(d&&d.gd==='auto'){const c=GDC.get();c.auto=e.target.value==='1';GDC.set(c);if(c.auto)gdRun(false)}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-x]');if(!b)return;const x=b.dataset.x;if(!/^gd-/.test(x))return;
 try{
  if(x==='gd-login')await gdLogin();
  else if(x==='gd-pick')await gdPick();
  else if(x==='gd-open')window.open(GDFLOW&&GDFLOW.url||'https://www.google.com/device','_blank');
  else if(x==='gd-copy'){try{await navigator.clipboard.writeText(GDFLOW.code)}catch(er){}toast('Código copiado');setTimeout(()=>toast(''),1500)}
  else if(x==='gd-cancel'){GDFLOW=null;gdRender()}
  else if(x==='gd-sync')await gdRun(true);
  else if(x==='gd-all'){const n=await gdScanAll();gdRender(n+' archivos en cola.');await gdRun(true)}
  else if(x==='gd-out'){if(confirm('¿Cerrar la sesión de Google Drive? Los archivos que ya subiste se quedan en tu Drive.')){GDA.clear();GDQ.set([]);const c=GDC.get();c.f={};GDC.set(c);gdRender()}}
 }catch(er){gdSay('No se pudo completar: '+(er.message||er));alert('Google Drive: '+(er.message||er))}
});
