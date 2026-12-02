// v5.26: galería a pantalla completa, selección múltiple y compartir
let GSEL=null; // null = modo normal; Set = modo selección
const gIds=()=>[...document.querySelectorAll('.gallery-item [data-x=gallery-delete]')].map(b=>b.dataset.id);
function gDecorate(){const act=document.querySelector('.gallery-actions');if(!act||document.getElementById('gsel-bar'))return;
 const sel=GSEL!==null;
 act.insertAdjacentHTML('beforeend',sel?'':'<button data-x="gselmode">Seleccionar</button>');
 if(sel)act.insertAdjacentHTML('afterend','<div id="gsel-bar" class="r" style="position:sticky;top:0;z-index:5;background:var(--bg,#fff);padding:6px 0"><button class="p" data-x="gshare"'+(GSEL.size?'':' disabled')+'>Compartir ('+GSEL.size+')</button><button data-x="gdelsel"'+(GSEL.size?'':' disabled')+'>Borrar ('+GSEL.size+')</button><button data-x="gall">Todas</button><button data-x="gselend">Cancelar</button></div>');
 document.querySelectorAll('.gallery-item').forEach(a=>{const id=(a.querySelector('[data-x=gallery-delete]')||{dataset:{}}).dataset.id,im=a.querySelector('img');if(!im||!id)return;im.dataset.x='gview';im.dataset.id=id;im.style.cursor='pointer';
  if(sel){const on=GSEL.has(id);a.style.outline=on?'3px solid var(--ac,#0a7)':'';a.insertAdjacentHTML('afterbegin','<div style="position:absolute;z-index:2;margin:6px;font-size:22px;background:#fff;border-radius:50%;width:28px;height:28px;text-align:center;line-height:28px">'+(on?'✔':'')+'</div>');a.style.position='relative'}})}
{const _g=galleryScreen;galleryScreen=async function(){await _g.apply(this,arguments);try{gDecorate()}catch(e){}}}
const u8From=async d=>new Uint8Array(await (await fetch(d)).arrayBuffer());
async function gShare(ids){const files=[];for(const id of ids){const p=await idbGet('gallery',id);if(p&&p.d)files.push({fn:(p.name||('MinTIC_'+id+'.jpg')).replace(/[^\w.\-]/g,'_'),u8:await u8From(p.d)})}
 if(!files.length)return alert('No se encontraron las fotos.');try{await guardar(files)}catch(e){alert('No se pudo compartir: '+(e.message||e))}}
// visor a pantalla completa
let GV=null;
async function gOpen(id){const ids=gIds();GV={ids,i:Math.max(0,ids.indexOf(id)),s:1,x:0,y:0};await gShow()}
async function gShow(){const id=GV.ids[GV.i],p=await idbGet('gallery',id);if(!p)return;GV.s=1;GV.x=GV.y=0;
 let o=document.getElementById('gv');if(!o){o=document.createElement('div');o.id='gv';o.style.cssText='position:fixed;inset:0;background:#000;z-index:99999;touch-action:none;overflow:hidden';document.body.appendChild(o);gTouch(o)}
 o.innerHTML='<img id="gvi" src="'+p.d+'" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:center;user-select:none;-webkit-user-drag:none">'+
 '<div style="position:absolute;top:0;left:0;right:0;display:flex;gap:8px;align-items:center;padding:calc(env(safe-area-inset-top,0px) + 8px) 10px 8px;background:linear-gradient(#000a,#0000);color:#fff"><button data-x="gvx" style="font-size:20px">✕</button><span style="flex:1;text-align:center">'+(GV.i+1)+' / '+GV.ids.length+'</span><button data-x="gvs">Compartir</button></div>'+
 (GV.ids.length>1?'<button data-x="gvp" style="position:absolute;left:8px;top:50%;font-size:28px;opacity:.8">‹</button><button data-x="gvn" style="position:absolute;right:8px;top:50%;font-size:28px;opacity:.8">›</button>':'')}
function gTouch(o){let d0=0,s0=1,px=0,py=0,pan=false;const apply=()=>{const i=document.getElementById('gvi');if(i)i.style.transform='translate('+GV.x+'px,'+GV.y+'px) scale('+GV.s+')'};
 o.addEventListener('touchstart',e=>{if(e.touches.length===2){d0=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);s0=GV.s}else if(e.touches.length===1){px=e.touches[0].clientX;py=e.touches[0].clientY;pan=true}},{passive:true});
 o.addEventListener('touchmove',e=>{if(e.touches.length===2&&d0){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);GV.s=Math.max(1,Math.min(6,s0*d/d0));if(GV.s===1)GV.x=GV.y=0;apply()}else if(e.touches.length===1&&pan&&GV.s>1){GV.x+=e.touches[0].clientX-px;GV.y+=e.touches[0].clientY-py;px=e.touches[0].clientX;py=e.touches[0].clientY;apply()}},{passive:true});
 o.addEventListener('touchend',e=>{if(!e.touches.length){d0=0;pan=false}},{passive:true})}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-x=gview],[data-x=gselmode],[data-x=gselend],[data-x=gall],[data-x=gshare],[data-x=gdelsel],[data-x=gvx],[data-x=gvs],[data-x=gvp],[data-x=gvn]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();const x=b.dataset.x,d=b.dataset;
 if(x==='gview'){if(GSEL!==null){GSEL.has(d.id)?GSEL.delete(d.id):GSEL.add(d.id);return galleryScreen()}return gOpen(d.id)}
 if(x==='gselmode'){GSEL=new Set();return galleryScreen()}
 if(x==='gselend'){GSEL=null;return galleryScreen()}
 if(x==='gall'){const ids=gIds();GSEL=GSEL.size===ids.length?new Set():new Set(ids);return galleryScreen()}
 if(x==='gshare')return gShare([...GSEL]);
 if(x==='gdelsel'){const n=GSEL.size;if(!n||!confirm('¿Borrar '+n+' foto(s) de la biblioteca de la app?\n\nQuedan 7 días en la Papelera por si quieres restaurarlas.'))return;
  for(const id of [...GSEL]){const tid=Date.now().toString(36)+Math.random().toString(36).slice(2,5);const k=await trMove(tid,'gallery',id,'gallery');if(!k)continue;trAdd({id:tid,type:'gal',label:'Foto de la biblioteca',ts:Date.now(),keys:[{s:'ph',k:id,to:'gallery'}]});await idbDel('gallery',id)}
  GSEL=null;return galleryScreen()}
 if(x==='gvx'){const o=document.getElementById('gv');if(o)o.remove();GV=null;return}
 if(x==='gvs')return gShare([GV.ids[GV.i]]);
 if(x==='gvp'){GV.i=(GV.i-1+GV.ids.length)%GV.ids.length;return gShow()}
 if(x==='gvn'){GV.i=(GV.i+1)%GV.ids.length;return gShow()}},true);
