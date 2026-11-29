// ===== v5.20: sugerencias aprobadas (resumen previo, duplicar, frases, foto borrosa, calidad, PIN, Maps, reporte semanal)
document.head.insertAdjacentHTML('beforeend','<style>.qph{margin:-4px 0 10px;font-size:12.5px;padding:6px 8px;width:100%}#pinlock{position:fixed;inset:0;z-index:99999;background:var(--bg,#fff);display:flex;align-items:center;justify-content:center;padding:24px}#pinlock>div{width:100%;max-width:320px;text-align:center}#pinlock input{font-size:26px;text-align:center;letter-spacing:8px;width:100%}#pinlock button{width:100%;margin-top:10px}.sx-list{max-height:45vh;overflow:auto;text-align:left;font-size:13px;margin:6px 0}.sx-list div{padding:2px 0}</style>');
const SX={wait:null};
const sxAsk=(html,yes,no)=>new Promise(res=>{SX.wait=res;sheet(html+'<button class="p" data-x="sxok">'+yes+'</button><button data-x="sxno">'+no+'</button>')});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-x=sxok],[data-x=sxno]');if(!b)return;e.stopImmediatePropagation();document.querySelectorAll('.ov').forEach(o=>o.remove());const r=SX.wait;SX.wait=null;if(r)r(b.dataset.x==='sxok')},true);

// 1) Resumen de faltantes antes de exportar
function missingList(w){
 if(!job||job.m||typeof groups!=='function')return[];
 const L=[],f=job.f||{};
 if(!String(f.im||'').trim())L.push('No. de caso IM');
 if(['pc','opc'].includes(job.mode)&&!String(f.imc||'').trim())L.push('No. de caso IM del correctivo');
 if(!String(f.sede||'').trim())L.push('Nombre de la sede');
 if(!String(f.fecha||'').trim())L.push('Fecha');
 if(!String(f.coord||'').trim()&&job.mode!=='r')L.push('Coordenadas del sitio');
 let G=[];try{G=groups()}catch(e){}
 if(['pc','opc'].includes(job.mode)){if(w==='p')G=G.slice(0,1);else if(w==='c')G=G.slice(1)}
 G.forEach(g=>{const miss=(g.x||[]).filter(x=>{const p=(PH[x.ns]||{})[x.k];return !(p&&(p.d||p.na))&&!(typeof naOf==='function'&&naOf(x))});
  if(miss.length)L.push('Fotos · '+g.t+': faltan '+miss.length+' de '+g.x.length+' ('+miss.slice(0,3).map(x=>x.l).join('; ')+(miss.length>3?'…':'')+')')});
 return L}
{const _ex=exportar;exportar=async function(w){
 if(job&&!job.m){const L=missingList(w);if(L.length){const ok=await sxAsk('<b>Antes de exportar</b><div class="m">Esto aún está pendiente (puedes exportar igual):</div><div class="sx-list">'+L.map(x=>'<div>• '+esc(x)+'</div>').join('')+'</div>','Exportar de todos modos','Volver a revisar');if(!ok)return}}
 return _ex.apply(this,arguments)}}

// 2) Duplicar el último trabajo del IB como borrador
function sxAddDup(ib){
 const ws=((JI[ib]&&JI[ib].works)||[]).filter(w=>!MP[w.mode]);if(!ws.length)return;
 const bs=[...document.querySelectorAll('#ov button[data-x=ovx]')],c=bs[bs.length-1];if(!c)return;
 c.insertAdjacentHTML('beforebegin','<button data-x="dupl" data-ib="'+esc(ib)+'">Duplicar el último trabajo como borrador</button>')}
{const _g=gate;gate=function(ib){_g(ib);sxAddDup(ib)}}
{const _o=odhGate;odhGate=function(ib){_o(ib);sxAddDup(ib)}}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=dupl]');if(!b)return;e.stopImmediatePropagation();
 const ib=b.dataset.ib,ws=((JI[ib]&&JI[ib].works)||[]).filter(w=>!MP[w.mode]).sort((a,c)=>(c.ts||0)-(a.ts||0));
 let src=null;for(const w of ws){src=LS.g(workKey(ib,w.id));if(src)break}
 document.querySelectorAll('.ov').forEach(o=>o.remove());
 if(!src)return alert('No se encontró el trabajo anterior.');
 const j=JSON.parse(JSON.stringify(src));j.id=newWorkId();j.xl=[];j.f=j.f||{};j.f.fecha=today();j.f.im='';if('imc' in j.f)j.f.imc='';
 LS.s(workKey(ib,j.id),j);job=j;sv();
 await openJob(ib,j.mode,j.id);
 if(typeof toast==='function'){toast('Borrador creado con los datos del último trabajo. Las fotos no se copian.');setTimeout(()=>toast(''),3500)}},true);

// 3) Frases rápidas en hallazgos y observaciones
const SXPH=['Sin hallazgos.','Se realizó limpieza general del equipo y del gabinete.','Se verificaron conexiones y cableado; sin novedades.','Equipo en funcionamiento normal tras la intervención.','Se realizó prueba de conectividad y navegación con resultado satisfactorio.','Se normaliza el servicio tras reinicio de los equipos.','Se evidencia falla de energía comercial en el sitio.','Medición del sistema de puesta a tierra dentro del rango.','Se reemplaza el equipo por falla; el equipo retirado queda a cargo del aliado.'];
const sxPhr=()=>SXPH.concat(LS.g('mtic_phr')||[]);
function sxAddPhrases(){document.querySelectorAll('textarea[data-b]').forEach(t=>{
 if(t.closest('#ov')||t.dataset.qph)return;t.dataset.qph='1';const l=t.closest('label')||t;
 const s=document.createElement('select');s.className='qph';s.innerHTML='<option value="">Frases rápidas…</option>'+sxPhr().map((p,i)=>'<option value="'+i+'">'+esc(p.length>60?p.slice(0,58)+'…':p)+'</option>').join('')+'<option value="+">➕ Agregar mi propia frase…</option>';
 s.onchange=()=>{let v=s.value;s.value='';if(v==='')return;let txt;if(v==='+'){txt=(prompt('Escribe la frase que quieres guardar:')||'').trim();if(!txt)return;const a=LS.g('mtic_phr')||[];a.push(txt);LS.s('mtic_phr',a)}else txt=sxPhr()[+v];
  t.value=(t.value.trim()?t.value.replace(/\s+$/,'')+' ':'')+txt;t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}))};
 l.after(s)})}

// 4) Alerta de foto borrosa u oscura al capturar
async function sxQuality(file){
 let bmp;try{bmp=await createImageBitmap(file)}catch(e){return null}
 const k=Math.min(1,220/Math.max(bmp.width,bmp.height)),w=Math.max(8,Math.round(bmp.width*k)),h=Math.max(8,Math.round(bmp.height*k)),c=document.createElement('canvas');c.width=w;c.height=h;
 const x=c.getContext('2d');x.drawImage(bmp,0,0,w,h);try{bmp.close()}catch(e){}
 const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);let sum=0;
 for(let i=0;i<w*h;i++){g[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];sum+=g[i]}
 const mean=sum/(w*h);let m=0,m2=0,n=0;
 for(let y=1;y<h-1;y++)for(let xx=1;xx<w-1;xx++){const i=y*w+xx,l=4*g[i]-g[i-1]-g[i+1]-g[i-w]-g[i+w];m+=l;m2+=l*l;n++}
 const v=m2/n-(m/n)*(m/n);
 return{mean,lap:v,dark:mean<40,blur:v<14&&mean>=40}}
{const _p=proc;proc=async function(ns,k,fl,mk){
 if(mk&&SET.qa!==false&&fl&&fl.size){try{const q=await sxQuality(fl);if(q&&(q.dark||q.blur)){if(!confirm('La foto parece '+(q.dark?'muy oscura':'borrosa')+'. ¿Usarla de todos modos?\n\nAceptar: usarla · Cancelar: volver a tomarla'))return}}catch(e){}}
 return _p.apply(this,arguments)}}

// 6) Bloqueo con PIN
const PINK='mtic_pin';
async function pinHash(p){const b=new TextEncoder().encode('mtic|'+p);try{if(crypto&&crypto.subtle){const h=await crypto.subtle.digest('SHA-256',b);return Array.from(new Uint8Array(h)).map(x=>x.toString(16).padStart(2,'0')).join('')}}catch(e){}let h=5381;for(const c of 'mtic|'+p)h=((h<<5)+h+c.charCodeAt(0))>>>0;return 'x'+h}
function pinShow(){
 if(document.getElementById('pinlock')||!LS.g(PINK))return;
 const o=document.createElement('div');o.id='pinlock';o.innerHTML='<div><h2>Aplicación bloqueada</h2><input id="pin-in" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="PIN"><div class="m" id="pin-m"></div><button class="p" id="pin-ok">Entrar</button><button id="pin-forgot">Olvidé mi PIN</button></div>';
 document.body.appendChild(o);const inp=o.querySelector('#pin-in'),msg=o.querySelector('#pin-m');setTimeout(()=>inp.focus(),50);
 const go=async()=>{if(await pinHash(inp.value)===LS.g(PINK)){o.remove();PINT.last=Date.now()}else{msg.textContent='PIN incorrecto.';inp.value=''}};
 o.querySelector('#pin-ok').onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()};
 o.querySelector('#pin-forgot').onclick=()=>{const c=String(PROF.ced||'').trim();if(!c){msg.textContent='Sin cédula en el Perfil no hay recuperación.';return}const v=prompt('Para quitar el PIN escribe la cédula guardada en tu Perfil:');if(v!==null&&v.trim()===c){LS.s(PINK,null);try{localStorage.removeItem(PINK)}catch(e){}o.remove()}else if(v!==null)msg.textContent='La cédula no coincide.'}}
const PINT={last:Date.now()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)PINT.last=Date.now();else if(LS.g(PINK)&&Date.now()-PINT.last>60000)pinShow()});
pinShow();
function sxPinCard(){const has=!!LS.g(PINK);return '<div class="s" id="sx-card"><h2>Seguridad y fotos</h2><div class="m">PIN de la aplicación: '+(has?'activo (se pide al abrir y tras 1 minuto en segundo plano).':'desactivado.')+' Para recuperarlo se usa la cédula del Perfil.</div><div class="r"><button data-x="pinset">'+(has?'Cambiar PIN':'Activar PIN')+'</button>'+(has?'<button data-x="pinoff">Quitar PIN</button>':'')+'</div>'+
 '<label style="margin-top:10px">Calidad JPEG de las fotos<select id="sx-q">'+[[95,'Alta (95)'],[85,'Normal (85)'],[75,'Media (75)'],[60,'Baja (60) · archivos más livianos']].map(a=>'<option value="'+a[0]+'"'+((SET.q||85)==a[0]?' selected':'')+'>'+a[1]+'</option>').join('')+'</select></label>'+
 '<label><input type="checkbox" id="sx-qa"'+(SET.qa===false?'':' checked')+' style="width:auto"> Avisar si una foto sale borrosa u oscura</label>'+
 '<h2 style="margin-top:14px">Reporte semanal</h2><div class="m">Excel con los IB visitados y los seriales cambiados en los últimos 7 días.</div><div class="r"><button data-x="wkrep">Generar reporte semanal</button></div></div>'}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=pinset],[data-x=pinoff],[data-x=wkrep],[data-x=maps]');if(!b)return;e.stopImmediatePropagation();const x=b.dataset.x;
 if(x==='pinset'){if(!String(PROF.ced||'').trim())return alert('Primero guarda tu cédula en Perfil: es la forma de recuperar el acceso si olvidas el PIN.');
  const a=prompt('Nuevo PIN (4 a 8 números):')||'';if(!/^\d{4,8}$/.test(a))return a&&alert('El PIN debe tener de 4 a 8 números.');if(prompt('Repite el PIN:')!==a)return alert('No coinciden.');LS.s(PINK,await pinHash(a));alert('PIN activado.');opt()}
 else if(x==='pinoff'){if(!confirm('¿Quitar el PIN de la aplicación?'))return;if(await pinHash(prompt('Escribe el PIN actual:')||'')!==LS.g(PINK))return alert('PIN incorrecto.');try{localStorage.removeItem(PINK)}catch(er){}opt()}
 else if(x==='wkrep')weeklyReport();
 else if(x==='maps'){const i=$('input[data-b="f/coord"]'),n=((i&&i.value)||'').match(/-?\d+(?:\.\d+)?/g);if(!n||n.length<2)return alert('Primero escribe o captura las coordenadas (latitud, longitud).');
  const u='https://www.google.com/maps/search/?api=1&query='+n[0]+','+n[1];try{window.open(u,'_system')}catch(er){location.href=u}}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.id==='sx-q'){SET.q=+t.value;LS.s('mtic_set',SET)}else if(t.id==='sx-qa'){SET.qa=t.checked;LS.s('mtic_set',SET)}});
function sxOpt(){const h=document.querySelector('#app h1');if(!h||h.textContent!=='Opciones'||document.getElementById('sx-card'))return;
 const ds=[...document.querySelectorAll('#app .s')].find(s=>/Datos y almacenamiento/.test((s.querySelector('h2')||{}).textContent||''));if(ds)ds.insertAdjacentHTML('beforebegin',sxPinCard());else document.getElementById('app').insertAdjacentHTML('beforeend',sxPinCard())}

// 7) Abrir la ubicación en Maps
function sxMaps(){const i=document.querySelector('input[data-b="f/coord"]');if(!i||document.querySelector('[data-x=maps]'))return;const g=document.querySelector('button[data-x=gps]');if(g)g.insertAdjacentHTML('afterend','<button data-x="maps" type="button">📍 Abrir en Maps</button>')}

// 8) Reporte semanal en Excel
function xlsxMulti(sheets){
 const E=s=>String(s==null?'':s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),col=i=>String.fromCharCode(65+i),z=new JSZip();
 const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 z.file('[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
 z.file('_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 z.file('xl/workbook.xml',H+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>'<sheet name="'+E(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 z.file('xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
 z.file('xl/styles.xml',H+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 sheets.forEach((s,i)=>z.file('xl/worksheets/sheet'+(i+1)+'.xml',H+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+s.h.map((h,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+((s.w||[])[k]||18)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+[s.h].concat(s.r).map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((v,ci)=>'<c r="'+col(ci)+(ri+1)+'" t="inlineStr"'+(ri===0?' s="1"':'')+'><is><t xml:space="preserve">'+E(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+col(s.h.length-1)+(s.r.length+1)+'"/></worksheet>'));
 return z.generateAsync({type:'uint8array',compression:'DEFLATE'})}
async function weeklyReport(days){
 days=days||7;const cut=Date.now()-days*86400000,d0=new Date(cut),ds=d0.getFullYear()+'-'+pad(d0.getMonth()+1)+'-'+pad(d0.getDate()),dmy=v=>typeof sdbDmy==='function'?sdbDmy(v):v;
 const visits=[];
 for(const ib of Object.keys(JI)){const s=JI[ib];for(const w of (s.works||[])){if((w.ts||0)<cut)continue;const j=LS.g(workKey(ib,w.id))||{},f=j.f||{};
  visits.push([ib,f.sede||w.sede||s.sede||'',f.mpio||w.mpio||s.mpio||'',MODO[w.mode]||w.mode,dmy(f.fecha||''),f.im||'',(j.xl&&j.xl.length)?'Exportado':'Borrador'])}}
 visits.sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 let ser=[];try{ser=(await sdbData()).filter(r=>(r.estado==='Instalado'||r.estado==='Retirado')&&String(r.fecha||'')>=ds).map(r=>[r.ib,r.sede,r.sap,r.desc,r.serial,r.estado,dmy(r.fecha),r.fmt])}catch(e){}
 if(!visits.length&&!ser.length)return alert('No hay trabajos ni seriales en los últimos '+days+' días.');
 const u=await xlsxMulti([{name:'IB visitados',h:['IB','Sede','Municipio','Formato','Fecha','Caso IM','Estado'],r:visits,w:[10,36,18,30,12,14,12]},{name:'Seriales cambiados',h:['IB','Sede','SAP','Descripción','Serial','Estado','Fecha','Formato'],r:ser,w:[10,36,12,44,22,12,12,24]}]);
 await guardar([{u8:u,fn:'Reporte_semanal_'+today()+'.xlsx'}])}

new MutationObserver(()=>{clearTimeout(sxAddPhrases._t);sxAddPhrases._t=setTimeout(()=>{try{sxAddPhrases();sxOpt();sxMaps()}catch(e){}},40)}).observe(document.body,{childList:true,subtree:true});
