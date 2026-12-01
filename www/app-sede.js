// v5.23: buscador de sedes, ubicación de sede desde el GPS y contactos de sede (máx. 3)
const SL={get:()=>LS.g('mtic_siteloc')||{},set:o=>LS.s('mtic_siteloc',o)};
const CT={get:()=>LS.g('mtic_contacts')||{},set:o=>LS.s('mtic_contacts',o)};
const sNorm=s=>String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const ctList=ib=>(CT.get()[String(ib)]||[]);
const ctLine=c=>[c.cg,c.d&&('CC '+c.d),c.t1,c.t2,c.m].filter(Boolean).map(esc).join(' · ');
// -- datos de todas las sedes (7K y ODH, con o sin coordenadas)
let SEDC=null;
async function sedeData(){if(SEDC)return SEDC;const out=[];
 for(const p of ['x1','x2']){try{await mEnsure(p);const{seed}=await mLoad(p,MI[p].cur),h=seed.header.map(x=>String(x).toLowerCase()),la=h.indexOf('latitud'),lo=h.indexOf('longitud'),nm=h.indexOf('nombresede'),mu=h.indexOf('nombre_municipio'),dp=h.indexOf('nombre_departamento');
  for(const r of seed.rows){const a=parseFloat(r[la]),b=parseFloat(r[lo]),ok=isFinite(a)&&isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;out.push({ib:String(r[0]),p,sede:r[nm]||'',mpio:r[mu]||'',dpto:dp>=0?r[dp]||'':'',lat:ok?a:null,lon:ok?b:null,src:ok?'base':''})}}catch(e){}}
 return SEDC=out}
function sedeFull(s){const o=Object.assign({},s),u=SL.get()[s.ib];if(u){o.lat=u.lat;o.lon=u.lon;o.src='gps'}return o}
// -- buscador junto a las coordenadas
function sedeBox(){return '<div class="sedesrch" style="margin-top:10px"><label>Buscar sede (7K y ODH)<input id="sx-q" placeholder="IB, nombre de la sede o municipio" autocomplete="off"></label><div id="sx-r"></div></div>'}
function injectSede(){
 const n=document.querySelector('input[data-b="c/acn"]');if(n){const s=n.closest('.s');if(s&&!s.querySelector('.ctbar')){const L=job?ctList(job.ib):[];
  s.querySelector('h2').insertAdjacentHTML('afterend','<div class="ctbar r" style="margin-bottom:6px">'+(L.length?'<select id="ct-sel">'+L.map((c,i)=>'<option value="'+i+'">'+esc(c.n||c.d||'Contacto')+(c.cg?' · '+esc(c.cg):'')+'</option>').join('')+'</select><button data-x="ctfill">Rellenar con contacto</button>':'')+'<button data-x="ctsave">Guardar en contactos de sede</button></div>')}}}
new MutationObserver(()=>{clearTimeout(injectSede._t);injectSede._t=setTimeout(()=>{try{injectSede()}catch(e){}},40)}).observe(document.body,{childList:true,subtree:true});
async function sedeSearch(q){const box=document.getElementById('sx-r');if(!box)return;const t=sNorm(q).split(/\s+/).filter(Boolean);if(!t.length){box.innerHTML='';return}
 const D=await sedeData(),R=D.filter(s=>{const h=sNorm(s.ib+' '+s.sede+' '+s.mpio+' '+s.dpto);return t.every(x=>h.includes(x))}),A=R.filter(s=>s.p==='x1'),B=R.filter(s=>s.p!=='x1'),M=[];for(let i=0;M.length<8&&(i<A.length||i<B.length);i++){if(A[i])M.push(A[i]);if(B[i]&&M.length<8)M.push(B[i])}R.length=0;R.push(...M);
 box.innerHTML=R.length?R.map(s=>'<button class="activity-row" data-x="sedeopen" data-ib="'+esc(s.ib)+'" data-p="'+s.p+'"><span><b>IB '+esc(s.ib)+' · '+esc(s.sede||'sin nombre')+'</b><small>'+(s.p==='x1'?'ODH':'7K')+' · '+esc(s.mpio||'')+(ctList(s.ib).length?' · '+ctList(s.ib).length+' contacto(s)':'')+'</small></span><strong>Ver</strong></button>').join(''):'<div class="m">Sin resultados.</div>'}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='sx-q'){clearTimeout(sedeSearch._t);const v=e.target.value;sedeSearch._t=setTimeout(()=>sedeSearch(v),200)}});
// -- ficha de sede
function ctRows(ib){const L=ctList(ib);return L.length?L.map((c,i)=>'<div class="s" style="margin:6px 0;padding:8px"><b>'+esc(c.n||'(sin nombre)')+'</b>'+(c.cg?' · '+esc(c.cg):'')+'<div class="m">'+ctLine({d:c.d,t1:c.t1,t2:c.t2,m:c.m})+'</div><div class="r"><button data-x="ctedit" data-ib="'+esc(ib)+'" data-i="'+i+'">Editar</button><button data-x="ctdel" data-ib="'+esc(ib)+'" data-i="'+i+'">Borrar</button></div></div>').join(''):'<div class="m">Esta sede aún no tiene contactos.</div>'}
async function sedeFicha(ib,p){const D=await sedeData(),s0=D.find(x=>x.ib===String(ib)&&(!p||x.p===p))||D.find(x=>x.ib===String(ib))||{ib:String(ib),sede:(JI[ib]&&JI[ib].sede)||'',mpio:'',p:''},s=sedeFull(s0),L=ctList(s.ib);
 const o=document.getElementById('ov');if(o)o.remove();
 sheet('<b>IB '+esc(s.ib)+' · '+esc(s.sede||'sin nombre')+'</b><div class="m">'+(s.p==='x1'?'ODH':s.p?'7K':'')+(s.mpio?' · '+esc(s.mpio):'')+(s.dpto?' · '+esc(s.dpto):'')+'</div>'+
  '<div class="m">'+(s.lat!=null?'Coordenadas: '+s.lat.toFixed(6)+', '+s.lon.toFixed(6)+' ('+(s.src==='gps'?'actualizadas con tu GPS':'base de sitios')+')':'Sin coordenadas guardadas')+'</div>'+
  '<div class="r">'+(s.lat!=null?'<button data-x="mapsll" data-lat="'+s.lat+'" data-lon="'+s.lon+'">📍 Abrir en Maps</button>':'')+(s.p?'<button class="p" data-x="sedereg" data-p="'+s.p+'" data-ib="'+esc(s.ib)+'">Registrar mantenimiento</button>':'')+'</div>'+
  '<h3 style="margin:12px 0 4px">Contactos de la sede ('+L.length+'/3)</h3>'+ctRows(s.ib)+
  '<div class="r">'+(L.length<3?'<button data-x="ctedit" data-ib="'+esc(s.ib)+'" data-i="-1">Agregar contacto</button>':'')+'<button data-x="ovx">Cerrar</button></div>');
 window.__fichaIb=s.ib;window.__fichaP=s.p}
// -- contactos: editor, guardar/actualizar/reemplazar
function ctEditor(ib,i){const c=i>=0?ctList(ib)[i]:{};const F=[['n','Nombres y apellidos'],['cg','Cargo'],['d','Cédula'],['t1','Teléfono 1'],['t2','Teléfono 2'],['m','Correo electrónico']];
 const o=document.getElementById('ov');if(o)o.remove();
 sheet('<b>'+(i>=0?'Editar':'Agregar')+' contacto · IB '+esc(ib)+'</b>'+F.map(([k,l])=>'<label>'+l+'<input data-ct="'+k+'" value="'+esc(c[k]||'')+'"></label>').join('')+'<div class="r"><button class="p" data-x="ctok" data-ib="'+esc(ib)+'" data-i="'+i+'">Guardar</button><button data-x="ctback" data-ib="'+esc(ib)+'">Cancelar</button></div>')}
const ctSame=(a,b)=>['n','cg','d','t1','t2','m'].every(k=>sNorm(a[k])===sNorm(b[k]));
const ctMatch=(L,c)=>L.findIndex(x=>(c.d&&x.d&&String(x.d).replace(/\D/g,'')===String(c.d).replace(/\D/g,''))||(c.n&&x.n&&sNorm(x.n)===sNorm(c.n)));
function ctPick(ib,c){return new Promise(res=>{const L=ctList(ib);window.__ctPick=i=>{window.__ctPick=null;const o=document.getElementById('ov');if(o)o.remove();res(i)};
 sheet('<b>La sede IB '+esc(ib)+' ya tiene 3 contactos</b><div class="m">¿Cuál quieres reemplazar por «'+esc(c.n||c.d)+'»?</div>'+L.map((x,i)=>'<button data-x="ctpick" data-i="'+i+'" style="width:100%;margin:4px 0">Reemplazar: '+esc(x.n||x.d||'contacto '+(i+1))+'</button>').join('')+'<button data-x="ctpick" data-i="-1" style="width:100%;margin:4px 0">Cancelar</button>')})}
// devuelve 'nuevo' | 'actualizado' | 'reemplazado' | 'igual' | null
async function ctSave(ib,c,quiet){ib=String(ib);const all=CT.get(),L=(all[ib]||[]).slice(),k=ctMatch(L,c);
 if(k>=0){if(ctSame(L[k],c))return 'igual';if(!confirm('El contacto «'+(L[k].n||L[k].d)+'» ya existe en la sede IB '+ib+'. ¿Actualizar sus datos?'))return null;L[k]=Object.assign({},c,{ts:Date.now()});all[ib]=L;CT.set(all);return 'actualizado'}
 if(L.length<3){if(!quiet&&!confirm('¿Agregar «'+(c.n||c.d)+'» a los contactos de la sede IB '+ib+'?'))return null;L.push(Object.assign({},c,{ts:Date.now()}));all[ib]=L;CT.set(all);return 'nuevo'}
 const i=await ctPick(ib,c);if(i<0)return null;L[i]=Object.assign({},c,{ts:Date.now()});all[ib]=L;CT.set(all);return 'reemplazado'}
const ctFromJob=()=>{if(!job||!job.c)return null;const c={n:String(gp('c/acn')||'').trim(),cg:String(gp('c/acc')||'').trim(),d:String(gp('c/acd')||'').trim(),t1:String(gp('c/act1')||'').trim(),t2:String(gp('c/act2')||'').trim(),m:String(gp('c/acm')||'').trim()};return(c.n||c.d)?c:null};
// -- clics
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=sedeopen],[data-x=sedereg],[data-x=ctedit],[data-x=ctdel],[data-x=ctok],[data-x=ctback],[data-x=ctfill],[data-x=ctsave],[data-x=ctpick]');if(!b)return;e.stopImmediatePropagation();const d=b.dataset,x=d.x;
 if(x==='sedeopen')return sedeFicha(d.ib,d.p);
 if(x==='sedereg'){const o=document.getElementById('ov');if(o)o.remove();return d.p==='x1'?odhGate(d.ib):gate(d.ib)}
 if(x==='ctedit')return ctEditor(d.ib,+d.i);
 if(x==='ctback')return sedeFicha(d.ib,window.__fichaP);
 if(x==='ctdel'){const L=ctList(d.ib);if(!confirm('¿Borrar el contacto «'+(L[+d.i]&&(L[+d.i].n||L[+d.i].d)||'')+'» de la sede IB '+d.ib+'?'))return;const all=CT.get();L.splice(+d.i,1);all[d.ib]=L;CT.set(all);return sedeFicha(d.ib,window.__fichaP)}
 if(x==='ctok'){const c={};document.querySelectorAll('#ov [data-ct]').forEach(n=>c[n.dataset.ct]=n.value.trim());if(!c.n&&!c.d)return alert('Escribe al menos el nombre o la cédula.');const all=CT.get(),L=(all[d.ib]||[]).slice();if(+d.i>=0)L[+d.i]=Object.assign({},c,{ts:Date.now()});else{if(L.length>=3)return alert('La sede ya tiene 3 contactos.');L.push(Object.assign({},c,{ts:Date.now()}))}all[d.ib]=L;CT.set(all);return sedeFicha(d.ib,window.__fichaP)}
 if(x==='ctpick'){if(window.__ctPick)window.__ctPick(+d.i);return}
 if(x==='ctfill'){const c=ctList(job.ib)[+(document.getElementById('ct-sel')||{}).value];if(!c)return;[['c/acn','n'],['c/acc','cg'],['c/acd','d'],['c/act1','t1'],['c/act2','t2'],['c/acm','m']].forEach(([p,k])=>{sp(p,c[k]||'');const n=document.querySelector('input[data-b="'+p+'"]');if(n)n.value=c[k]||''});sv();return}
 if(x==='ctsave'){const c=ctFromJob();if(!c)return alert('Escribe primero el nombre o la cédula de quien acompaña.');const r=await ctSave(job.ib,c);if(r==='igual')alert('Ese contacto ya está guardado igual en la sede.');else if(r){alert('Contacto '+r+'.');document.querySelectorAll('.ctbar').forEach(n=>n.remove());injectSede()}}},true);
// -- aviso al exportar si el acompañante es nuevo o distinto
const CTASKED=new Set();
{const _ex=exportar;exportar=async function(){try{const c=ctFromJob();if(c&&job){const key=job.ib+'|'+JSON.stringify(c);const L=ctList(job.ib),k=ctMatch(L,c);if(!CTASKED.has(key)&&!(k>=0&&ctSame(L[k],c))){CTASKED.add(key);await ctSave(job.ib,c)}}}catch(e){}return _ex.apply(this,arguments)}}
// -- ubicación de sede desde el GPS
function siteLocAsk(pos){try{if(!job||!pos||!pos.c)return;const ib=String(job.ib),[la,lo]=pos.c,S=SL.get(),cur=S[ib];
 if(cur&&HAV(cur.lat,cur.lon,la,lo)<0.01)return;
 if(!confirm('¿Actualizar la ubicación guardada de la sede IB '+ib+' en Sedes cercanas?\nNueva: '+la.toFixed(6)+', '+lo.toFixed(6)))return;
 S[ib]={lat:la,lon:lo,ts:Date.now()};SL.set(S);const V=VIS.get();if(V[ib]){V[ib].lat=la;V[ib].lon=lo;V[ib].src='gps';VIS.set(V)}}catch(e){}}
{const _n=nearData;nearData=async function(){const D=await _n(),S=SL.get();return D.map(x=>S[x.ib]?Object.assign({},x,{lat:S[x.ib].lat,lon:S[x.ib].lon}):x)}}

// -- buscador en la pantalla "Sedes"
{const _n=nearScreen;nearScreen=async function(){await _n.apply(this,arguments);try{const h=document.querySelector('#app h1');if(h)h.textContent='Sedes';const s=document.querySelector('#app .s');if(s&&!document.querySelector('#app .sedesrch'))s.insertAdjacentHTML('beforebegin','<section class="s">'+sedeBox()+'</section>')}catch(e){}}}

// -- IB para las fotos sueltas ("Tomar fotos")
const TFIB={get:()=>LS.g('mtic_tfib')||null,set:o=>LS.s('mtic_tfib',o)};
function wmId(sede){if(job)return 'IB '+(job.ib||'')+(sede?' - '+sede:'');const t=TFIB.get();return t&&t.ib?'IB '+t.ib+(t.sede?' - '+t.sede:''):''}
function tfLast(){let best=null;for(const ib of Object.keys(JI))for(const w of (JI[ib].works||[]))if(!best||(w.ts||0)>best.ts)best={ib,ts:w.ts||0,sede:w.sede||JI[ib].sede||''};return best}
function tfBox(){const t=TFIB.get();return '<section class="s" id="tf-box"><h2>IB de las fotos</h2><div class="m" id="tf-sel">'+(t&&t.ib?'Marca de agua: <b>IB '+esc(t.ib)+(t.sede?' - '+esc(t.sede):'')+'</b>':'Sin IB: la marca saldrá sin IB ni sede.')+'</div><label>Buscar sede o IB<input id="tf-q" placeholder="IB o nombre de la sede" autocomplete="off"></label><div id="tf-r"></div>'+(t&&t.ib?'<button data-x="tfclr">Quitar IB</button>':'')+'</section>'}
{const _p=photosScreen;photosScreen=function(){_p.apply(this,arguments);try{if(!TFIB.get()&&!LS.g('mtic_tfib_off')){const l=tfLast();if(l)TFIB.set({ib:l.ib,sede:l.sede})}const h=document.querySelector('#app h1');if(h&&!document.getElementById('tf-box'))h.insertAdjacentHTML('afterend',tfBox())}catch(e){}}}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='tf-q'){clearTimeout(tfSearch._t);const v=e.target.value;tfSearch._t=setTimeout(()=>tfSearch(v),200)}});
async function tfSearch(q){const box=document.getElementById('tf-r');if(!box)return;const t=sNorm(q).split(/\s+/).filter(Boolean);if(!t.length){box.innerHTML='';return}
 const D=await sedeData(),R=D.filter(s=>{const h=sNorm(s.ib+' '+s.sede+' '+s.mpio);return t.every(x=>h.includes(x))}).slice(0,8);
 box.innerHTML=R.length?R.map(s=>'<button class="activity-row" data-x="tfpick" data-ib="'+esc(s.ib)+'" data-sede="'+esc(s.sede||'')+'"><span><b>IB '+esc(s.ib)+' · '+esc(s.sede||'sin nombre')+'</b><small>'+(s.p==='x1'?'ODH':'7K')+' · '+esc(s.mpio||'')+'</small></span><strong>Elegir</strong></button>').join(''):'<div class="m">Sin resultados.</div>'}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=tfpick],[data-x=tfclr],[data-x=gallery-capture]');if(!b)return;const d=b.dataset;
 if(d.x==='tfpick'){e.stopImmediatePropagation();TFIB.set({ib:d.ib,sede:d.sede});LS.s('mtic_tfib_off',false);photosScreen();return}
 if(d.x==='tfclr'){e.stopImmediatePropagation();LS.s('mtic_tfib',null);LS.s('mtic_tfib_off',true);photosScreen();return}
 // camara nativa con GPS tambien para las fotos sueltas
 const G=PL('GpsCam');if(!(G&&SET.cam==='gps'))return;e.stopImmediatePropagation();
 try{const t=TFIB.get(),r=await G.capture({line1:wmId(t&&t.sede||''),maxEdge:photoMaxEdge(),quality:88,minAcc:30,gallery:SET.gpsGallery!==false});if(!r||r.canceled)return;
  await saveGalleryPhoto(new Blob([Uint8Array.from(atob(r.data),c=>c.charCodeAt(0))],{type:'image/jpeg'}),false);
  if(currentScreen==='photos')photosScreen();else if(currentScreen==='gallery')await galleryScreen()}
 catch(er){alert('No se pudo usar la cámara GPS: '+(er&&er.message||er))}},true);
