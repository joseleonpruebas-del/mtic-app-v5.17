// ===== ODH (programa aparte): correctivo MTI-F08, con su propia semilla.
// No modifica el flujo de 7K: se engancha a las funciones existentes solo cuando el trabajo es de ODH (modo 'o').
MODO.o='ODH · Correctivo';MODO.or='ODH · Parada de reloj';MODO.opc='ODH · Preventivo + correctivo';
// fotos del preventivo que también sirven al correctivo (mismo criterio de 7K: preventivo -> correctivo); las 4 de OEXTRA solo existen en el correctivo
const MAPO={op1:'w0',op2:'w1',op3:'w2',op6:'w8',op7:'w7',op9:'w12',op10:'w9',op11:'w10',op12:'w13',op13:'w14',op14:'w15',op15:'w16',op16:'w17',op17:'w18'},OEXTRA=['op0','op4','op5','op8'];
const odhMix=()=>job&&job.mode==='opc';
document.head.insertAdjacentHTML('beforeend','<style>.odh-start{border-left:4px solid var(--ac)}</style>');
document.body.insertAdjacentHTML('beforeend','<datalist id="ids-odh">'+Object.keys(SEED_ODH).map(k=>'<option value="'+k+'">'+esc(SEED_ODH[k][6])+'</option>').join('')+'</datalist>');
const ODH_KEEP=['resp','cedr','telr','mailr','coord'];
function odhNewJob(ib,mode){
 const j=freshJob(ib,mode||'o'),e=SEED_ODH[ib];j.o={q:{},sr:{},hall:'',acn:'',acc:'',acd:'',act1:'',act2:'',acm:'',obsP:'',obsA:'',obsD:''};
 if(e){j.f.claro=e[0];j.f.res=e[1];j.f.cpob=e[2];j.f.daneI=e[3];j.f.nomI=e[4];j.f.daneS=e[5];j.f.sede=e[6]}
 if(mode==='op'||mode==='opc')F.OPA.forEach(a=>{j.p.a[a[0]]='SI'});
 return j
}
async function startOdh(ib,mode){
 mode=mode||'o';const j=odhNewJob(ib,mode),site=JI[ib];let previous=null;
 for(const w of (site&&site.works||[]).filter(w=>w.mode==='o'||w.mode==='op'||w.mode==='opc'||w.mode==='or').sort((a,b)=>(b.ts||0)-(a.ts||0))){previous=LS.g(workKey(ib,w.id));if(previous)break}
 if(previous&&previous.f)ODH_KEEP.forEach(k=>{if(previous.f[k])j.f[k]=previous.f[k]});
 job=j;PH={w:{},p:{},c:{},r:{},o:{}};sv();gpsOn();screen();autoCoord()
}
async function openOdh(ib,id,mode){
 mode=mode||'o';let j=id?LS.g(workKey(ib,id)):null;
 if(!j){for(const w of ((JI[ib]&&JI[ib].works)||[]).filter(w=>w.mode===mode).sort((a,b)=>(b.ts||0)-(a.ts||0))){j=LS.g(workKey(ib,w.id));if(j)break}}
 if(!j)return startOdh(ib,mode);
 mode=['op','opc','or'].includes(j.mode)?j.mode:'o';const d=odhNewJob(ib,mode);j.f=Object.assign({},d.f,j.f);j.o=Object.assign({},d.o,j.o);j.p=Object.assign({},d.p,j.p);j.r=Object.assign({p1:{},p2:{},p3:{},p4:{},obs:''},j.r);j.xl=j.xl||[];j.mode=mode;j.q=j.q||{};job=j;PH={w:{},p:{},c:{},r:{},o:{}};
 (await idbRange('ph',photoPrefix(j))).forEach(([k,v])=>{const s=k.split('|'),off=j.id?2:1;if(PH[s[off]])PH[s[off]][s[off+1]]=v});
 sv();gpsOn();screen();autoCoord()
}
function odhGate(ib){
 const e=SEED_ODH[ib],W=(m)=>((JI[ib]&&JI[ib].works)||[]).filter(w=>w.mode===m);
 if(!e&&!confirm('Este IB no está en la semilla de ODH. ¿Continuar y llenar los datos a mano?'))return;
 const b=(m,t)=>'<button data-x="odhmode" data-m="'+m+'" data-ib="'+esc(ib)+'">'+t+'</button>';
 sheet('<b>ODH · IB '+esc(ib)+(e?' · '+esc(e[6]):'')+'</b><div class="m">¿Qué formato vas a realizar? Siempre se inicia un borrador nuevo; los trabajos anteriores siguen en el historial.</div>'+b('newp','Solo preventivo')+b('newc','Solo correctivo')+b('newpc','Preventivo y correctivo (los dos en una pantalla)')+b('newr','Parada de reloj')+(W('op').length?b('lastp','Continuar el último preventivo'):'')+(W('o').length?b('lastc','Continuar el último correctivo'):'')+(W('opc').length?b('lastpc','Continuar el último preventivo y correctivo'):'')+(W('or').length?b('lastr','Continuar la última parada de reloj'):'')+'<button data-x="ovx">Cancelar</button>')
}
// ---- formulario ODH
const OSAP=(p,l,blank)=>{const v=String(gp(p)||'');return '<label>'+l+'<select data-b="'+p+'"><option value="">'+blank+'</option>'+(v&&!EQ_ODH.some(e=>e[0]===v)?'<option value="'+esc(v)+'" selected>'+esc(v)+'</option>':'')+EQ_ODH.map(e=>'<option value="'+esc(e[0])+'"'+(v===e[0]?' selected':'')+'>'+esc(e[0]+' — '+e[1])+'</option>').join('')+'</select></label>'};
function odhGeneral(){return '<div class="s"><h2>Información general</h2><label>Colocar las fotos e imágenes en el Excel<select data-b="f/place"><option value="float"'+(job.f.place!=='cell'?' selected':'')+'>Sobre las celdas</option><option value="cell"'+(job.f.place==='cell'?' selected':'')+'>Dentro de la celda</option></select></label><div class="g2"><label>Contratista<input disabled value="'+F.FIX.contratista+'"></label>'+I('f/res','Resolución',{im:'numeric'})+'</div>'+
 I('f/idben','ID beneficiario (IB)',{ro:1})+I('f/claro','ID CLARO')+(odhMix()?I('f/im','No. de caso IM del preventivo (ej. IM1234567)',{im:'text',cap:1})+I('f/imc','No. de caso IM del correctivo (ej. IM1234567)',{im:'text',cap:1}):I('f/im','No. de caso IM (ej. IM1234567)',{im:'text',cap:1}))+I('f/fecha','Fecha',{t:'date'})+
 I('f/daneI','Código DANE institución')+I('f/nomI','Nombre de la institución')+I('f/daneS','Código DANE sede')+I('f/sede','Nombre de la sede')+I('f/cpob','Centro poblado')+
 I('f/resp','Nombre del responsable IE')+I('f/cedr','Número de cédula del responsable',{n:1})+I('f/telr','Teléfono de contacto',{n:1})+I('f/mailr','Correo electrónico')+
 I('f/coord','Coordenadas del sitio (latitud, longitud)')+'<div class="m" id="gl"></div><div class="r" style="margin-top:6px"><button data-x="gps">Usar GPS ahora</button></div>'+
 '<div class="m">Las fotos tomadas incluyen una marca de agua con IB y sede, coordenadas y fecha. Las imágenes importadas conservan su contenido original.</div></div>'}
const odhEq=()=>'<div class="s"><h2>Equipos instalados / retirados (cantidad 1 a 4)</h2><div class="m">Lo que dejes vacío queda como N/A, igual que la plantilla.</div><input id="flt" placeholder="Buscar equipo o SAP"><div class="eq m"><span></span><span>Retirado</span><span>Instalado</span></div>'+EQ_ODH.map((e,i)=>'<div class="eq" data-t="'+esc((e[0]+' '+e[1]).toLowerCase())+'"><span>'+e[0]+'<br>'+esc(e[1])+'</span><input type="number" min="1" max="4" inputmode="numeric" data-b="o/q/r'+i+'" value="'+esc(gp('o/q/r'+i))+'"><input type="number" min="1" max="4" inputmode="numeric" data-b="o/q/i'+i+'" value="'+esc(gp('o/q/i'+i))+'"></div>').join('')+'</div>';
function odhSer(){let h='';for(let i=0;i<5;i++)h+='<div class="g2" style="margin-top:6px"><div>'+OSAP('o/sr/r'+i,'SAP retirado '+(i+1),'Selecciona código SAP')+SI('o/sr/rs'+i,'Serial retirado')+'</div><div>'+OSAP('o/sr/i'+i,'SAP instalado '+(i+1),'Igual al retirado')+SI('o/sr/is'+i,'Serial instalado')+'</div></div>';
 h+='<div class="g2" style="margin-top:6px"><div>'+OSAP('o/sr/r5','SAP retirado 6 (solo para la foto #6)','Sin SAP')+'</div><div>'+OSAP('o/sr/i5','SAP instalado 6','Igual al retirado')+'</div></div>';
 return '<div class="s"><h2>Serial de equipos retirados e instalados</h2><div class="m">Si no eliges SAP instalado, se usa el mismo SAP del retirado. Escribe o escanea los seriales.</div>'+h+'</div>'}
const odhFalla=()=>'<div class="s"><h2>Descripción de la falla / hallazgos</h2>'+TA('o/hall','',4)+'</div>';
const odhAcomp=()=>'<div class="s"><h2>Quien acompaña en la institución educativa</h2>'+I('o/acn','Nombres y apellidos')+I('o/acc','Cargo')+I('o/acd','Número de cédula',{n:1})+I('o/act1','Teléfono o celular 1',{n:1})+I('o/act2','Teléfono o celular 2',{n:1})+I('o/acm','Correo electrónico')+'</div>';
const odhObs=()=>'<div class="s"><h2>Observaciones</h2>'+TA('o/obsP','Pruebas necesarias',2)+TA('o/obsA','Registro antes',2)+TA('o/obsD','Registro después',2)+'</div>';
function odhBody(){return odhGeneral()+odhEq()+odhSer()+odhFalla()+odhAcomp()+tecnico().replace('Datos de quien repara y del NOC','Quien repara el servicio')+phSec()+odhObs()}
const odhBar=()=>(odhMix()?'<button class="p" data-x="exp" data-w="both">Generar los dos formatos</button><div class="g2" style="margin-top:8px"><button data-x="exp" data-w="p">Solo preventivo</button><button data-x="exp" data-w="c">Solo correctivo</button></div>':'<button class="p" data-x="exp" data-w="'+job.mode+'">Exportar a Excel</button>')+'<div id="msg" class="m" style="margin:10px 0"></div>';
const odhpAct=()=>'<div class="s"><h2>Actividades de mantenimiento preventivo</h2>'+F.OPA.map(a=>'<div class="ar"><span>'+a[0]+'</span><span>'+a[1]+'</span><select data-b="p/a/'+a[0]+'"><option value=""></option>'+['SI','NO'].map(o=>'<option value="'+o+'"'+(job.p.a[a[0]]===o?' selected':'')+'>'+o+'</option>').join('')+'</select></div>').join('')+'</div>';
const odhpSer=()=>'<div class="s"><h2>Seriales de equipos (preventivo)</h2>'+F.OPS.map((e,i)=>'<b style="font-size:13px">'+e+'</b><div class="g2"><div>'+SI('p/s/r'+i,'Retirado')+'</div><div>'+SI('p/s/i'+i,'Instalado')+'</div></div>').join('')+'</div>';
function odhpBody(){return odhGeneral()+odhpAct()+odhpSer()+secHallP()+tecnico()+phSec()}
const odhSecPar=()=>'<div class="s"><h2>Paradas de reloj</h2><div class="m">Cada causa solo puede usarse en una parada, porque la plantilla tiene una fila por causa. Deja vacías las paradas que no apliquen.</div>'+[1,2,3,4].map(n=>'<details data-sec="Parada '+n+'"'+(n===1?' open':'')+'><summary>Parada de reloj '+n+'</summary><label>Causa<select data-b="r/p'+n+'/cause"><option value="">Sin parada</option>'+F.ODHR_CAUSES.map((c,i)=>'<option value="'+i+'"'+(String(gp('r/p'+n+'/cause'))===String(i)?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label><div class="g2">'+I('r/p'+n+'/fi','Fecha inicial',{t:'date'})+I('r/p'+n+'/hi','Hora inicial',{t:'time'})+I('r/p'+n+'/ff','Fecha fin',{t:'date'})+I('r/p'+n+'/hf','Hora fin',{t:'time'})+'</div>'+TA('r/p'+n+'/desc','Descripción de la parada de reloj '+n,3)+'</details>').join('')+TA('r/obs','Observaciones',3)+'</div>';
function odhrBody(){return odhGeneral()+odhSecPar()+tecnico()+phSec()}
const odhrGroups=()=>grp(F.R_SLOTS.map(s=>({ns:'r',k:s.k,l:s.l,s})));
function odhmBody(){return odhGeneral()+odhpAct()+odhpSer()+secHallP()+'<h1 style="margin-top:18px">Apartados del correctivo</h1>'+odhEq()+odhSer()+odhFalla()+odhAcomp()+tecnico()+phSec()+odhObs()}
const odhpGroups=()=>[{t:'Registro fotográfico del preventivo',x:F.W_SLOTS.map((s,i)=>({ns:'w',k:s.k,l:(i+1)+'. '+s.l,s}))}];
const odhGroups=()=>{const O=F.O_SLOTS.map(s=>({ns:'o',k:s.k,l:s.l,s}));return odhMix()?odhpGroups().concat(grp(O.filter(x=>x.s.sh!=='p'||OEXTRA.includes(x.k)))):grp(O)};
async function odhGenO(m,mix){
 const f=mix?Object.assign({},job.f,{im:job.f.imc}):job.f,fm=signature(),ph={};
 const get=s=>{let p=PH.o[s.k];if(!(p&&(p.d||p.na))&&mix&&MAPO[s.k])p=PH.w[MAPO[s.k]];return p};
 const total=F.O_SLOTS.filter(s=>{const p=get(s);return p&&p.d}).length;let n=0;
 for(const s of F.O_SLOTS){const p=get(s);if(p&&p.d){n++;m.textContent='Optimizando foto '+n+' de '+total+' del correctivo...';ph[s.k]=await excelPhoto(p);await new Promise(requestAnimationFrame)}else if(p&&p.na)ph[s.k]={na:1}}
 const spec=F.odhSpec(f,job.o,tec,ph,fm,naImg(),f.place),fn=F.odhFile(f),u=await XL.fill(TPL.odh,spec),id=Date.now()+'-o';
 await idbPut('xl',id,u);JI[job.ib].xl=(JI[job.ib].xl||[]).concat([{id,t:'o',fn,ts:Date.now(),size:u.size||u.length}]);LS.s('mtic_jobs',JI);return{u8:u,fn}}
async function odhGenP(m,mix){
 const f=job.f,fm=signature(),ph={},total=F.W_SLOTS.filter(s=>PH.w[s.k]&&PH.w[s.k].d).length;let n=0;
 for(const s of F.W_SLOTS){const p=PH.w[s.k];if(p&&p.d){n++;m.textContent='Optimizando foto '+n+' de '+total+' del preventivo...';ph[s.k]=await excelPhoto(p);await new Promise(requestAnimationFrame)}else if(p&&p.na)ph[s.k]={na:1}}
 const pp=mix?Object.assign({},job.p,{imc:F.im(f.imc)}):job.p;
 const spec=F.odhpSpec(f,pp,tec,ph,fm,naImg(),f.place),fn=F.odhpFile(f),u=await XL.fill(TPL.odhp,spec),id=Date.now()+'-op';
 await idbPut('xl',id,u);JI[job.ib].xl=(JI[job.ib].xl||[]).concat([{id,t:'op',fn,ts:Date.now(),size:u.size||u.length}]);LS.s('mtic_jobs',JI);return{u8:u,fn}}
async function odhGenR(m){
 const f=job.f,fm=signature(),ph={},total=F.R_SLOTS.filter(s=>PH.r[s.k]&&PH.r[s.k].d).length;let n=0;
 for(const s of F.R_SLOTS){const p=PH.r[s.k];if(p&&p.d){n++;m.textContent='Optimizando foto '+n+' de '+total+' de la parada de reloj...';ph[s.k]=await excelPhoto(p);await new Promise(requestAnimationFrame)}else if(p&&p.na)ph[s.k]={na:1}}
 const spec=F.odhrSpec(f,job.r,tec,ph,fm,naImg(),f.place),fn=F.odhrFile(f),u=await XL.fill(TPL.odhr,spec),id=Date.now()+'-or';
 await idbPut('xl',id,u);JI[job.ib].xl=(JI[job.ib].xl||[]).concat([{id,t:'or',fn,ts:Date.now(),size:u.size||u.length}]);LS.s('mtic_jobs',JI);return{u8:u,fn}}
// which: 'o' (correctivo), 'op' (preventivo) o 'both' (preventivo y correctivo)
async function exportarOdhAny(which){
 const m=$('#msg'),f=job.f,mix=odhMix(),types=which==='both'?['op','o']:[which];
 for(const t of types){if(!F.im(t==='o'&&mix?f.imc:f.im)){alert('Falta el No. de caso IM'+(mix?(t==='o'?' del correctivo':' del preventivo'):'')+': se usa en el nombre del archivo.');return}}
 if(!f.fecha){alert('Falta la fecha.');return}
 if(types.includes('or')){const cs=[1,2,3,4].map(n=>job.r['p'+n].cause).filter(v=>v!==''&&v!=null);if(!cs.length){alert('Elige al menos la causa de una parada de reloj.');return}if(new Set(cs).size!==cs.length){alert('Hay dos paradas con la misma causa. La plantilla tiene una sola fila por causa: usa causas distintas.');return}}
 const warn=[];if(!F.coord(f.coord))warn.push('coordenadas');if(!f.sede)warn.push('nombre de la sede');
 if(types.includes('op')){const sf=F.W_SLOTS.filter(s=>!(PH.w[s.k]&&(PH.w[s.k].d||PH.w[s.k].na))).length;if(sf)warn.push(sf+' fotos del preventivo')}
 if(warn.length&&!confirm('Falta: '+warn.join(', ')+'. ¿Continuar?'))return;
 m.textContent='Generando Excel...';
 try{const out=[];for(const t of types)out.push(t==='op'?await odhGenP(m,mix):t==='or'?await odhGenR(m):await odhGenO(m,mix));
  await guardar(out);m.textContent='Listo: '+out.map(o=>o.fn).join(' y ')+'. Queda una copia en el Registro.'}
 catch(e){m.textContent=(e&&(e.code==='declined'||/cancel/i.test(e.message||'')))?'Cancelado (la copia sí quedó en el Registro).':'No se pudo exportar: '+((e&&e.message)||e)}
}
const exportarOdh=()=>exportarOdhAny('o'),exportarOdhp=()=>exportarOdhAny('op');
// ---- enganches (solo actúan cuando el trabajo es ODH)
{const _home=home,_body=body,_bar=bar,_groups=groups,_exportar=exportar,_openJob=openJob;
 home=function(){_home();const s=document.querySelector('.home-start');if(!s)return;const h=s.querySelector('h2');if(h)h.textContent='7K - Registrar MTTO';
  s.insertAdjacentHTML('afterend','<section class="s home-start odh-start"><h2>ODH - Registrar MTTO</h2><label>Busca el sitio por su IB<input id="ibin-odh" list="ids-odh" inputmode="numeric" placeholder="Escribe o selecciona el IB de ODH"></label><div class="m" id="ibh-odh"></div><button class="p" style="margin-top:8px" data-x="odhgo">Continuar con ODH</button></section>')};
 body=function(){return job&&job.mode==='o'?odhBody():job&&job.mode==='op'?odhpBody():job&&job.mode==='opc'?odhmBody():job&&job.mode==='or'?odhrBody():_body()};
 bar=function(){return job&&(job.mode==='o'||job.mode==='op'||job.mode==='opc'||job.mode==='or')?odhBar():_bar()};
 groups=function(){return job&&job.mode==='or'?odhrGroups():job&&(job.mode==='o'||job.mode==='opc')?odhGroups():job&&job.mode==='op'?odhpGroups():_groups()};
 exportar=function(w){if(odhMix())return exportarOdhAny(w==='both'?'both':w==='p'?'op':'o');return w==='o'?exportarOdhAny('o'):w==='op'?exportarOdhAny('op'):w==='or'?exportarOdhAny('or'):_exportar(w)};
 openJob=async function(ib,mode,id){if(mode==='o'||mode==='op'||mode==='opc'||mode==='or')return openOdh(ib,id,mode);return _openJob(ib,mode,id)};
}
document.addEventListener('input',e=>{const t=e.target;if(t.id==='ibin-odh'){const v=t.value.trim(),r=SEED_ODH[v];$('#ibh-odh').textContent=r?r[6]+' · '+r[4]+' · '+r[2]:(v.length>=4?'Este IB no está en la semilla de ODH: podrás llenar los datos a mano.':'')}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-x]');if(!b)return;const d=b.dataset;
 if(d.x==='odhgo'){const v=($('#ibin-odh').value||'').trim();if(!v)return alert('Escribe el IB de ODH.');odhGate(v)}
 else if(d.x==='odhmode'){const o=$('#ov');if(o)o.remove();if(d.m==='newp')await startOdh(d.ib,'op');else if(d.m==='newc')await startOdh(d.ib,'o');else if(d.m==='newpc')await startOdh(d.ib,'opc');else if(d.m==='newr')await startOdh(d.ib,'or');else if(d.m==='lastr')await openOdh(d.ib,null,'or');else if(d.m==='lastp')await openOdh(d.ib,null,'op');else if(d.m==='lastpc')await openOdh(d.ib,null,'opc');else await openOdh(d.ib,null,'o')}});
