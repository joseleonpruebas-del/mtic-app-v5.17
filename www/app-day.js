// ===== v5.21: responsable de la IE recordado, resumen del día y versión visible
const APP_VER='5.23';
// ---------- Responsable de la IE por IB (para todos los formatos)
const RESP={get:()=>LS.g('mtic_resp')||{},set:o=>LS.s('mtic_resp',o)};
const RKEYS=['resp','cedr','telr','mailr'];
function respApply(j){try{if(!j||!j.ib||MP[j.mode])return;const r=RESP.get()[j.ib];if(!r)return;j.f=j.f||{};RKEYS.forEach(k=>{if(!String(j.f[k]||'').trim()&&r[k])j.f[k]=r[k]})}catch(e){}}
function respRows(model){const c32=model.rows.filter(r=>r.cap==='3.2'),i=c32.findIndex(r=>/^nombre del responsable/i.test(r.label));return i<0?null:[0,1,2,3].map(o=>c32[i+o]).filter(Boolean)}
function respApplyMaster(j,model){const r=RESP.get()[j.ib],rows=respRows(model);if(!r||!rows)return;RKEYS.forEach((k,i)=>{const row=rows[i];if(row&&r[k]&&!String(j.m.a['r'+row.r]||'').trim())j.m.a['r'+row.r]=r[k]})}
function respCapture(){try{const R=RESP.get();let ch=false;
 const put=(ib,o,ts)=>{if(!ib||!o||!String(o.resp||'').trim())return;const n={resp:o.resp,cedr:o.cedr||'',telr:o.telr||'',mailr:o.mailr||'',ts:ts||Date.now()};if(!R[ib]||(R[ib].ts||0)<=n.ts){if(JSON.stringify(Object.assign({},R[ib],{ts:0}))!==JSON.stringify(Object.assign({},n,{ts:0}))){R[ib]=n;ch=true}}};
 for(const ib of Object.keys(JI)){const ws=(JI[ib].works||[]).filter(w=>!MP[w.mode]).sort((a,b)=>(b.ts||0)-(a.ts||0));
  for(const w of ws){const j=LS.g(workKey(ib,w.id));if(j&&j.f&&String(j.f.resp||'').trim()){put(ib,j.f,w.ts);break}}}
 if(job&&job.m&&typeof MCUR!=='undefined'&&MCUR&&MCUR.model){const o=crData();put(job.ib,o,Date.now())}
 if(ch)RESP.set(R)}catch(e){}}
{const _h=home;home=function(){respCapture();_h();dayCard();verLine()}}
{const _ex=exportar;exportar=async function(){respCapture();return _ex.apply(this,arguments)}}

// ---------- Resumen del día
const dkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
async function dayData(day){
 const works=[],files=[];
 for(const ib of Object.keys(JI)){const s=JI[ib];
  for(const w of (s.works||[])){if(dkey(w.ts||0)!==day)continue;const j=LS.g(workKey(ib,w.id))||{},f=j.f||{};works.push({ib,sede:f.sede||w.sede||s.sede||'',fmt:MODO[w.mode]||w.mode,im:(j.m&&MCUR&&0)?'':(f.im||''),done:!!(w.xl&&w.xl.length)})}
  for(const x of (s.xl||[]))if(dkey(x.ts||0)===day)files.push({ib,fn:x.fn})}
 let ser=[];try{ser=(await sdbData()).filter(r=>String(r.fecha||'')===day)}catch(e){}
 const pend=pendWorks().length;return{works,files,ser,pend}}
function dayText(day,d){const dmy=day.split('-').reverse().join('/');let t='*Resumen de mantenimientos '+dmy+'*';if(tec&&tec.tecn)t+='\nTécnico: '+tec.tecn;
 t+='\n\n*Sitios trabajados ('+new Set(d.works.map(w=>w.ib)).size+')*';
 d.works.forEach(w=>{t+='\n• IB '+w.ib+(w.sede?' · '+w.sede:'')+' · '+w.fmt+(w.im?' · '+w.im:'')+(w.done?' ✔':' (sin exportar)')});
 t+='\n\n*Archivos exportados ('+d.files.length+')*';d.files.forEach(f=>{t+='\n• '+f.fn});
 const inst=d.ser.filter(r=>r.estado==='Instalado'),ret=d.ser.filter(r=>r.estado==='Retirado');
 t+='\n\n*Seriales: '+inst.length+' instalados · '+ret.length+' retirados*';d.ser.forEach(r=>{t+='\n• IB '+r.ib+' · '+r.estado+' · '+(r.desc||r.sap||'equipo')+' · '+r.serial});
 t+='\n\nPendientes de exportar en total: '+d.pend;return t}
async function dayScreen(day){day=day||today();currentScreen='day';
 const d=await dayData(day),txt=dayText(day,d);window.__dayTxt=txt;
 $('#app').innerHTML=pageHeader()+'<h1>Resumen del día</h1><div class="s"><label>Fecha<input type="date" id="day-d" value="'+day+'"></label></div>'+
  '<div class="s"><b>'+new Set(d.works.map(w=>w.ib)).size+' sitios · '+d.files.length+' archivos exportados · '+d.ser.length+' seriales</b><pre style="white-space:pre-wrap;font:inherit;font-size:13.5px;margin:8px 0 0">'+esc(txt)+'</pre></div>'+
  '<div class="r"><button class="p" data-x="daywa">Compartir por WhatsApp</button><button data-x="daycp">Copiar texto</button></div>'}
document.addEventListener('change',e=>{if(e.target.id==='day-d'&&e.target.value)dayScreen(e.target.value)});
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=day],[data-x=daywa],[data-x=daycp]');if(!b)return;e.stopImmediatePropagation();const x=b.dataset.x;
 if(x==='day')dayScreen();
 else if(x==='daywa'){const u='https://wa.me/?text='+encodeURIComponent(window.__dayTxt||'');try{window.open(u,'_system')}catch(er){location.href=u}}
 else{try{await navigator.clipboard.writeText(window.__dayTxt||'');toast('Texto copiado');setTimeout(()=>toast(''),1500)}catch(er){alert('No se pudo copiar. Usa «Compartir por WhatsApp».')}}},true);
function dayCard(){const g=document.querySelector('.home-grid'),n=g&&g.querySelector('[data-x=near]');if(n&&!g.querySelector('[data-x=day]'))n.insertAdjacentHTML('afterend','<button class="home-card" data-x="day"><b>Resumen del día</b><span>Lo hecho hoy, para enviar por WhatsApp</span></button>')}

// ---------- Versión visible
let VERN='';
try{const D=PL('Drive');if(D&&D.version)D.version().then(r=>{VERN=r&&r.code?' · compilación '+r.code:'';verLine()}).catch(()=>{})}catch(e){}
function verLine(){const t='Versión '+APP_VER+VERN;
 const sub=document.querySelector('#app .home-header .m,#app .m');if(document.querySelector('#app .home-header')&&!document.getElementById('ver-h')){const h=document.querySelector('#app .home-header');h.insertAdjacentHTML('beforeend','<div class="m" id="ver-h" style="font-size:12px"></div>')}
 const a=document.getElementById('ver-h');if(a)a.textContent=t;
 const o=document.querySelector('#app h1');if(o&&o.textContent==='Opciones'){let c=document.getElementById('ver-o');if(!c){document.getElementById('app').insertAdjacentHTML('beforeend','<div class="s" id="ver-o"><h2>Acerca de la app</h2><div class="m" id="ver-ot"></div></div>');c=document.getElementById('ver-o')}document.getElementById('ver-ot').textContent=t+'. Si reportas un problema, indica este número.'}}
new MutationObserver(()=>{clearTimeout(verLine._t);verLine._t=setTimeout(()=>{try{verLine()}catch(e){}},60)}).observe(document.body,{childList:true,subtree:true});
