// ===== pantalla de inicio organizada: 7K y ODH en una fila, AMRTX en otra, consultas en otra
document.head.insertAdjacentHTML('beforeend','<style>section.home-start:not(.m-start){border-left:4px solid var(--ac)}#amrtx-fmt .m-start{border-left:0}.hrow{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}.hrow>.s{margin:0!important;padding:8px;min-width:0}.hrow h2{font-size:13.5px;margin:0 0 4px}.hrow label{font-size:11.5px}.hrow input{font-size:13px;padding:7px 8px}.hrow .m,.hrow .m-sug{font-size:11px}.hrow button{padding:7px 6px;font-size:12px}.hrow .ibrow button{padding:7px 8px}.hrow .home-card{padding:8px 10px;min-height:0}.hrow .home-card span{display:none}.hrow .home-card b{font-size:13px}.hrow .r button{width:100%}</style>');
function homeLayout(){
 const app=document.getElementById('app');if(!app||!app.querySelector('.home-header'))return;
 const q=s=>app.querySelector(s),x1=q('.m-start[data-p=x1]'),x2=q('.m-start[data-p=x2]');
 const mk=()=>{const d=document.createElement('div');d.className='hrow';return d};
 // 7K y ODH: una tarjeta por fila (como antes); el AMRTX se elige dentro de cada una
 const i7=q('#ibin'),io=q('#ibin-odh');
 if(i7){i7.removeAttribute('inputmode');i7.placeholder='IB o nombre de la sede';const l=i7.closest('label');if(l&&l.firstChild)l.firstChild.textContent='Busca el sitio por su IB o nombre'}
 if(io){io.removeAttribute('inputmode');io.placeholder='IB o nombre de la sede';const l=io.closest('label');if(l&&l.firstChild)l.firstChild.textContent='Busca el sitio por su IB o nombre'}
 // sin lista del teclado: la lista de IB sale solo con la flecha
 [i7,io].forEach(i=>{if(i){i.removeAttribute('list');i.setAttribute('autocomplete','off')}});
 // las secciones AMRTX se conservan (con "Actualizar formato") dentro de un desplegable al final
 if(x1&&x2&&!q('#amrtx-fmt')){const d=document.createElement('details');d.id='amrtx-fmt';d.className='s';d.innerHTML='<summary><b>Formatos AMRTX (versión instalada y actualizar)</b></summary>';x2.before(d);d.append(x2,x1);x1.style.margin='8px 0 0';x2.style.margin='8px 0 0'}
 // el desplegable AMRTX solo sirve para ver la versión instalada y cargar versiones nuevas (no para crear trabajos)
 [x1,x2].forEach(x=>{if(!x)return;['label','.m-sug','button[data-x=mgo]'].forEach(sel=>x.querySelectorAll(sel).forEach(n=>n.remove()));const h=x.querySelector('h2');if(h)h.textContent=h.textContent.replace(' · Registrar','')});
 const eq=q('[data-x=equipment].home-card'),co=q('[data-x=codes].home-card');
 if(eq&&co){const r=mk(),g=q('.home-grid');g.before(r);r.append(eq,co)}
}
// buscar por nombre de sede
function ibByName(v,odh){
 const t=String(v||'').trim().toLowerCase(),S=odh?SEED_ODH:SEED,ni=odh?6:3,out=[];
 for(const k of Object.keys(S)){if(String(S[k][ni]||'').toLowerCase().includes(t)){out.push([k,S[k][ni]]);if(out.length>=8)break}}
 return out}
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-x=ibgo],[data-x=odhgo]');if(!b)return;
 const odh=b.dataset.x==='odhgo',inp=$(odh?'#ibin-odh':'#ibin'),v=(inp&&inp.value||'').trim();
 if(!v||/^\d+$/.test(v))return;
 e.stopImmediatePropagation();e.preventDefault();
 const r=ibByName(v,odh);
 if(!r.length)return alert('No se encontró ninguna sede con ese nombre.');
 if(r.length===1){inp.value=r[0][0];return odh?odhGate(r[0][0]):gate(r[0][0])}
 sheet('<b>Elige la sede</b>'+r.map(x=>'<button data-x="pickib" data-o="'+(odh?1:0)+'" data-ib="'+esc(x[0])+'">'+esc(x[0]+' · '+x[1])+'</button>').join('')+'<button data-x="ovx">Cancelar</button>')
},true);
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-x=pickib],[data-x=amx]');if(!b)return;const d=b.dataset;document.querySelectorAll('.ov').forEach(o=>o.remove());
 if(d.x==='pickib'){const i=$(d.o==='1'?'#ibin-odh':'#ibin');if(i)i.value=d.ib;d.o==='1'?odhGate(d.ib):gate(d.ib)}
 else mGate(d.p,d.ib)
});
// AMRTX dentro del menú de formatos de 7K y ODH
{const _g=gate;gate=function(ib){_g(ib);addAmx(ib,'x2')}}
{const _o=odhGate;odhGate=function(ib){_o(ib);addAmx(ib,'x1')}}
function addAmx(ib,p){
 const bs=[...document.querySelectorAll('button[data-x=ovx]')],c=bs[bs.length-1];if(!c)return;
 const has=((JI[ib]&&JI[ib].works)||[]).some(w=>w.mode===p);
 c.insertAdjacentHTML('beforebegin','<button data-x="amx" data-p="'+p+'" data-ib="'+esc(ib)+'">AMRTX'+(has?' (nuevo o continuar el último)':'')+'</button>')}
{const _h=home;home=function(){_h();homeLayout();if(typeof bkBanner==='function')bkBanner()}}
