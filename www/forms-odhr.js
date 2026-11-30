/* Formato ODH: Paradas de Reloj (MTI-F15). Plantilla original sin modificar; los formatos 7K no se tocan. */
(function(g){
const F=g.FORMS,digits=F.digits,imf=F.im,dmy=F.dmy;
const nm=v=>{v=String(v==null?'':v).trim();return /^\d{1,15}$/.test(v)?+v:v};
const clean=s=>String(s||'').replace(/[\\/:*?"<>|]/g,'').trim();
const ODHR_CAUSES=['Fuerza Mayor - Vandalismo','Fuerza Mayor - Hurto','Fuerza Mayor - Terrorismo','Fuerza Mayor - Orden Público','Fuerza Mayor – Fenómeno Natural','Caso Fortuito - Centro Digital Temporizado','Caso Fortuito - Fibra Daños Animales y/o Humanos','Caso Fortuito - Manipulación elementos por Terceros','Atribuible terceros - Falla Red Energía Comercial AC','Atribuible Terceros - Falla Infraestructura fisica en la Institución Educativa','Atribuible Terceros - Imposibilidad accesos a predios, propiedad de terceros','Atribuible Terceros - Imposibilidad accesos a la institución educativa','Atribuible Terceros - Imposibilidad programar actividad','Atribuible Terceros - Falla medio de transmisión alquilado terceros (Fibra Optica)','Continuidad Servicio - Trabajo Programado'];
function odhrFile(f){return 'IDBen_'+clean(f.idben)+'-'+imf(f.im)+'-'+(f.fecha||'')+'_Paradas_de_Reloj.xlsx'}
function odhrSpec(f,r,tec,ph,firma,na,place){
  const S='ACTA DE INSTALACIÓN',PF='REGISTRO FOTOGRÁFICO',E='ETIQUETA_RE_FOTOGRÁFICO',C=[],I=[],cm=place==='cell',SH1={shrink:1},c=(ref,val,sheet,st)=>C.push({sheet:sheet||S,ref,val,st});
  c('C2','IDBen_'+clean(f.idben)+'-'+imf(f.im)+'-'+(f.fecha||'')+' Paradas de Reloj');
  c('C9','N° DE CASO :  '+imf(f.im));c('H9','FECHA: '+dmy(f.fecha));
  if(f.res)c('C12',String(f.res).replace(/\.R$/i,'')+'.R');
  c('C14',nm(f.idben));c('E14',f.claro||'');c('G14',nm(f.daneI));c('I14',f.nomI||'',null,SH1);c('L14',nm(f.daneS));c('O14',f.sede||'',null,SH1);
  c('C16',f.resp||'',null,SH1);c('G16',digits(f.cedr));c('I16',digits(f.telr));c('L16',f.mailr||'',null,SH1);
  [1,2,3,4].forEach(n=>{const p=r['p'+n]||{};
    if(p.cause!==''&&p.cause!=null&&!isNaN(+p.cause)){const row=19+ +p.cause;c('G'+row,dmy(p.fi));c('I'+row,p.hi||'');c('K'+row,dmy(p.ff));c('M'+row,p.hf||'');c('O'+row,n)}
    c('C'+(33+n*2),p.desc||'')});
  c('J43',tec.tecn||'');c('J44',tec.tecc||'');c('J45',digits(tec.tecd)||'');c('J46',digits(tec.tect)||'');c('J47',tec.tecm||'');
  if(firma)I.push({sheet:S,range:'J48:M48',...firma,cell:cm});
  c('B80',r.obs||'',PF);
  F.R_SLOTS.forEach(s=>{const p=ph[s.k];if(p&&(p.bytes||p.base64))I.push({sheet:PF,range:s.r,ext:'jpeg',...p,cell:cm});else if(p&&p.na&&na)I.push({sheet:PF,range:s.r,...na,cell:cm})});
  const k=F.coord(f.coord),st={size:11};
  C.push({sheet:E,ref:'D4',val:nm(f.idben),st},{sheet:E,ref:'D5',val:f.sede||'',st},{sheet:E,ref:'D6',val:k?k[1]:'',st},{sheet:E,ref:'E6',val:k?k[0]:'',st},{sheet:E,ref:'D7',val:dmy(f.fecha),st});
  return{cells:C,images:I};
}
F.ODHR_CAUSES=ODHR_CAUSES;F.odhrSpec=odhrSpec;F.odhrFile=odhrFile;
})(typeof window!=='undefined'?window:globalThis);
