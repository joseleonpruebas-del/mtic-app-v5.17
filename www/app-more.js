// ===== v5.20 (parte 2): papelera, espacio bajo, respaldo diario a Drive, pendientes y visitados, sedes cercanas, vista previa con firma, modo oscuro, validación de seriales
document.head.insertAdjacentHTML('beforeend','<style>.pv-sig canvas{width:100%;height:120px;border:1px dashed var(--br);border-radius:8px;background:#fff;touch-action:none;display:block;margin:6px 0}.pv-sig label{display:block;margin:4px 0}.pv-sig input[type=radio]{width:auto;margin-right:6px}.mo-row{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--br)}.mo-row:last-child{border:0}.mo-row .m{margin:0}.mo-warn{background:#fff4e5;color:#7a4b00;border:1px solid #f0c27b;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:13px}[data-theme=dark] .mo-warn{background:#3a2c14;color:#f5d9a6;border-color:#6b5224}</style>');
const HAV=(a,b,c,d)=>{const R=6371,r=x=>x*Math.PI/180,dl=r(c-a),dn=r(d-b),h=Math.sin(dl/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const mapsUrl=(la,lo)=>'https://www.google.com/maps/search/?api=1&query='+la+','+lo;
const openUrl=u=>{try{window.open(u,'_system')}catch(e){location.href=u}};
const numsOf=v=>(String(v||'').match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);

// ---------- Modo oscuro / normal
function applyTheme(){const t=LS.g('mtic_theme')||'auto',r=document.documentElement;if(t==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',t)}
applyTheme();

// ---------- Papelera (7 días)
const TR={get:()=>LS.g('mtic_trash')||[],set:a=>LS.s('mtic_trash',a)};
const trKey=(t,k)=>'trash|'+t+'|'+k;
async function trMove(id,store,k,to){const v=await idbGet(store,k);if(v==null)return null;await idbPut(store==='xl'?'xl':'ph',trKey(id,k),v);return{s:store==='xl'?'xl':'ph',k,to}}
async function trDrop(t){for(const e of t.keys||[])await idbDel(e.s,trKey(t.id,e.k));try{localStorage.removeItem('mtic_trashd_'+t.id)}catch(e){}}
async function trPurge(){const cut=Date.now()-7*864e5,keep=[];for(const t of TR.get()){if(t.ts<cut)await trDrop(t);else keep.push(t)}TR.set(keep)}
const trAdd=t=>{const a=TR.get();a.push(t);TR.set(a)};
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=delib],[data-x=xd],[data-x=gallery-delete]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();const d=b.dataset,id=Date.now().toString(36)+Math.random().toString(36).slice(2,5);
 if(d.x==='gallery-delete'){if(!confirm('¿Borrar esta foto de la biblioteca de la app?\n\nQueda 7 días en la Papelera por si quieres restaurarla.'))return;
  const k=await trMove(id,'gallery',d.id,'gallery');if(!k)return alert('No se encontró la foto.');trAdd({id,type:'gal',label:'Foto de la biblioteca',ts:Date.now(),keys:[{s:'ph',k:d.id,to:'gallery'}]});await idbDel('gallery',d.id);await galleryScreen()}
 else if(d.x==='xd'){if(!confirm('¿Borrar este archivo guardado?\n\nQueda 7 días en la Papelera por si quieres restaurarlo.'))return;
  const meta=((JI[d.ib]&&JI[d.ib].xl)||[]).find(y=>y.id===d.id)||null,k=await trMove(id,'xl',d.id,'xl');
  trAdd({id,type:'xl',label:'Archivo Excel'+(meta&&meta.name?' · '+meta.name:'')+' · IB '+d.ib,ts:Date.now(),ib:d.ib,meta,keys:k?[{s:'xl',k:d.id,to:'xl'}]:[]});
  await idbDel('xl',d.id);JI[d.ib].xl=JI[d.ib].xl.filter(y=>y.id!==d.id);LS.s('mtic_jobs',JI);reg()}
 else{if(!confirm('¿Eliminar el IB '+d.ib+' con todos sus borradores, fotos y archivos guardados?\n\nQueda 7 días en la Papelera por si quieres restaurarlo.'))return;
  const keys=[];for(const[k]of await idbRange('ph',d.ib+'|')){const r=await trMove(id,'ph',k,'ph');if(r)keys.push(r)}
  for(const o of (JI[d.ib]&&JI[d.ib].xl)||[]){const r=await trMove(id,'xl',o.id,'xl');if(r)keys.push(r)}
  const ls={};Object.keys(localStorage).filter(k=>k==='mtic_job_'+d.ib||k.startsWith('mtic_job_'+d.ib+'_')).forEach(k=>ls[k]=localStorage.getItem(k));
  try{localStorage.setItem('mtic_trashd_'+id,JSON.stringify({ls,ji:JI[d.ib]||null}))}catch(er){return alert('No hay espacio para mover este IB a la Papelera. No se borró nada.')}
  trAdd({id,type:'ib',label:'IB '+d.ib+((JI[d.ib]&&JI[d.ib].sede)?' · '+JI[d.ib].sede:'')+' (borradores, fotos y archivos)',ts:Date.now(),ib:d.ib,keys});
  for(const[k]of await idbRange('ph',d.ib+'|'))await idbDel('ph',k);for(const o of (JI[d.ib]&&JI[d.ib].xl)||[])await idbDel('xl',o.id);
  Object.keys(ls).forEach(k=>localStorage.removeItem(k));delete JI[d.ib];LS.s('mtic_jobs',JI);reg()}},true);
async function trRestore(id){const t=TR.get().find(x=>x.id===id);if(!t)return;
 for(const e of t.keys||[]){const v=await idbGet(e.s,trKey(id,e.k));if(v!=null)await idbPut(e.to,e.k,v)}
 if(t.type==='ib'){const x=LS.g('mtic_trashd_'+id)||{};Object.keys(x.ls||{}).forEach(k=>localStorage.setItem(k,x.ls[k]));if(x.ji){JI[t.ib]=x.ji;LS.s('mtic_jobs',JI)}}
 if(t.type==='xl'&&t.meta&&JI[t.ib]){JI[t.ib].xl=(JI[t.ib].xl||[]).filter(y=>y.id!==t.meta.id).concat(t.meta);LS.s('mtic_jobs',JI)}
 await trDrop(t);TR.set(TR.get().filter(x=>x.id!==id))}
async function trashScreen(){currentScreen='trash';await trPurge();const L=TR.get().sort((a,b)=>b.ts-a.ts);
 $('#app').innerHTML=pageHeader()+'<h1>Papelera</h1><div class="m">Lo que borras queda aquí 7 días y luego se elimina solo. Puedes restaurarlo o eliminarlo antes.</div>'+(L.length?L.map(t=>{const left=Math.max(0,Math.ceil((t.ts+7*864e5-Date.now())/864e5));return '<div class="s"><b>'+esc(t.label)+'</b><div class="m">Borrado el '+new Date(t.ts).toLocaleString('es-CO')+' · se elimina en '+left+' día'+(left===1?'':'s')+'</div><div class="r"><button class="p" style="width:auto" data-x="trres" data-id="'+t.id+'">Restaurar</button><button data-x="trdel" data-id="'+t.id+'">Eliminar ahora</button></div></div>'}).join(''):'<div class="s"><div class="m">La papelera está vacía.</div></div>')}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=trres],[data-x=trdel],[data-x=trash]');if(!b)return;e.stopImmediatePropagation();const x=b.dataset.x;
 if(x==='trash')return trashScreen();
 if(x==='trres'){await trRestore(b.dataset.id);toast('Restaurado.');setTimeout(()=>toast(''),1800);trashScreen()}
 else{if(!confirm('¿Eliminar definitivamente? Esto no se puede deshacer.'))return;const t=TR.get().find(y=>y.id===b.dataset.id);if(t){await trDrop(t);TR.set(TR.get().filter(y=>y.id!==t.id))}trashScreen()}},true);
setTimeout(()=>trPurge().catch(()=>{}),4000);

// ---------- Espacio bajo
async function spaceInfo(){try{const e=await navigator.storage.estimate();return{free:e.quota-e.usage,pct:e.usage/e.quota}}catch(er){return null}}
const mbOf=n=>Math.round(n/1048576);
async function spaceBanner(){const h=document.querySelector('#app .home-header');if(!h||document.getElementById('mo-space'))return;const s=await spaceInfo();if(!s||!(s.free<300*1048576||s.pct>.9))return;
 if(document.getElementById('mo-space'))return;h.insertAdjacentHTML('afterend','<div class="mo-warn" id="mo-space">Poco espacio en el teléfono: quedan unos '+mbOf(s.free)+' MB. Crea un respaldo y usa «Liberar espacio» en Opciones antes de seguir tomando fotos. <div class="r" style="margin-top:6px"><button data-x="bk">Crear respaldo</button><button data-x="free">Liberar espacio</button></div></div>')}
let SPT=0;
{const _p=proc;proc=async function(ns,k,fl,mk){if(mk&&Date.now()-SPT>600000){const s=await spaceInfo();if(s&&s.free<120*1048576){SPT=Date.now();alert('Quedan solo unos '+mbOf(s.free)+' MB en el teléfono. Es posible que las fotos nuevas no se guarden. Crea un respaldo y libera espacio.')}}return _p.apply(this,arguments)}}

// ---------- Respaldo diario a Drive
const BKA={on:()=>LS.g('mtic_bkauto')!==false,last:()=>LS.g('mtic_bkauto_last')||'',err:()=>LS.g('mtic_bkauto_err')||''};
let BKBUSY=false;
async function bkDrive(manual){
 if(BKBUSY||typeof gdIn!=='function'||!gdIn())return false;if(!navigator.onLine){if(manual)alert('Sin internet. Se hará automáticamente cuando haya conexión.');return false}
 BKBUSY=true;const say=t=>{const n=document.getElementById('mo-bkst');if(n)n.textContent=t};
 try{say('Preparando el respaldo…');const parts=await backupParts(say),root=await gdFolder(GDROOT,null,'root'),fol=await gdFolder('Respaldos',root,'bk');
  let i=0;for(const p of parts){i++;say('Subiendo parte '+i+' de '+parts.length+'…');await gdPut(fol,p.fn,'application/zip',new Blob([p.u8],{type:'application/zip'}))}
  LS.s('mtic_bkauto_last',today());LS.s('mtic_bkauto_err','');LS.s('mtic_lastbk',Date.now());say('Respaldo subido a Drive (carpeta Respaldos): '+parts.length+' archivo'+(parts.length===1?'':'s')+'.');return true}
 catch(e){LS.s('mtic_bkauto_err',String(e.message||e));say('No se pudo subir el respaldo: '+(e.message||e));if(manual)alert('No se pudo subir el respaldo: '+(e.message||e));return false}
 finally{BKBUSY=false}}
function bkAutoCheck(){if(!BKA.on()||typeof gdIn!=='function'||!gdIn()||!navigator.onLine||BKBUSY)return;const t=today(),l=BKA.last();if(l===t)return;
 const y=new Date(Date.now()-864e5),ys=y.getFullYear()+'-'+pad(y.getMonth()+1)+'-'+pad(y.getDate());
 if(new Date().getHours()>=18||(l&&l<ys))bkDrive(false)}
setTimeout(bkAutoCheck,20000);setInterval(bkAutoCheck,30*60000);addEventListener('online',()=>setTimeout(bkAutoCheck,3000));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(bkAutoCheck,3000)});

// ---------- Opciones: apariencia, respaldo diario, papelera
function moCard(){const th=LS.g('mtic_theme')||'auto',conn=typeof gdIn==='function'&&gdIn(),n=TR.get().length;
 return '<div class="s" id="mo-card"><h2>Apariencia, respaldo y papelera</h2><label>Apariencia<select id="mo-theme">'+[['auto','Automática (como el teléfono)'],['light','Normal (claro)'],['dark','Oscuro']].map(a=>'<option value="'+a[0]+'"'+(th===a[0]?' selected':'')+'>'+a[1]+'</option>').join('')+'</select></label>'+
 '<div class="mo-row"><div><b>Respaldo diario a Drive</b><div class="m">'+(conn?'Cada día desde las 6 p. m., o al abrir la app si falta uno, cuando haya internet.':'Conecta Google Drive (sección Google Drive) para activarlo.')+'</div></div><input type="checkbox" id="mo-bka" style="width:auto"'+(BKA.on()?' checked':'')+(conn?'':' disabled')+'></div>'+
 '<div class="m" id="mo-bkst">Último respaldo a Drive: '+(BKA.last()||'ninguno')+(BKA.err()?' · Error: '+esc(BKA.err()):'')+'</div><div class="r" style="margin-top:6px"><button data-x="bkdr"'+(conn?'':' disabled')+'>Respaldar a Drive ahora</button></div>'+
 '<div class="mo-row" style="margin-top:8px"><div><b>Papelera</b><div class="m">'+n+' elemento'+(n===1?'':'s')+' · se eliminan solos a los 7 días</div></div><button data-x="trash">Abrir</button></div></div>'}
function moOpt(){const h=document.querySelector('#app h1');if(!h||h.textContent!=='Opciones'||document.getElementById('mo-card'))return;
 const ref=document.getElementById('sx-card')||[...document.querySelectorAll('#app .s')].find(s=>/Datos y almacenamiento/.test((s.querySelector('h2')||{}).textContent||''));
 if(ref)ref.insertAdjacentHTML('beforebegin',moCard());else document.getElementById('app').insertAdjacentHTML('beforeend',moCard())}
document.addEventListener('change',e=>{const t=e.target;if(t.id==='mo-theme'){LS.s('mtic_theme',t.value);applyTheme()}else if(t.id==='mo-bka'){LS.s('mtic_bkauto',t.checked);if(t.checked)bkAutoCheck()}});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-x=bkdr]');if(!b)return;e.stopImmediatePropagation();bkDrive(true)},true);

// ---------- Validación de seriales y vista previa antes de exportar
async function serialWarn(){
 const W=[];try{const rows=await sdbData();if(!job||job.m&&0)return W;
  const mine=rows.filter(r=>r.ib===job.ib&&r.mode===job.mode&&r.estado==='Instalado'),other={};
  rows.filter(r=>r.ib!==job.ib&&r.estado==='Instalado').forEach(r=>{other[r.serial.toUpperCase()]=r.ib});
  const seen=new Set();mine.forEach(r=>{const s=r.serial.toUpperCase();if(seen.has(s))return;seen.add(s);
   if(other[s])W.push('Serial '+r.serial+' ya figura instalado en el IB '+other[s]);
   else if(/\s/.test(r.serial)||r.serial.length<6)W.push('El serial «'+r.serial+'» parece incompleto o con espacios')})}catch(e){}
 return W}
const PV={res:null};
// IM con la forma IM + 7 números, y revisión de fechas
function imWarn(){const W=[],f=job.f||{};let L=[];
 if(job.m){try{const v=job.m.a['r'+MCUR.model.imRow];if(v)L.push(['IM',v])}catch(e){}}
 else{if(f.im)L.push([['pc','opc'].includes(job.mode)?'IM del preventivo':'IM',f.im]);if(['pc','opc'].includes(job.mode)&&f.imc)L.push(['IM del correctivo',f.imc])}
 L.forEach(([n,v])=>{const x=F.im(v);if(!/^IM\d{7}$/.test(x))W.push(n+' «'+v+'» no tiene la forma IM1234567 (IM y 7 números). Así quedaría en el nombre del archivo: '+(x||'vacío'))});return W}
function dateWarn(){const W=[],f=job.f||{},hoy=today();let fe=f.fecha;
 if(job.m){try{fe=job.m.a['r'+MCUR.model.dateRow]||fe}catch(e){}}
 const dd=(a,b)=>Math.round((new Date(a+'T00:00:00')-new Date(b+'T00:00:00'))/864e5);
 if(fe&&/^\d{4}-\d{2}-\d{2}$/.test(fe)){const d=dd(fe,hoy);if(d>0)W.push('La fecha del informe ('+fe+') es posterior a hoy.');else if(d<-7)W.push('La fecha del informe ('+fe+') es de hace '+(-d)+' días.')}
 if(['r','or'].includes(job.mode)&&job.r)[1,2,3,4].forEach(n=>{const p=job.r['p'+n]||{};if(p.cause===''||p.cause==null)return;
  if(!p.fi||!p.ff||!p.hi||!p.hf){W.push('Parada '+n+': faltan fechas u horas.');return}
  if(p.ff<p.fi||(p.ff===p.fi&&p.hf<p.hi))W.push('Parada '+n+': la fecha y hora fin son anteriores a las iniciales.')});
 return W}
function pvSummary(){const f=job.f||{};const L=[];L.push(['IB / Sede',job.ib+' · '+(f.sede||'—')]);
 if(job.m){const md=MCUR&&MCUR.model;if(md&&md.dateRow)L.push(['Fecha',(job.m.a['r'+md.dateRow])||'—'])}
 else{L.push(['Fecha',f.fecha||'—']);L.push(['Caso IM',f.im||'—']);if(['pc','opc'].includes(job.mode))L.push(['Caso IM correctivo',f.imc||'—']);L.push(['Coordenadas',f.coord||'—']);
  const cnt=o=>Object.keys(o||{}).filter(k=>/^[ri]\d+$/.test(k)&&String(o[k]||'').trim()).length;
  const si=cnt(job.p&&job.p.s)+cnt(job.c&&job.c.sr)+cnt(job.o&&job.o.sr);L.push(['Seriales anotados',si+'']);
  try{const G=groups();let t=0,h=0;G.forEach(g=>g.x.forEach(x=>{t++;const p=(PH[x.ns]||{})[x.k];if(p&&(p.d||p.na))h++}));L.push(['Fotos',h+' de '+t])}catch(e){}}
 L.push(['Técnico',(tec&&tec.tecn)||PROF.nom||'—']);return L}
async function preExport(w){
 const miss=(!job.m&&typeof missingList==='function')?missingList(w):[],warn=(await serialWarn()).concat(imWarn(),dateWarn()),sg=PROF.firma||firmaF;
 let h='<b>Vista previa antes de exportar</b><div class="sx-list">'+pvSummary().map(r=>'<div><span class="m" style="display:inline">'+esc(r[0])+':</span> <b>'+esc(r[1])+'</b></div>').join('')+'</div>';
 if(miss.length)h+='<div class="mo-warn"><b>Pendiente (puedes exportar igual):</b><div class="sx-list">'+miss.map(x=>'<div>• '+esc(x)+'</div>').join('')+'</div></div>';
 if(warn.length)h+='<div class="mo-warn"><b>Revisa los seriales:</b><div class="sx-list">'+warn.map(x=>'<div>• '+esc(x)+'</div>').join('')+'</div></div>';
 h+='<div class="pv-sig"><b>Firma del informe</b>'+(sg?'<label><input type="radio" name="pvs" value="saved" checked> Usar la firma guardada</label>':'')+'<label><input type="radio" name="pvs" value="draw"'+(sg?'':' checked')+'> Firmar ahora con el dedo</label>'+(sg?'':'<label><input type="radio" name="pvs" value="none"> Continuar sin firma</label>')+'<div id="pvbox" style="display:'+(sg?'none':'block')+'"><canvas id="pvc" width="600" height="240"></canvas><button type="button" data-x="pvclr">Borrar firma</button></div></div>'+
  '<button class="p" data-x="pvok">Exportar</button><button data-x="pvno">Volver a revisar</button>';
 return new Promise(res=>{PV.res=res;sheet(h);const c=document.getElementById('pvc');if(!c)return;const x=c.getContext('2d');x.lineWidth=5;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#111';let dr=false,any=false;
  const pt=ev=>{const r=c.getBoundingClientRect();return[(ev.clientX-r.left)*c.width/r.width,(ev.clientY-r.top)*c.height/r.height]};
  c.onpointerdown=ev=>{dr=true;any=true;c.dataset.any='1';c.setPointerCapture(ev.pointerId);const[a,b]=pt(ev);x.beginPath();x.moveTo(a,b);x.lineTo(a+.1,b+.1);x.stroke();ev.preventDefault()};
  c.onpointermove=ev=>{if(!dr)return;const[a,b]=pt(ev);x.lineTo(a,b);x.stroke();ev.preventDefault()};
  c.onpointerup=c.onpointercancel=()=>{dr=false};
  document.querySelectorAll('input[name=pvs]').forEach(r=>r.onchange=()=>{const v=document.querySelector('input[name=pvs]:checked').value;document.getElementById('pvbox').style.display=v==='draw'?'block':'none'})})}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-x=pvok],[data-x=pvno],[data-x=pvclr]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();const x=b.dataset.x;
 if(x==='pvclr'){const c=document.getElementById('pvc');if(c){c.getContext('2d').clearRect(0,0,c.width,c.height);c.dataset.any=''}return}
 if(x==='pvno'){document.querySelectorAll('.ov').forEach(o=>o.remove());const r=PV.res;PV.res=null;if(r)r(null);return}
 const sel=(document.querySelector('input[name=pvs]:checked')||{}).value;let sig=null;
 if(sel==='draw'){const c=document.getElementById('pvc');if(!c||!c.dataset.any)return alert('Dibuja tu firma en el recuadro, o elige otra opción.');sig={d:c.toDataURL('image/png'),w:c.width,h:c.height}}
 document.querySelectorAll('.ov').forEach(o=>o.remove());const r=PV.res;PV.res=null;if(r)r({sig})},true);
{const _ex=exportar;exportar=async function(w){
 if(!job)return _ex.apply(this,arguments);
 visitSync().catch(()=>{});
 const r=await preExport(w);if(!r)return;
 window.__sigOv=r.sig||null;try{return await _ex.apply(this,arguments)}finally{window.__sigOv=null}}}

// ---------- Sitios visitados (con ubicación) y pendientes
const VIS={get:()=>LS.g('mtic_visited')||{},set:o=>LS.s('mtic_visited',o)};
let NEARC=null;
async function nearData(){if(NEARC)return NEARC;const out=[];
 for(const p of ['x1','x2']){try{await mEnsure(p);const{seed}=await mLoad(p,MI[p].cur),h=seed.header.map(x=>String(x).toLowerCase()),la=h.indexOf('latitud'),lo=h.indexOf('longitud'),nm=h.indexOf('nombresede'),mu=h.indexOf('nombre_municipio');
  for(const r of seed.rows){const a=parseFloat(r[la]),b=parseFloat(r[lo]);if(isFinite(a)&&isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180)out.push({ib:String(r[0]),p,sede:r[nm]||'',mpio:r[mu]||'',lat:a,lon:b})}}catch(e){}}
 return NEARC=out}
async function visitSync(){const V=VIS.get();let ch=false,seed=null;
 for(const ib of Object.keys(JI)){const ws=(JI[ib].works||[]).slice().sort((a,b)=>(b.ts||0)-(a.ts||0));if(!ws.length)continue;
  let best=null;for(const w of ws){const j=LS.g(workKey(ib,w.id));if(!j)continue;const n=numsOf((j.f||{}).coord);if(n.length>1&&Math.abs(n[0])<=90&&Math.abs(n[1])<=180){best={j,w,lat:n[0],lon:n[1],src:'visita'};break}if(!best)best={j,w}}
  if(!best)continue;const f=best.j.f||{};let lat=best.lat,lon=best.lon,src=best.src;
  if(lat==null){if(V[ib]&&V[ib].lat!=null){lat=V[ib].lat;lon=V[ib].lon;src=V[ib].src}else{seed=seed||await nearData();const s=seed.find(x=>x.ib===ib);if(s){lat=s.lat;lon=s.lon;src='base'}}}
  const sl=(LS.g('mtic_siteloc')||{})[ib];if(sl){lat=sl.lat;lon=sl.lon;src='gps'}
  const rec={ib,sede:f.sede||best.w.sede||JI[ib].sede||(V[ib]&&V[ib].sede)||'',lat,lon,src,ts:ws[0].ts||Date.now(),fmt:MODO[ws[0].mode]||ws[0].mode};
  if(JSON.stringify(V[ib])!==JSON.stringify(rec)){V[ib]=rec;ch=true}}
 if(ch)VIS.set(V);return V}
const pendWorks=()=>{const o=[];for(const ib of Object.keys(JI))for(const w of (JI[ib].works||[])){if(!(w.xl&&w.xl.length))o.push({ib,w})}return o.sort((a,b)=>(b.w.ts||0)-(a.w.ts||0))};
async function pendScreen(){currentScreen='pend';const V=await visitSync(),P=pendWorks(),all=[];for(const ib of Object.keys(JI))for(const w of (JI[ib].works||[]))all.push({ib,w});all.sort((a,b)=>(b.w.ts||0)-(a.w.ts||0));const last=all[0];
 const row=x=>'<button class="activity-row" data-x="openwork" data-ib="'+esc(x.ib)+'" data-id="'+esc(x.w.id)+'"><span><b>IB '+esc(x.ib)+' · '+esc(MODO[x.w.mode]||x.w.mode)+'</b><small>'+esc(x.w.sede||(JI[x.ib]&&JI[x.ib].sede)||'Sede sin nombre')+' · '+new Date(x.w.ts||0).toLocaleDateString('es-CO')+'</small></span><strong>Abrir</strong></button>';
 const vis=Object.values(V).sort((a,b)=>(b.ts||0)-(a.ts||0));
 $('#app').innerHTML=pageHeader()+'<h1>Pendientes y visitados</h1>'+(last?'<button class="p" data-x="openwork" data-ib="'+esc(last.ib)+'" data-id="'+esc(last.w.id)+'">Continuar donde me quedé: IB '+esc(last.ib)+' · '+esc(MODO[last.w.mode]||last.w.mode)+'</button>':'')+
 '<section class="s"><h2>Pendientes de exportar ('+P.length+')</h2><div class="m">Trabajos guardados que aún no tienen Excel exportado.</div>'+(P.length?P.map(row).join(''):'<div class="m home-empty">No tienes trabajos pendientes.</div>')+'</section>'+
 '<section class="s"><h2>Sitios visitados ('+vis.length+')</h2><div class="m">Se guardan con su ubicación. «Base» significa que la ubicación sale de la base de sitios y no de tu GPS.</div>'+
 (vis.length?'<div class="r" style="margin-bottom:6px"><button data-x="visxl">Exportar a Excel</button></div>'+vis.map(v=>'<div class="s" style="margin:6px 0;padding:10px"><b>IB '+esc(v.ib)+'</b> · '+esc(v.sede||'sin sede')+'<div class="m">'+esc(v.fmt||'')+' · '+new Date(v.ts||0).toLocaleDateString('es-CO')+(v.lat!=null?' · '+Number(v.lat).toFixed(5)+', '+Number(v.lon).toFixed(5)+' ('+(v.src==='base'?'base':'GPS')+')':' · sin ubicación')+'</div>'+(v.lat!=null?'<button data-x="mapsll" data-lat="'+v.lat+'" data-lon="'+v.lon+'">📍 Abrir en Google Maps</button>':'')+'</div>').join(''):'<div class="m home-empty">Aún no hay sitios visitados.</div>')+'</section>'}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=pend],[data-x=mapsll],[data-x=visxl],[data-x=near],[data-x=nearrun],[data-x=nearreg]');if(!b)return;e.stopImmediatePropagation();const x=b.dataset.x,d=b.dataset;
 if(x==='pend')pendScreen();else if(x==='mapsll')openUrl(mapsUrl(d.lat,d.lon));
 else if(x==='visxl'){const V=await visitSync(),rows=Object.values(V).sort((a,c)=>String(a.ib).localeCompare(String(c.ib),undefined,{numeric:true})).map(v=>[v.ib,v.sede,v.lat!=null?v.lat:'',v.lon!=null?v.lon:'',v.src==='base'?'Base de sitios':'GPS',v.fmt,new Date(v.ts||0).toLocaleDateString('es-CO'),v.lat!=null?mapsUrl(v.lat,v.lon):'']);
  const u=await xlsxMulti([{name:'Sitios visitados',h:['IB','Sede','Latitud','Longitud','Origen','Último formato','Fecha','Google Maps'],r:rows,w:[10,36,12,12,16,28,12,60]}]);await guardar([{u8:u,fn:'Sitios_visitados_'+today()+'.xlsx'}])}
 else if(x==='near')nearScreen();else if(x==='nearrun')nearRun();
 else if(x==='nearreg'){const o=d.p==='x1';o?odhGate(d.ib):gate(d.ib)}},true);
visitSync().catch(()=>{});

// ---------- Sedes cercanas (sin internet: usa la ubicación del teléfono y las coordenadas de la base)
async function nearScreen(){currentScreen='near';
 $('#app').innerHTML=pageHeader()+'<h1>Sedes cercanas</h1><div class="s"><div class="m">Ordena los sitios por distancia a tu ubicación actual. Funciona sin internet (solo Maps necesita conexión).</div><label>Mostrar<select id="near-p"><option value="all">7K y ODH</option><option value="x2">Solo 7K</option><option value="x1">Solo ODH</option></select></label><label>Cantidad<select id="near-n"><option>15</option><option selected>30</option><option>60</option></select></label><button class="p" style="margin-top:8px" data-x="nearrun">Usar mi ubicación</button></div><div id="near-out"></div>'}
async function nearRun(){const out=document.getElementById('near-out');out.innerHTML='<div class="m">Obteniendo ubicación…</div>';
 let pos;try{pos=await getPos()}catch(e){}if(!pos||!pos.c){out.innerHTML='<div class="m">No se pudo obtener la ubicación. Activa el GPS del teléfono e inténtalo de nuevo.</div>';return}
 const [la,lo]=pos.c,p=document.getElementById('near-p').value,n=+document.getElementById('near-n').value,D=await nearData();
 const L=D.filter(x=>p==='all'||x.p===p).map(x=>Object.assign({km:HAV(la,lo,x.lat,x.lon)},x)).sort((a,b)=>a.km-b.km).slice(0,n);
 const V=VIS.get();
 out.innerHTML=L.length?L.map(x=>'<div class="s" style="margin:6px 0;padding:10px"><b>'+x.km.toFixed(x.km<10?1:0)+' km</b> · IB '+esc(x.ib)+' · '+esc(x.sede||'sin nombre')+'<div class="m">'+(x.p==='x1'?'ODH':'7K')+' · '+esc(x.mpio||'')+(V[x.ib]?' · ya visitado':'')+'</div>'+(typeof ctList==='function'?ctList(x.ib).map(c=>'<div class="m">👤 '+esc(c.n||c.d||'')+(c.cg?' · '+esc(c.cg):'')+' · '+ctLine({d:'',t1:c.t1,t2:c.t2,m:c.m})+'</div>').join(''):'')+'<div class="r"><button data-x="mapsll" data-lat="'+x.lat+'" data-lon="'+x.lon+'">📍 Maps</button><button data-x="nearreg" data-p="'+x.p+'" data-ib="'+esc(x.ib)+'">Registrar</button></div></div>').join(''):'<div class="m">No hay sitios con coordenadas en la base.</div>'}

// ---------- Inicio: tarjetas nuevas y aviso de espacio
{const _h=home;home=function(){_h();try{const g=document.querySelector('.home-grid'),sdb=g&&g.querySelector('[data-x=sdb]');
 if(sdb&&!g.querySelector('[data-x=pend]')){const p=pendWorks().length;sdb.insertAdjacentHTML('afterend','<button class="home-card" data-x="pend"><b>Pendientes y visitados</b><span>'+p+' sin exportar · ubicación de sitios</span></button><button class="home-card" data-x="near"><b>Sedes cercanas</b><span>Ordenadas por distancia a ti</span></button>')}}catch(e){}spaceBanner()}}
new MutationObserver(()=>{clearTimeout(moOpt._t);moOpt._t=setTimeout(()=>{try{moOpt()}catch(e){}},40)}).observe(document.body,{childList:true,subtree:true});
