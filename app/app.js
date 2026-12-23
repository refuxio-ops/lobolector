(()=>{'use strict';
const $=i=>document.getElementById(i),D=window.desktop||null,L=PDFLib;
const IC={open:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',save:'<path d="M12 4v11m-4-4 4 4 4-4M4 19h16"/>',print:'<path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z"/>',undo:'<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"/>',redo:'<path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3"/>',claude:'<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>',
sel:'<path d="m5 3 14 8-6 2-3 6z"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',text:'<path d="M5 7V4h14v3M12 4v16M9 20h6"/>',hl:'<path d="m9 14-3 3v3h4l2-2M9 14l7-10 5 4-8 9z"/>',ink:'<path d="M3 17c3-8 6-10 7-7s-3 8 0 8 4-6 6-6 1 4 5 3"/>',img:'<path d="M3 18c5-1 7-13 10-13s-5 12-1 12 3-5 5-5 1 4 4 4M3 21h18"/>',stamp:'<path d="M9 13c1-3-1-4-1-6a4 4 0 0 1 8 0c0 2-2 3-1 6h4v4H5v-4zM5 21h14"/>',box:'<rect x="4" y="7" width="16" height="10" fill="currentColor"/>',note:'<path d="M4 4h16v12h-6l-4 4v-4H4zM12 7v3M12 13v.1"/>',
cert:'<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9 12l2 2 4-4"/>',
add:'<path d="M12 5v14M5 12h14"/>',del:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',rot:'<path d="M19 5v5h-5M19 10a8 8 0 1 0 1 5"/>',up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
$('bOpen').innerHTML=ic('open')+'<span class="l">Abrir</span>';$('bSave').innerHTML=ic('save')+'<span class="l">Guardar</span>';$('bPrint').innerHTML=ic('print')+'<span class="l">Imprimir</span>';$('bUndo').innerHTML=ic('undo');$('bRedo').innerHTML=ic('redo');$('bClaude').innerHTML=ic('claude')+'<span class="l">Para Claude</span>';
const TOOLS=[['sel','Seleccionar'],['edit','Cambiar texto'],['text','Escribir'],0,['hl','Resaltar'],['ink','Dibujar'],['img','Firma dibujada'],['stamp','Sello'],...(D?[['cert','Firma con certificado']]:[]),0,['box','Ocultar datos'],['note','Nota para Claude']];
$('tools').innerHTML=TOOLS.map(t=>t?`<button data-t="${t[0]}" disabled>${ic(t[0])}${t[1]}</button>`:'<hr>').join('');
const OPS=[['add','Añadir PDF o imágenes al final'],['rot','Girar'],['del','Eliminar páginas'],['up','Subir'],['down','Bajar'],['ext','Guardar solo las seleccionadas en otro PDF']];
$('ops').innerHTML=OPS.map(o=>`<button class="bt" data-o="${o[0]}" title="${o[1]}">${ic(o[0])}</button>`).join('')+'<small id="selN"></small>';

/* ---------- recursos incrustados ---------- */
const raw={};
async function res(n){if(raw[n])return raw[n];const el=$('z-'+n),b=Uint8Array.from(atob(el.textContent.trim()),c=>c.charCodeAt(0));el.remove();
  return raw[n]=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
const url=async n=>URL.createObjectURL(new Blob([await res(n)],{type:'text/javascript'}));
let P,pack;
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const boot=(async()=>{P=await import(await url('pdfjs'));P.GlobalWorkerOptions.workerSrc=await url('worker');pack=JSON.parse(new TextDecoder().decode(await res('pack')))})();
class CM{async fetch({name}){return{cMapData:b64(pack.cmaps[name]),isCompressed:true}}}
class SF{async fetch({filename}){return b64(pack.fonts[filename])}}
let MU;const mu=()=>MU||(MU=(async()=>{globalThis.$libmupdf_wasm_Module={wasmBinary:await res('wasm'),locateFile:f=>f};const m=await import(await url('mupdf'));return m.default||m})());

/* ---------- estado ---------- */
let srcs=[],S={pages:[],edits:[]},undo=[],redo=[],tool='sel',zoom=1,fit=true,sel=null,picked=new Set(),cur=0,docName='',dir=null,savePath=null,dirty=false,busy=false,uid=1;
const V=new Map();// vistas por página
const O={size:12,font:'Helvetica',b:false,i:false,color:'#000000',hl:'#ffe14d',ink:'#f16601',w:2,box:'#000000',stamp:'PAGADO',date:true};
let pend=null;
let tt;function toast(m,ms=4500){$('toast').textContent=m;$('toast').hidden=false;clearTimeout(tt);if(ms)tt=setTimeout(()=>$('toast').hidden=true,ms)}
function ask(h,p,{input=null,type='text',yes='Aceptar'}={}){return new Promise(r=>{const d=$('dAsk');$('aH').textContent=h;$('aP').textContent=p;$('aI').hidden=input===null;$('aI').type=type;$('aI').value=input||'';$('aY').textContent=yes;d.returnValue='';d.showModal();$('aN').onclick=()=>d.close('');d.onclose=()=>r(d.returnValue==='ok'?(input===null?true:$('aI').value):null)})}
document.querySelectorAll('dialog [data-x]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const copy=()=>({pages:S.pages.map(p=>({...p})),edits:S.edits.map(e=>structuredClone(e))});
function snap(){undo.push(copy());if(undo.length>80)undo.shift();redo=[];mark()}
function mark(){dirty=true;ui()}
function hist(a,b){if(!a.length)return;b.push(copy());S=a.pop();sel=null;dirty=true;layout();ui()}
function ui(){const n=S.pages.length;$('home').hidden=!!n;$('side').hidden=!n;for(const i of['bSave','bPrint','bClaude'])$(i).disabled=!n;document.querySelectorAll('#tools button').forEach(b=>{b.disabled=!n;b.classList.toggle('on',n>0&&b.dataset.t===tool)});
  $('bUndo').disabled=!undo.length;$('bRedo').disabled=!redo.length;$('name').textContent=docName+(dirty?' •':'');$('name').title=docName;document.title=(docName?docName+' — ':'')+'LoboLector';$('selN').textContent=selText();props()}

/* ---------- abrir ---------- */
async function loadPdf(bytes,name){let pw='';for(;;){const task=P.getDocument({data:bytes.slice(),password:pw,isEvalSupported:false,CMapReaderFactory:CM,StandardFontDataFactory:SF,cMapUrl:'x/',cMapPacked:true,standardFontDataUrl:'x/',useWorkerFetch:false,enableXfa:false});
  let need=false;task.onPassword=()=>{need=true;task.destroy()};
  try{const pdf=await task.promise;const s=new TextDecoder('latin1').decode(bytes);return{bytes,pdf,name,pw,enc:/\/Encrypt\b/.test(s),signed:/\/ByteRange\s*\[/.test(s)}}
  catch(e){if(!need)throw e;pw=await ask('PDF con contraseña',`Escribe la contraseña de «${name}».`,{input:'',type:'password',yes:'Abrir'});if(pw===null)return null}}}
async function img2pdf(bytes,type){const bmp=await createImageBitmap(new Blob([bytes],{type}));const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bmp,0,0);
  const d=await L.PDFDocument.create(),im=await d.embedJpg(await(await new Promise(r=>c.toBlob(r,'image/jpeg',.92))).arrayBuffer());let[W,H]=[595.28,841.89];if(im.width>im.height)[W,H]=[H,W];const k=Math.min(W/im.width,H/im.height),w=im.width*k,h=im.height*k;d.addPage([W,H]).drawImage(im,{x:(W-w)/2,y:(H-h)/2,width:w,height:h});return d.save()}
async function openFiles(files,add){if(busy||!files.length)return;await boot;if(!add&&S.pages.length){if(dirty&&!await ask('Hay cambios sin guardar','Si abres otro documento se perderán los cambios de este.',{yes:'Abrir sin guardar'}))return;}
  busy=true;toast('Abriendo…',0);const got=[];
  try{for(const f of files){try{let b=new Uint8Array(f.bytes);if(/\.(png|jpe?g|webp)$/i.test(f.name))b=await img2pdf(b,'image/'+f.name.split('.').pop().toLowerCase().replace('jpg','jpeg'));const s=await loadPdf(b,f.name);if(s)got.push(s)}catch(e){console.error(e);await ask('No se pudo abrir',`«${f.name}» no es un PDF válido o está dañado.`)}}
    if(!got.length)return;
    if(!add){srcs.forEach(s=>s.pdf.destroy());srcs=[];S={pages:[],edits:[]};undo=[];redo=[];dirty=false;picked.clear();cur=0;docName=files[0].name.replace(/\.(png|jpe?g|webp)$/i,'.pdf');dir=files[0].dir||null;savePath=null;sel=null;V.forEach(v=>v.el.remove());V.clear();$('q').value='';hits=[];$('qn').textContent=''}
    else snap();
    for(const s of got){const k=srcs.push(s)-1;for(let i=0;i<s.pdf.numPages;i++)S.pages.push({id:uid++,src:k,idx:i,rot:0})}
    if(got.length>1&&!add)dirty=true;
    await layout();if(!add)$('main').scrollTop=0;$('toast').hidden=true;
    if(got.some(s=>s.signed))toast('Este PDF lleva firma digital. Si guardas cambios, la firma dejará de ser válida: conserva el original.',9000)
  }finally{busy=false;if($('toast').textContent==='Abriendo…')$('toast').hidden=true;ui()}}
const read=async l=>Promise.all([...l].filter(f=>/\.(pdf|png|jpe?g|webp)$/i.test(f.name)).map(async f=>({name:f.name,bytes:await f.arrayBuffer()})));
let addMode=false;
async function pick(add){if(D){const f=await D.open();if(f.length)openFiles(f,add)}else{addMode=add;$('fi').value='';$('fi').click()}}
$('fi').onchange=async e=>openFiles(await read(e.target.files),addMode);
$('bOpen').onclick=$('hOpen').onclick=()=>pick(false);
let dragPage=null;
const hasF=e=>e.dataTransfer?.types.includes('Files');
addEventListener('dragover',e=>{if(dragPage===null&&hasF(e)){e.preventDefault();document.body.classList.add('drag')}});
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')});
addEventListener('drop',async e=>{if(dragPage!==null||!hasF(e))return;e.preventDefault();document.body.classList.remove('drag');const f=await read(e.dataTransfer.files);if(!f.length)return toast('Solo puedo abrir PDF e imágenes (PNG, JPG, WEBP).');openFiles(f,S.pages.length>0&&!!await joinQ())});
const joinQ=()=>ask('Ya hay un documento abierto','¿Añadir lo que has soltado al final de este? Si cancelas, se abrirá aparte.',{yes:'Añadir al final'});

/* ---------- vistas ---------- */
const pageOf=async p=>srcs[p.src].pdf.getPage(p.idx+1);
const vpOf=(pg,rot,scale=1)=>pg.getViewport({scale,rotation:(pg.rotate+rot)%360});
async function layout(){ui();const box=$('pages'),ids=new Set(S.pages.map(p=>p.id));
  for(const[id,v]of V)if(!ids.has(id)){io.unobserve(v.el);v.el.remove();v.th.remove();V.delete(id)}
  for(const p of S.pages){let v=V.get(p.id);if(!v){const pg=await pageOf(p);v={p,pg,el:document.createElement('div'),th:document.createElement('figure')};v.el.className='pg';v.el.dataset.id=p.id;v.th.innerHTML='<span class="ck" title="Añadir o quitar de la selección"></span><div class="cv"></div><figcaption></figcaption>';v.th.draggable=true;v.th.dataset.id=p.id;v.el._v=v.th._v=v;V.set(p.id,v);bindTh(v)}
    if(v.p.rot!==p.rot){v.key=null;v.tk=null}v.p=p;const b=vpOf(v.pg,p.rot);v.W=b.width;v.H=b.height}
  if(cur>=S.pages.length)cur=Math.max(0,S.pages.length-1);for(const i of picked)if(!ids.has(i))picked.delete(i);if(!picked.size&&S.pages[cur])picked.add(S.pages[cur].id);
  S.pages.forEach((p,i)=>{const v=V.get(p.id);if(box.children[i]!==v.el)box.insertBefore(v.el,box.children[i]||null);if($('th').children[i]!==v.th)$('th').insertBefore(v.th,$('th').children[i]||null);v.th.querySelector('figcaption').textContent=i+1;io.observe(v.el);io.observe(v.th)});
  size();thSel()}
function size(){if(!S.pages.length)return;follow=false;if(fit){const m=Math.max(...S.pages.map(p=>V.get(p.id).W));zoom=Math.min(2.2,Math.max(.2,($('main').clientWidth-52)/m))}
  $('zf').textContent=Math.round(zoom*100)+'%';for(const v of V.values()){v.el.style.width=v.W*zoom+'px';v.el.style.height=v.H*zoom+'px';drawEdits(v);if(v.on)render(v)}}
const io=new IntersectionObserver(es=>{for(const e of es){const v=e.target._v;if(e.target===v.th){if(e.isIntersecting)thumb(v)}else{v.on=e.isIntersecting;if(v.on)render(v);else if(v.key){v.key=null;v.task?.cancel();v.el.querySelectorAll('canvas,.textLayer,.annotationLayer,.lines').forEach(x=>x.remove())}}}},{rootMargin:'700px'});
const link={externalLinkEnabled:true,externalLinkTarget:2,externalLinkRel:'noopener',isInPresentationMode:false,getDestinationHash:()=>'#',getAnchorUrl:()=>'#',addLinkAttributes(a,u){a.href=u;a.target='_blank';a.rel='noopener noreferrer';a.title=u},executeNamedAction(){},executeSetOCGState(){},eventBus:{dispatch(){},_on(){},on(){}}};
async function render(v){const key=zoom+'/'+v.p.rot;if(v.key===key)return;v.key=key;v.task?.cancel();const s=srcs[v.p.src],vp=vpOf(v.pg,v.p.rot,zoom),dpr=Math.min(devicePixelRatio||1,Math.sqrt(16e6/(vp.width*vp.height)));
  const c=document.createElement('canvas');c.width=Math.round(vp.width*dpr);c.height=Math.round(vp.height*dpr);
  try{v.task=v.pg.render({canvasContext:c.getContext('2d',{willReadFrequently:true}),viewport:vp,transform:[dpr,0,0,dpr,0,0],annotationMode:P.AnnotationMode.ENABLE_FORMS,annotationStorage:s.pdf.annotationStorage});await v.task.promise}catch(e){if(e.name!=='RenderingCancelledException')console.error(e);return}
  if(v.key!==key)return;v.el.querySelectorAll(':scope>canvas,.textLayer,.annotationLayer,.lines').forEach(x=>x.remove());v.el.prepend(c);v.cv=c;
  const tl=document.createElement('div');tl.className='textLayer';tl.style.setProperty('--scale-factor',zoom);c.after(tl);v.tc=v.tc||await v.pg.getTextContent();const T=new P.TextLayer({textContentSource:v.tc,container:tl,viewport:vp});await T.render();if(v.key!==key)return;v.tl=T;
  const an=(await v.pg.getAnnotations({intent:'display'}));if(v.key!==key)return;if(an.length){const al=document.createElement('div');al.className='annotationLayer';al.style.setProperty('--scale-factor',zoom);tl.after(al);const vp2=vp.clone({dontFlip:true});try{await new P.AnnotationLayer({div:al,page:v.pg,viewport:vp2}).render({annotations:an,div:al,page:v.pg,viewport:vp2,linkService:{...link,goToDestination:d=>dest(s,d)},renderForms:true,annotationStorage:s.pdf.annotationStorage})}catch(e){console.warn(e)}
    if(!v.formB){v.formB=1;v.el.addEventListener('input',e=>{if(e.target.closest('.annotationLayer')){s.form=true;if(!dirty)mark()}})}}
  lines(v);paintHits(v)}
async function dest(s,d){if(typeof d==='string')d=await s.pdf.getDestination(d);if(!d)return;const i=typeof d[0]==='object'?await s.pdf.getPageIndex(d[0]):d[0],k=S.pages.findIndex(p=>srcs[p.src]===s&&p.idx===i);if(k>=0)go(k)}
async function thumb(v){const k='r'+v.p.rot;if(v.tk===k)return;v.tk=k;const b=vpOf(v.pg,v.p.rot),vp=vpOf(v.pg,v.p.rot,200/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await v.pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;if(v.tk===k)v.th.querySelector('.cv').replaceChildren(c)}
// La selección solo sigue al desplazamiento cuando lo hace el usuario, nunca cuando mueve la vista el programa.
let follow=true,anchor=null;
function go(i){follow=false;cur=i;if(picked.size<2){picked.clear();picked.add(S.pages[i].id)}V.get(S.pages[i].id).el.scrollIntoView({block:'start'});thSel()}
const selText=()=>{if(picked.size>1)return picked.size+' seleccionadas';const i=S.pages.findIndex(p=>picked.has(p.id));return`Página ${(i<0?cur:i)+1} de ${S.pages.length}`};
function thSel(){S.pages.forEach((p,i)=>{const t=V.get(p.id).th;t.classList.toggle('sel',picked.has(p.id));t.classList.toggle('cur',i===cur)});if(S.pages.length)$('selN').textContent=selText()}
$('main').addEventListener('wheel',e=>{follow=!e.ctrlKey},{passive:true});$('main').addEventListener('pointerdown',e=>{if(e.target===$('main'))follow=true});
$('main').addEventListener('scroll',()=>{if(!S.pages.length||!follow)return;const y=$('main').getBoundingClientRect().top+$('main').clientHeight*.35;let k=S.pages.findIndex(p=>V.get(p.id).el.getBoundingClientRect().bottom>y);if(k<0)k=S.pages.length-1;if(k!==cur){cur=k;if(picked.size<2){picked.clear();picked.add(S.pages[k].id)}thSel();V.get(S.pages[k].id).th.scrollIntoView({block:'nearest'})}});
function setZoom(z){const m=$('main'),r=m.scrollTop/(m.scrollHeight||1);fit=false;zoom=Math.min(5,Math.max(.2,z));size();m.scrollTop=r*m.scrollHeight}
$('zi').onclick=()=>setZoom(zoom*1.2);$('zo').onclick=()=>setZoom(zoom/1.2);$('zf').onclick=()=>{fit=true;size()};
addEventListener('wheel',e=>{if(e.ctrlKey&&S.pages.length){e.preventDefault();setZoom(zoom*(e.deltaY<0?1.12:1/1.12))}},{passive:false});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>fit&&size(),120)});

/* ---------- páginas ---------- */
function bindTh(v){const t=v.th;t.onclick=e=>{const id=v.p.id,i=S.pages.findIndex(p=>p.id===id),k=S.pages.findIndex(p=>p.id===anchor);
    if(e.shiftKey){const j=k<0?cur:k;picked.clear();for(let n=Math.min(j,i);n<=Math.max(j,i);n++)picked.add(S.pages[n].id);if(k<0)anchor=S.pages[j].id}
    else if(e.ctrlKey||e.metaKey||e.target.className==='ck'){if(!picked.has(id))picked.add(id);else if(picked.size>1)picked.delete(id);anchor=id}
    else{picked.clear();picked.add(id);anchor=id;go(i)}thSel()};
  t.ondragstart=e=>{dragPage=v.p.id;if(!picked.has(v.p.id)){picked.clear();picked.add(v.p.id);thSel()}e.dataTransfer.effectAllowed='move'};t.ondragend=()=>{dragPage=null;document.querySelectorAll('.dz').forEach(x=>x.classList.contains('sel')||x.tagName==='FIGURE'?x.classList.remove('dz'):0)};
  t.ondragover=e=>{if(dragPage!==null){e.preventDefault();t.classList.add('dz')}};t.ondragleave=()=>t.classList.remove('dz');
  t.ondrop=e=>{if(dragPage===null)return;e.preventDefault();t.classList.remove('dz');if(picked.has(v.p.id))return;snap();const mv=S.pages.filter(p=>picked.has(p.id)),rest=S.pages.filter(p=>!picked.has(p.id));rest.splice(rest.findIndex(p=>p.id===v.p.id),0,...mv);S.pages=rest;layout()}}
$('ops').onclick=async e=>{const o=e.target.closest('button')?.dataset.o;if(!o)return;if(o==='add')return pick(true);if(!picked.size)return;
  if(o==='ext')return save({only:new Set(picked),suffix:' (extracto)'});
  if(o==='del'){if(picked.size>=S.pages.length)return toast('No puedes eliminar todas las páginas.');snap();S.pages=S.pages.filter(p=>!picked.has(p.id));S.edits=S.edits.filter(x=>!picked.has(x.page));picked.clear();toast('Página eliminada. Ctrl+Z para recuperarla.')}
  else if(o==='rot'){snap();S.pages.forEach(p=>{if(picked.has(p.id))p.rot=(p.rot+90)%360})}
  else{snap();const a=S.pages;if(o==='up'){for(let i=1;i<a.length;i++)if(picked.has(a[i].id)&&!picked.has(a[i-1].id))[a[i-1],a[i]]=[a[i],a[i-1]]}else for(let i=a.length-2;i>=0;i--)if(picked.has(a[i].id)&&!picked.has(a[i+1].id))[a[i+1],a[i]]=[a[i],a[i+1]]}
  await layout();ui()};

/* ---------- líneas de texto existentes ---------- */
const FF={Helvetica:'Arial,"Liberation Sans",sans-serif',Times:'"Times New Roman","Liberation Serif",serif',Courier:'"Courier New","Liberation Mono",monospace'},ASC={Helvetica:.9465,Times:.9375,Courier:.8665};
function runs(v){const vp=vpOf(v.pg,v.p.rot),out=[];let c=null,turned=0;for(const it of v.tc.items){if(!it.str)continue;const m=P.Util.transform(vp.transform,it.transform),sz=Math.hypot(m[2],m[3]);if(Math.abs(m[1])>.02*sz||m[0]<0){if(it.str.trim())turned++;continue}if(!it.str.trim()&&!c)continue;const x=m[4],y=m[5],w=it.width;
    const gap=c?x-(c.x+c.w):0;if(c&&Math.abs(c.y-y)<sz*.15&&Math.abs(c.size-sz)<sz*.1&&gap>-sz*.4&&gap<sz*.7&&it.str.trim()){if(gap>sz*.18&&!/\s$/.test(c.text))c.text+=' ';c.text+=it.str;c.w=x+w-c.x}
    else if(it.str.trim()){c={x,y,w,size:sz,text:it.str,fn:it.fontName};out.push(c)}else if(c&&gap<sz*.7&&Math.abs(c.y-y)<sz*.15&&!/\s$/.test(c.text))c.text+=' '}
  out.forEach(r=>r.text=r.text.trimEnd());out.turned=turned;return out}
function lines(v){v.el.querySelector('.lines')?.remove();if(tool!=='edit'||!v.tc)return;const d=document.createElement('div');d.className='lines';const used=S.edits.filter(e=>e.page===v.p.id&&e.rep&&e.rot===v.p.rot);for(const r of runs(v)){if(used.some(e=>Math.abs(e.rep.x-r.x)<.5&&Math.abs(e.rep.y-r.y)<.5))continue;const l=document.createElement('div');l.className='ln';l.title='Cambiar este texto';l.style.cssText=`left:${r.x*zoom-2}px;top:${(r.y-r.size*.88)*zoom}px;width:${r.w*zoom+4}px;height:${r.size*1.12*zoom}px`;l.onpointerdown=e=>{e.preventDefault();e.stopPropagation();blurText();replaceRun(v,r)};d.append(l)}v.el.append(d)}
function colors(v,r){const c=v.cv,k=c.width/v.W,x=Math.max(0,Math.floor((r.x-1)*k)),y=Math.max(0,Math.floor((r.y-r.size*.8)*k)),w=Math.max(1,Math.min(c.width-x,Math.ceil((r.w+2)*k))),h=Math.max(1,Math.min(c.height-y,Math.ceil(r.size*k))),d=c.getContext('2d').getImageData(x,y,w,h).data,m=new Map();
  for(let i=0;i<d.length;i+=4){const q=(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3,a=m.get(q)||[0,0,0,0];a[0]++;a[1]+=d[i];a[2]+=d[i+1];a[3]+=d[i+2];m.set(q,a)}
  const cs=[...m.values()].map(a=>[a[0],a[1]/a[0],a[2]/a[0],a[3]/a[0]]).sort((a,b)=>b[0]-a[0]),bg=cs[0],tot=w*h,dist=a=>Math.hypot(a[1]-bg[1],a[2]-bg[2],a[3]-bg[3]);let mx=Math.max(...cs.filter(a=>a[0]>tot*.002).map(dist),1),fg=cs.filter(a=>dist(a)>mx*.85).sort((a,b)=>b[0]-a[0])[0]||[0,0,0,0];
  const hx=a=>'#'+[1,2,3].map(i=>Math.round(a[i]).toString(16).padStart(2,'0')).join('');return{bg:hx(bg),fg:hx(fg)}}
function replaceRun(v,r){const col=colors(v,r);let f={};try{f=v.pg.commonObjs.get(r.fn)||{}}catch{}const n=(f.name||'')+' '+(v.tc.styles[r.fn]?.fontFamily||''),fam=/cour|mono|consol/i.test(n)?'Courier':/times|roman|garamond|georgia|cambria|minion|(^|[^-])serif/i.test(n)&&!/sans/i.test(n)?'Times':'Helvetica';
  snap();const e={id:uid++,page:v.p.id,rot:v.p.rot,type:'text',x:r.x,y:r.y-ASC[fam]*r.size,size:+r.size.toFixed(2),font:fam,b:!!f.bold||!!f.black||/bold|black|heavy|semib/i.test(n),i:!!f.italic||/ital|obliq/i.test(n),color:col.fg,text:r.text,rep:{x:r.x,y:r.y,w:r.w,size:r.size,bg:col.bg,text:r.text}};S.edits.push(e);sel=e.id;drawEdits(v,e.id);lines(v);ui()}

/* ---------- capa de edición ---------- */
const by=i=>S.edits.find(e=>e.id===i);
function frame(v,e){const d=(v.p.rot-e.rot+360)%360,o=d%180;const W=(o?v.H:v.W)*zoom,H=(o?v.W:v.H)*zoom;return{d,css:`width:${W}px;height:${H}px;transform:${d===90?`translate(${H}px,0) rotate(90deg)`:d===180?`translate(${W}px,${H}px) rotate(180deg)`:d===270?`translate(0,${W}px) rotate(270deg)`:'none'}`}}
function drawEdits(v,focus){v.el.querySelectorAll('.fr').forEach(x=>x.remove());let n=0,foc=null;const z=zoom;for(const e of S.edits){if(e.type==='note')n++;if(e.page!==v.p.id)continue;const f=document.createElement('div');f.className='fr';f.style.cssText=frame(v,e).css;
    if(e.rep){const c=document.createElement('div');c.className='cov';const r=e.rep;c.style.cssText=`left:${(r.x-1)*z}px;top:${(r.y-r.size*.86)*z}px;width:${(r.w+2)*z}px;height:${r.size*1.1*z}px;background:${r.bg}`;f.append(c)}
    const d=document.createElement('div');d.className='ed '+e.type+(e.id===sel?' s':'');d.dataset.e=e.id;d.style.left=e.x*z+'px';d.style.top=e.y*z+'px';if(e.w!=null){d.style.width=e.w*z+'px';d.style.height=e.h*z+'px'}
    if(e.type==='text'){const t=document.createElement('div');t.className='tx';t.textContent=e.text;t.style.cssText=`font:${e.i?'italic ':''}${e.b?'700 ':''}${e.size*z}px/1.2 ${FF[e.font]};color:${e.color}`;d.append(t);if(e.id===focus){d.classList.add('w');t.contentEditable='plaintext-only';t.oninput=()=>{e.text=t.innerText.replace(/\n$/,'');dirty=true};t.onblur=()=>{e.text=t.innerText.replace(/\n$/,'').replace(/\u00a0/g,' ');if(!e.text&&!e.rep)S.edits=S.edits.filter(q=>q!==e);d.classList.remove('w');t.contentEditable='false';edFocus=null;setTimeout(()=>{if(!edFocus)drawEdits(v)})};edFocus=t;foc=()=>{t.focus({preventScroll:true});const s=getSelection();s.selectAllChildren(t);if(!e.rep)s.collapseToEnd()}}}
    if(e.type==='box')d.style.background=e.color;if(e.type==='hl'){d.style.background=e.color;f.style.mixBlendMode='multiply'}
    if(e.type==='img')d.innerHTML=`<img alt="" src="${e.data}">`;
    if(e.type==='ink')d.innerHTML=`<svg viewBox="0 0 ${e.w} ${e.h}" preserveAspectRatio="none" style="overflow:visible"><path fill="none" stroke="${e.color}" stroke-width="${e.lw}" stroke-linecap="round" stroke-linejoin="round" d="${path(e.pts)}"/></svg>`;
    if(e.type==='note')d.innerHTML=`<i>${n}</i>`,d.title=e.text;
    if(['box','hl','img','note'].includes(e.type))d.insertAdjacentHTML('beforeend','<span class="h"></span>');
    f.append(d);v.el.append(f)}foc?.()}
const path=p=>'M'+p.map(a=>a[0].toFixed(2)+' '+a[1].toFixed(2)).join('L')+(p.length===1?`l.01 0`:'');
let edFocus=null;function blurText(){edFocus?.blur()}
const redraw=()=>{const e=by(sel);S.pages.forEach(p=>{const v=V.get(p.id);drawEdits(v);if(tool==='edit')lines(v)});return e};
const loc=(v,e)=>{const r=v.el.getBoundingClientRect();return[(e.clientX-r.left)/zoom,(e.clientY-r.top)/zoom]};
function setTool(t){blurText();if(t==='img'){pend=null;sigOpen();return}if(t==='stamp')mkStamp();if(t==='cert')certReady();tool=t;sel=null;document.body.className=document.body.className.replace(/t-\w+/,'t-'+(t==='stamp'?'img':t));S.pages.forEach(p=>{const v=V.get(p.id);drawEdits(v);if(v.on)lines(v)});ui();
  if(t==='edit'){const v=V.get(S.pages[cur].id);if(v.tc&&!runs(v).length)toast('Esta página no tiene texto editable: parece un escaneo. Usa «Ocultar datos» en blanco y escribe encima, o pásaselo a Claude.',8000)}}
$('tools').onclick=e=>{const b=e.target.closest('button');if(b)setTool(b.dataset.t)};
const cl=(n,a,b)=>Math.min(b,Math.max(a,n));
$('pages').addEventListener('pointerdown',e=>{if(e.button||e.target.isContentEditable||e.target.closest('.w'))return;const el=e.target.closest('.pg');if(!el)return;const v=el._v,[x,y]=loc(v,e),base=()=>({id:uid++,page:v.p.id,rot:v.p.rot});
  if(edFocus&&tool!=='edit'){blurText();if(tool==='text'){setTool('sel');return}}
  if(tool==='sel'){const d=e.target.closest('.ed');if(!d){if(sel){sel=null;redraw();ui()}return}e.preventDefault();const o=by(+d.dataset.e);if(sel!==o.id){sel=o.id;redraw();ui()}
    const rs=e.target.className==='h',st={...o},a=((v.p.rot-o.rot+360)%360)*Math.PI/180;let moved=false;drag(ev=>{const[x2,y2]=loc(v,ev);let dx=x2-x,dy=y2-y;if(!moved&&Math.hypot(dx,dy)*zoom<3)return;if(!moved){snap();moved=true}const q=by(o.id);[dx,dy]=[dx*Math.cos(a)+dy*Math.sin(a),-dx*Math.sin(a)+dy*Math.cos(a)];if(rs){q.w=Math.max(6,st.w+dx);q.h=q.type==='img'?q.w*st.h/st.w:Math.max(4,st.h+dy)}else{q.x=st.x+dx;q.y=st.y+dy}drawEdits(v)});return}
  if(tool==='text'){e.preventDefault();snap();const n={...base(),type:'text',x,y:y-O.size*.6,size:O.size,font:O.font,b:O.b,i:O.i,color:O.color,text:''};S.edits.push(n);sel=n.id;drawEdits(v,n.id);ui();return}
  if((tool==='img'||tool==='stamp')&&pend){e.preventDefault();snap();const w=pend.w,h=w*pend.r;S.edits.push({...base(),type:'img',x:cl(x-w/2,0,Math.max(0,v.W-w)),y:cl(y-h/2,0,Math.max(0,v.H-h)),w,h,data:pend.data});const id=S.edits.at(-1).id;setTool('sel');sel=id;redraw();ui();return}
  if(tool==='ink'){e.preventDefault();const pts=[[x,y]],s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';s.setAttribute('viewBox',`0 0 ${v.W} ${v.H}`);s.innerHTML=`<path fill="none" stroke="${O.ink}" stroke-width="${O.w}" stroke-linecap="round" stroke-linejoin="round"/>`;v.el.append(s);drag(ev=>{for(const q of ev.getCoalescedEvents?.()||[ev])pts.push(loc(v,q));s.firstChild.setAttribute('d',path(pts))},()=>{s.remove();const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),X=Math.min(...xs),Y=Math.min(...ys);snap();S.edits.push({...base(),type:'ink',x:X,y:Y,w:Math.max(.1,Math.max(...xs)-X),h:Math.max(.1,Math.max(...ys)-Y),pts:pts.map(p=>[p[0]-X,p[1]-Y]),color:O.ink,lw:O.w});drawEdits(v)});return}
  if(['box','hl','note','cert'].includes(tool)){e.preventDefault();const t=tool,r=document.createElement('div');r.className='rb';v.el.append(r);let b=[x,y,0,0];drag(ev=>{const[x2,y2]=loc(v,ev),X=cl(x2,0,v.W),Y=cl(y2,0,v.H);b=[Math.min(x,X),Math.min(y,Y),Math.abs(X-x),Math.abs(Y-y)];r.style.cssText=`left:${b[0]*zoom}px;top:${b[1]*zoom}px;width:${b[2]*zoom}px;height:${b[3]*zoom}px`},async()=>{r.remove();if(b[2]<3||b[3]<3){if(t!=='note')return;b=[x-10,y-10,20,20]}if(t==='cert'){if(b[2]<60||b[3]<20)return toast('Marca un recuadro algo más grande para que la firma se lea.');return certSign({page:S.pages.findIndex(p=>p.id===v.p.id)+1,rect:certRect(v,b)})}let text;if(t==='note'){text=await ask('Nota para Claude','¿Qué tiene que hacer Claude en esta zona?',{input:'',yes:'Añadir'});if(!text)return}snap();S.edits.push({...base(),type:t,x:b[0],y:b[1],w:b[2],h:b[3],...(t==='note'?{text}:{color:t==='hl'?O.hl:O.box})});drawEdits(v);ui()})}
});
function drag(mv,end){const m=e=>mv(e),u=()=>{removeEventListener('pointermove',m);removeEventListener('pointerup',u);removeEventListener('pointercancel',u);end?.()};addEventListener('pointermove',m);addEventListener('pointerup',u);addEventListener('pointercancel',u)}
$('pages').addEventListener('dblclick',async e=>{const d=e.target.closest('.ed');if(!d||tool!=='sel')return;const o=by(+d.dataset.e),v=d.closest('.pg')._v;if(o.type==='text'){snap();const q=by(o.id);drawEdits(v,q.id)}if(o.type==='note'){const t=await ask('Nota para Claude','¿Qué tiene que hacer Claude en esta zona?',{input:o.text});if(t){snap();by(o.id).text=t;redraw()}}});

/* ---------- barra de opciones ---------- */
const HELP={edit:'Haz clic en cualquier texto recuadrado para cambiarlo.',text:'Haz clic donde quieras escribir.',hl:'Arrastra sobre lo que quieras resaltar.',ink:'Dibuja con el ratón.',img:'Haz clic donde quieras colocarla.',stamp:'Haz clic donde quieras poner el sello.',cert:'Arrastra donde quieras que se vea la firma. Firma siempre al final, cuando no vayas a cambiar nada más.',box:'Arrastra sobre los datos. Al guardar se eliminan de verdad, no solo se tapan.',note:'Marca una zona y escribe qué quieres que haga Claude.'};
function props(){const o=sel&&by(sel),t=o?o.type:tool,g=(k,d)=>o?o[k]:O[d||k],p=$('props');if(!S.pages.length){p.hidden=true;return}p.hidden=false;if(p.contains(document.activeElement)&&p.dataset.k===t+sel)return;p.dataset.k=t+sel;let h='';
  if(t==='text'||(t==='edit'&&!o&&0))h=`<select data-k="font" aria-label="Tipo de letra"><option value="Helvetica">Arial</option><option value="Times">Times</option><option value="Courier">Courier</option></select><input type="number" data-k="size" min="4" max="200" step="0.5" value="${Math.round(g('size')*10)/10}" aria-label="Tamaño"><button class="bt ${g('b')?'on':''}" data-b="b" title="Negrita"><b>N</b></button><button class="bt ${g('i')?'on':''}" data-b="i" title="Cursiva"><i>C</i></button><input type="color" data-k="color" value="${g('color')}" aria-label="Color">`;
  if(t==='hl')h=`<input type="color" data-k="${o?'color':'hl'}" value="${g('color','hl')}" aria-label="Color">`;
  if(t==='ink')h=`<input type="color" data-k="${o?'color':'ink'}" value="${g('color','ink')}" aria-label="Color"><input type="number" data-k="${o?'lw':'w'}" min="0.5" max="30" step="0.5" value="${g('lw','w')}" aria-label="Grosor">`;
  if(t==='box')h=`<select data-k="${o?'color':'box'}" aria-label="Color"><option value="#000000">Negro</option><option value="#ffffff">Blanco</option></select>`;
  if(t==='stamp')h=`<input type="text" id="stT" value="${esc(O.stamp)}" list="stL" maxlength="24" aria-label="Texto del sello"><datalist id="stL"><option>PAGADO<option>RECIBIDO<option>REVISADO<option>PENDIENTE<option>CONTABILIZADO<option>COPIA</datalist><label><input type="checkbox" id="stD" ${O.date?'checked':''}> Con fecha</label>`;
  if(t==='cert')h=`<button class="bt o" id="cInv">Firmar sin marca visible</button>`;
  if(o)h+=`<button class="bt" id="pDel">${ic('del')}Quitar</button>`+(o.type==='text'?'<span>Doble clic para editar el texto.</span>':'');else h+=`<span>${HELP[t]||'Selecciona y copia texto, rellena formularios o mueve lo que hayas añadido.'}</span>`;
  p.innerHTML=h;const f=p.querySelector('select');if(f)f.value=g(f.dataset.k==='font'?'font':'color',f.dataset.k);
  p.querySelectorAll('[data-k]').forEach(i=>i.onchange=()=>set(i.dataset.k,i.type==='number'?cl(+i.value||1,.5,200):i.value));p.querySelectorAll('[data-b]').forEach(b=>{b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{b.classList.toggle('on');set(b.dataset.b,b.classList.contains('on'))}});
  if($('cInv'))$('cInv').onclick=()=>certSign(null);if($('pDel'))$('pDel').onclick=delSel;if($('stT')){$('stT').oninput=e=>{O.stamp=e.target.value;mkStamp()};$('stD').onchange=e=>{O.date=e.target.checked;mkStamp()}}}
function set(k,val){const o=sel&&by(sel);if(o){blurText();snap();const q=by(sel);if(k==='font'||k==='size'){const f=k==='font'?val:q.font,s=k==='size'?val:q.size;q.y+=ASC[q.font]*q.size-ASC[f]*s}q[k]=val;redraw();if(q.type==='text')O[k]=val}else O[k]=val}
function delSel(){if(!sel)return;snap();S.edits=S.edits.filter(e=>e.id!==sel);sel=null;redraw();ui()}
function mkStamp(){const c=document.createElement('canvas'),x=c.getContext('2d'),t=(O.stamp||' ').toUpperCase(),F='600 120px Chakra,Arial,sans-serif';x.font=F;const w=Math.max(x.measureText(t).width+110,O.date?480:0),h=O.date?270:200;c.width=w;c.height=h;x.strokeStyle=x.fillStyle='#d65600';x.lineWidth=12;x.beginPath();x.roundRect(10,10,w-20,h-20,22);x.stroke();x.textAlign='center';x.textBaseline='middle';x.font=F;x.fillText(t,w/2,105);if(O.date){x.font='400 62px Chakra,Arial,sans-serif';x.fillText(new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'}),w/2,202)}pend={data:c.toDataURL(),w:w*.21,r:h/w}}

/* ---------- firma ---------- */
const pad=$('pad'),px=pad.getContext('2d');let inked=false;const getS=()=>{try{return JSON.parse(localStorage.getItem('firmas')||'[]')}catch{return[]}},putS=a=>{try{localStorage.setItem('firmas',JSON.stringify(a.slice(0,6)))}catch{}};
function sigOpen(){px.clearRect(0,0,pad.width,pad.height);inked=false;const a=getS();$('sigs').innerHTML=a.map((s,i)=>`<div><button class="g" data-i="${i}" title="Usar"><img alt="Firma guardada" src="${s}"></button><button class="x" data-d="${i}" title="Borrar">×</button></div>`).join('');$('dSig').showModal()}
$('sigs').onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=getS();if(b.dataset.d){a.splice(+b.dataset.d,1);putS(a);sigOpen2()}else useImg(a[+b.dataset.i])};const sigOpen2=()=>{$('dSig').close();sigOpen()};
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);const k=()=>pad.width/pad.clientWidth,q=e=>[e.offsetX*k(),e.offsetY*k()];let l=q(e);inked=true;px.lineWidth=7;px.lineCap=px.lineJoin='round';px.strokeStyle='#14213d';pad.onpointermove=ev=>{for(const c of ev.getCoalescedEvents?.()||[ev]){const n=q(c);px.beginPath();px.moveTo(...l);px.lineTo(...n);px.stroke();l=n}};pad.onpointerup=pad.onpointercancel=()=>pad.onpointermove=null};
function trim(c){const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let a=c.width,b=c.height,r=0,s=0;for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++)if(d[(j*c.width+i)*4+3]>12){a=Math.min(a,i);r=Math.max(r,i);b=Math.min(b,j);s=Math.max(s,j)}if(r<a)return null;const o=document.createElement('canvas');o.width=r-a+9;o.height=s-b+9;o.getContext('2d').drawImage(c,4-a,4-b);return o.toDataURL()}
$('sClr').onclick=()=>{px.clearRect(0,0,pad.width,pad.height);inked=false};$('sOk').onclick=()=>{const t=inked&&trim(pad);if(!t)return toast('Dibuja la firma o sube una imagen.');putS([t,...getS()]);useImg(t)};
$('sUp').onclick=()=>{$('fimg').value='';$('fimg').click()};$('fimg').onchange=async e=>{const f=e.target.files[0];if(!f)return;let b;try{b=await createImageBitmap(f)}catch{return toast('No se pudo leer la imagen.')}const c=document.createElement('canvas'),k=Math.min(1,1400/Math.max(b.width,b.height));c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.drawImage(b,0,0,c.width,c.height);$('dSig').close();
  if(await ask('¿Quitar el fondo blanco?','Recomendado si es la foto o el escaneo de una firma. No lo hagas con logos o fotografías.',{yes:'Quitar fondo'})){const d=x.getImageData(0,0,c.width,c.height),a=d.data;for(let i=0;i<a.length;i+=4){const l=Math.min(a[i],a[i+1],a[i+2]);a[i+3]=Math.min(a[i+3],cl((215-l)*4,0,255))}x.putImageData(d,0,0)}const t=trim(c);if(!t)return toast('La imagen ha quedado vacía. Prueba sin quitar el fondo.');putS([t,...getS()]);useImg(t)};
async function useImg(data){const i=new Image;i.src=data;await i.decode();if($('dSig').open)$('dSig').close();const r=i.height/i.width;pend={data,w:Math.min(150,90/r),r};tool='img';sel=null;document.body.className=document.body.className.replace(/t-\w+/,'t-img');redraw();ui()}

/* ---------- generar PDF ---------- */
const hexc=h=>L.rgb(...[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255));
async function drawAll(d,work){
  const fonts=new Map(),imgs=new Map();
  const font=async(d,e)=>{const n={Helvetica:['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique'],Times:['Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic'],Courier:['Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique']}[e.font][(e.b?1:0)+(e.i?2:0)];if(!fonts.has(d))fonts.set(d,{});const f=fonts.get(d);return f[n]=f[n]||await d.embedFont(n)};
  const image=async(d,data)=>{if(!imgs.has(d))imgs.set(d,new Map);const m=imgs.get(d);if(!m.has(data))m.set(data,await d.embedPng(b64(data.split(',')[1])));return m.get(data)};
  for(const[{p,pg},es]of work){if(!es.length)continue;const t=d.getPage(p.idx);for(const e of es){const f=vpOf(pg,e.rot),pt=(x,y)=>{const a=f.convertToPdfPoint(x,y);return{x:a[0],y:a[1]}},rotate=L.degrees((pg.rotate+e.rot)%360);
      if(e.type==='text'&&e.text){const ls=e.text.replace(/\t/g,'    ').split('\n'),fo=await font(d,e);let ok=true;try{ls.forEach(l=>fo.encodeText(l))}catch{ok=false}
        if(ok)ls.forEach((l,i)=>l&&t.drawText(l,{...pt(e.x,e.y+(i*1.2+ASC[e.font])*e.size),size:e.size,font:fo,color:hexc(e.color),rotate}));
        else{const c=document.createElement('canvas'),x=c.getContext('2d'),k=6,F=`${e.i?'italic ':''}${e.b?'700 ':''}${e.size*k}px ${FF[e.font]}`;x.font=F;const w=Math.max(...ls.map(l=>x.measureText(l).width))/k+2,h=e.size*1.2*ls.length+e.size*.2;c.width=w*k;c.height=h*k;x.font=F;x.fillStyle=e.color;ls.forEach((l,i)=>x.fillText(l,0,(i*1.2+ASC[e.font])*e.size*k));t.drawImage(await image(d,c.toDataURL()),{...pt(e.x,e.y+h),width:w,height:h,rotate})}}
      if(e.type==='box'||e.type==='hl')t.drawRectangle({...pt(e.x,e.y+e.h),width:e.w,height:e.h,color:hexc(e.color),rotate,...(e.type==='hl'?{blendMode:L.BlendMode.Multiply}:{})});
      if(e.type==='img')t.drawImage(await image(d,e.data),{...pt(e.x,e.y+e.h),width:e.w,height:e.h,rotate});
      if(e.type==='ink'){const q=e.pts.map(a=>pt(a[0]+e.x,a[1]+e.y));if(q.length===1)q.push({x:q[0].x+.01,y:q[0].y});const c=hexc(e.color);t.pushOperators(L.pushGraphicsState(),L.setStrokingRgbColor(c.red,c.green,c.blue),L.setLineWidth(e.lw),L.setLineCap(1),L.setLineJoin(1),L.moveTo(q[0].x,q[0].y),...q.slice(1).map(a=>L.lineTo(a.x,a.y)),L.stroke(),L.popGraphicsState())}}}}
const SAVE='garbage=3,compress,encrypt=none';
async function build({notes=false,only=null}={}){blurText();
  const m0=S.pages.filter(p=>!only||only.has(p.id)),docs=new Map(),noteN=new Map(S.edits.filter(e=>e.type==='note').map((e,i)=>[e.id,i+1]));let muUsed=false;
  for(const k of new Set(m0.map(p=>p.src))){const s=srcs[k];let bytes=s.bytes;if(s.form&&s.pdf.annotationStorage.size)bytes=await s.pdf.saveDocument();
    const ps=[];for(const p of m0)if(p.src===k){const pg=await pageOf(p);
      // Rondas: cada «ocultar» borra todo lo que hay debajo, incluido lo añadido antes; lo añadido después se conserva encima.
      const rounds=[{draw:[],cut:[]}];for(const e of S.edits.filter(e=>e.page===p.id&&e.type!=='note')){if(e.type==='box')rounds.at(-1).cut.push(e);else{if(rounds.at(-1).cut.length)rounds.push({draw:[],cut:[]});rounds.at(-1).draw.push(e)}}
      if(rounds.at(-1).cut.length)rounds.push({draw:[],cut:[]});for(let i=rounds.length-1;i>0;i--)rounds[i].draw.unshift(...rounds[i-1].cut);
      ps.push({p,pg,rounds,rep:S.edits.filter(e=>e.page===p.id&&e.rep),notes:notes?S.edits.filter(e=>e.page===p.id&&e.type==='note'):[]})}
    const inMu=async f=>{const M=await mu();muUsed=true;const d=M.Document.openDocument(bytes,'application/pdf');if(d.needsPassword())d.authenticatePassword(s.pw);for(const q of ps)f(d.loadPage(q.p.idx),q,d);bytes=d.saveToBuffer(SAVE).asUint8Array().slice();d.destroy()};
    const conv=(q,e,x,y,w,h)=>{const f=vpOf(q.pg,e.rot),b=vpOf(q.pg,0),a=[f.convertToPdfPoint(x,y),f.convertToPdfPoint(x+w,y+h)].map(t=>b.convertToViewportPoint(...t));return[Math.min(a[0][0],a[1][0]),Math.min(a[0][1],a[1][1]),Math.max(a[0][0],a[1][0]),Math.max(a[0][1],a[1][1])]};
    const red=(mp,l,im,la)=>{if(!l.length)return;for(const r of l){const a=mp.createAnnotation('Redact');a.setRect(r);a.update()}mp.applyRedactions(false,im,la,0)};
    const hitR=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
    if(s.enc||ps.some(q=>q.rep.length))await inMu((mp,q)=>red(mp,q.rep.map(e=>{const r=e.rep;return conv(q,e,r.x+.4,r.y-r.size*.42,Math.max(.6,r.w-.8),r.size*.24)}),0,0));
    let doc=null;const n=Math.max(...ps.map(q=>q.rounds.length));
    for(let i=0;i<n;i++){
      if(ps.some(q=>q.rounds[i]?.draw.length)){doc=await L.PDFDocument.load(bytes,{updateMetadata:false});await drawAll(doc,ps.map(q=>[q,q.rounds[i]?.draw||[]]))}
      if(ps.some(q=>q.rounds[i]?.cut.length)){if(doc){bytes=await doc.save({updateFieldAppearances:false});doc=null}
        await inMu((mp,q,d)=>{const rs=(q.rounds[i]?.cut||[]).map(e=>conv(q,e,e.x,e.y,e.w,e.h));if(!rs.length)return;const under=w=>rs.some(r=>hitR(r,w.getBounds()));for(const w of mp.getWidgets())if(under(w)){for(let o=w.getObject(),i=0;i<8&&o&&!o.isNull();i++,o=o.get('Parent'))for(const k of['V','DV','RV','AP','I'])o.delete(k);mp.deleteAnnotation(w)}for(const w of mp.getAnnotations())if(under(w))mp.deleteAnnotation(w);const af=d.getTrailer().get('Root').get('AcroForm');if(af&&af.isDictionary())af.delete('XFA');red(mp,rs,2,1)})}}
    if(ps.some(q=>q.notes.length)){if(doc){bytes=await doc.save({updateFieldAppearances:false});doc=null}
      await inMu((mp,q)=>{for(const e of q.notes){const a=mp.createAnnotation('Square');a.setRect(conv(q,e,e.x,e.y,e.w,e.h));a.setColor([.945,.4,.004]);a.setBorderWidth(1.5);a.setAuthor('Nota para Claude '+noteN.get(e.id));a.setContents(e.text);a.update()}})}
    doc=doc||await L.PDFDocument.load(bytes,{updateMetadata:false});for(const{p,pg}of ps)if(p.rot)doc.getPage(p.idx).setRotation(L.degrees((pg.rotate+p.rot)%360));docs.set(k,doc)}
  const k0=m0[0].src,base=docs.get(k0),n0=base.getPageCount(),pos=new Map();for(const p of m0)if(p.src===k0)pos.set(p.id,p.idx);
  for(const[k,d]of docs){if(k===k0)continue;const ps=m0.filter(p=>p.src===k),cp=await base.copyPages(d,ps.map(p=>p.idx));cp.forEach((c,i)=>{pos.set(ps[i].id,base.getPageCount());base.addPage(c)})}
  let out=await base.save({updateFieldAppearances:false});const ord=m0.map(p=>pos.get(p.id)),same=ord.length===base.getPageCount()&&ord.every((a,i)=>a===i);
  if(!same||muUsed){const M=await mu(),d=M.Document.openDocument(out,'application/pdf');if(!same)d.rearrangePages(ord);out=d.saveToBuffer('garbage=3,compress').asUint8Array().slice()}
  return out}
const stem=()=>docName.replace(/\.pdf$/i,'')||'documento';
async function write(getBytes,name,{as=false,type='application/pdf',remember=false}={}){
  let target=null;if(D){target=!as&&remember&&savePath?savePath:await D.askSave(name,dir);if(!target)return null}
  else if(window.showSaveFilePicker&&!window.__noPicker){try{target=!as&&remember&&savePath?savePath:await showSaveFilePicker({suggestedName:name,types:[{description:type==='application/pdf'?'PDF':'Texto',accept:{[type]:[type==='application/pdf'?'.pdf':'.md']}}]})}catch(e){if(e.name==='AbortError')return null;target=null}}
  toast('Guardando…',0);const b=await getBytes();if(D)await D.save(target,b);else if(target){const w=await target.createWritable();await w.write(b);await w.close()}else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
  if(remember)savePath=target;return D?target.split(/[\\/]/).pop():target?.name||name}
async function guard(f){if(busy)return;busy=true;try{return await f()}catch(e){console.error(e);$('toast').hidden=true;await ask('No se pudo completar',(e.code==='EBUSY'||/EBUSY|EPERM/.test(e.message)?'El archivo está abierto en otro programa. Ciérralo o guarda con otro nombre.':'Ha fallado la operación. Tu archivo original no se ha tocado. Detalle: '+e.message))}finally{busy=false}}
const save=({as=false,only=null,suffix=' (editado)'}={})=>guard(async()=>{blurText();const sg=srcs.some((s,i)=>s.signed&&S.pages.some(p=>p.src===i));if(sg&&dirty&&!savePath&&!await ask('Este PDF está firmado digitalmente','Al guardar los cambios, la firma dejará de ser válida en la copia. El original no cambia si usas otro nombre.',{yes:'Guardar copia'}))return;
  const n=await write(()=>!only&&pristine()?srcs[S.pages[0].src].bytes:build({only}),stem()+suffix+'.pdf',{as,remember:!only});if(!n)return;if(!only){dirty=false;ui()}const k=S.edits.filter(e=>e.type==='note').length;toast('Guardado: '+n+(k&&!only?`. Las notas para Claude no van en esta copia (usa «Para Claude»).`:''))});
$('bSave').onclick=e=>save({as:e.shiftKey});

/* ---------- firma con certificado (Autofirma, solo escritorio) ---------- */
// Un PDF sin tocar se entrega byte a byte: así no se rompen las firmas que ya tuviera.
const pristine=()=>{const s=srcs[S.pages[0]?.src];return!!s&&!s.enc&&!s.form&&!S.edits.some(e=>e.type!=='note')&&S.pages.length===s.pdf.numPages&&S.pages.every((p,i)=>srcs[p.src]===s&&p.idx===i&&!p.rot)};
const certRect=(v,b)=>{const z=vpOf(v.pg,v.p.rot);if(z.rotation===0){const a=z.convertToPdfPoint(b[0],b[1]+b[3]),c=z.convertToPdfPoint(b[0]+b[2],b[1]);return[...a,...c]}return[b[0],v.H-b[1]-b[3],b[0]+b[2],v.H-b[1]]};
async function certReady(){if(await D.certReady())return true;setTool('sel');if(await ask('Falta Autofirma','Para firmar con tu certificado hace falta Autofirma, la aplicación gratuita del Gobierno. Instálala y vuelve a pulsar el botón.',{yes:'Ir a la descarga oficial'}))D.certWeb();return false}
const certSign=vis=>guard(async()=>{blurText();if(!await certReady())return;const same=pristine();if(!same&&srcs.some((s,i)=>s.signed&&S.pages.some(p=>p.src===i))&&!await ask('Este PDF ya estaba firmado','Lo has modificado, así que las firmas anteriores dejarán de ser válidas y solo valdrá la tuya.',{yes:'Firmar igualmente'}))return;
  const f=await D.askSave(stem()+' (firmado).pdf',dir);if(!f)return;toast('Elige tu certificado en la ventana de Autofirma. Puede tardar unos segundos en salir.',0);
  const r=await D.certSign(f,same?srcs[S.pages[0].src].bytes:await build(),vis);if(r.cancelled)return toast('Firma cancelada. No se ha guardado nada.');if(!r.ok){$('toast').hidden=true;await ask('No se ha podido firmar',r.error);return}
  if(!S.edits.some(e=>e.type==='note'))dirty=false;setTool('sel');toast('Firmado y guardado: '+f.split(/[\\/]/).pop()+'. Se abre en otra ventana.',8000)});

/* ---------- imprimir ---------- */
const print=()=>guard(async()=>{toast('Preparando impresión…',0);const pdf=await P.getDocument({data:await build(),isEvalSupported:false,CMapReaderFactory:CM,StandardFontDataFactory:SF,cMapUrl:'x/',standardFontDataUrl:'x/',useWorkerFetch:false}).promise,us=[];$('print').replaceChildren();let land=0;
  for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i),b=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(200/72,4200/Math.max(b.width,b.height))}),c=document.createElement('canvas');if(b.width>b.height)land++;c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp,intent:'print'}).promise;const u=URL.createObjectURL(await new Promise(r=>c.toBlob(r,'image/jpeg',.93)));us.push(u);const im=new Image;im.src=u;await im.decode();$('print').append(im)}
  const st=document.createElement('style');st.textContent=`@page{margin:0;size:${land>pdf.numPages/2?'landscape':'portrait'}}`;document.head.append(st);$('toast').hidden=true;const done=()=>{st.remove();$('print').replaceChildren();us.forEach(u=>URL.revokeObjectURL(u));pdf.destroy()};addEventListener('afterprint',done,{once:true});window.print()});
$('bPrint').onclick=print;

/* ---------- buscar ---------- */
let hits=[],hi=-1,qt;const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
async function search(){const q=norm($('q').value.trim());hits=[];hi=-1;if(q.length>1){for(let i=0;i<S.pages.length;i++){const v=V.get(S.pages[i].id);v.tc=v.tc||await v.pg.getTextContent();let all='';const map=[];v.tc.items.forEach((t,j)=>{if(t.str===undefined)return;const n=norm(t.str);for(let k=0;k<n.length;k++)map.push(j);all+=n;if(t.hasEOL){all+=' ';map.push(j)}});if(norm($('q').value.trim())!==q)return;let at=-1;while((at=all.indexOf(q,at+1))>=0)hits.push({id:v.p.id,a:map[at],b:map[at+q.length-1]})}}
  V.forEach(paintHits);$('qn').textContent=q.length>1?(hits.length?'':'0'):'';if(hits.length)jump(1)}
function spans(v){if(!v.tl)return[];if(v.sp&&v.spT===v.tl)return v.sp;const o=[];let k=0;v.tc.items.forEach((t,j)=>{if(t.str!==undefined)o[j]=v.tl.textDivs[k++]});v.spT=v.tl;return v.sp=o}
function paintHits(v){v.el.querySelectorAll('.hit').forEach(x=>x.classList.remove('hit','now'));if(!hits.length||!v.on)return;const sp=spans(v);hits.forEach((h,i)=>{if(h.id===v.p.id)for(let k=h.a;k<=h.b;k++)sp[k]?.classList.add('hit',...(i===hi?['now']:[]))})}
function jump(d){if(!hits.length)return;hi=(hi+d+hits.length)%hits.length;$('qn').textContent=`${hi+1}/${hits.length}`;const h=hits[hi],v=V.get(h.id);if(!v)return;follow=false;cur=S.pages.findIndex(p=>p.id===h.id);if(picked.size<2){picked.clear();picked.add(h.id)}thSel();const it=v.tc.items[h.a],y=vpOf(v.pg,v.p.rot).convertToViewportPoint(it.transform[4],it.transform[5])[1];$('main').scrollTop=v.el.offsetTop+y*zoom-$('main').clientHeight/3;V.forEach(paintHits)}
$('q').oninput=()=>{clearTimeout(qt);qt=setTimeout(search,250)};$('q').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jump(e.shiftKey?-1:1)}};$('qx').onclick=()=>jump(1);$('qp').onclick=()=>jump(-1);

/* ---------- para Claude ---------- */
async function pageText(v){v.tc=v.tc||await v.pg.getTextContent();const r=runs(v).map(r=>({...r})).sort((a,b)=>Math.abs(a.y-b.y)<a.size*.4?a.x-b.x:a.y-b.y);let o='',y=null,ex=0;for(const t of r){if(y!==null&&Math.abs(t.y-y)<t.size*.4)o+=(t.x-ex>t.size*1.5?' | ':' ')+t.text;else o+=(o?'\n':'')+(y!==null&&t.y-y>t.size*2.2?'\n':'')+t.text;y=t.y;ex=t.x+t.w}return o}
async function prompt4(){const o=[`Documento: ${stem()}.pdf (${S.pages.length} ${S.pages.length===1?'página':'páginas'})`],scan=[];for(let i=0;i<S.pages.length;i++){const v=V.get(S.pages[i].id);v.tc=v.tc||await v.pg.getTextContent();if(!v.tc.items.some(t=>t.str?.trim()))scan.push(i+1)}
  if(scan.length)o.push(`Páginas escaneadas, sin texto (necesitan OCR o verse como imagen): ${scan.join(', ')}`);const ns=S.edits.filter(e=>e.type==='note');
  if(ns.length){o.push('','Cambios que te pido. Cada uno está marcado en el PDF como anotación «Nota para Claude» con el mismo número:');ns.forEach((e,i)=>{const k=S.pages.findIndex(p=>p.id===e.page),v=V.get(e.page);const f=vpOf(v.pg,e.rot),c=vpOf(v.pg,v.p.rot),q=[[e.x,e.y],[e.x+e.w,e.y+e.h]].map(a=>c.convertToViewportPoint(...f.convertToPdfPoint(...a))),x0=Math.min(q[0][0],q[1][0]),x1=Math.max(q[0][0],q[1][0]),y0=Math.min(q[0][1],q[1][1]),y1=Math.max(q[0][1],q[1][1]);
    const tx=runs(v).filter(r=>r.x<x1&&r.x+r.w>x0&&r.y-r.size*.3<y1&&r.y-r.size*.3>y0).map(r=>r.text).join(' ').slice(0,300);o.push(`${i+1}. Página ${k+1}, zona x ${Math.round(x0)}-${Math.round(x1)}, y ${Math.round(y0)}-${Math.round(y1)} pt desde arriba a la izquierda${tx?`. Pone: «${tx}»`:''}`,`   Qué hacer: ${e.text}`)});o.push('','Devuélveme el PDF modificado, sin las anotaciones, conservando el resto igual.')}
  else o.push('','Qué necesito: ');return o.join('\n')}
$('bClaude').onclick=()=>guard(async()=>{blurText();const n=S.edits.filter(e=>e.type==='note').length;$('clP').textContent=n?`${n} ${n===1?'nota lista':'notas listas'}. Pega estas instrucciones en el chat y adjunta el PDF.`:'Escribe qué necesitas. Para señalar zonas concretas, cierra esto y usa «Nota para Claude» en la barra izquierda.';$('clT').value=await prompt4();$('dCl').showModal()});
async function cp(t){try{await navigator.clipboard.writeText(t)}catch{$('clT').select();document.execCommand('copy')}}
$('clC').onclick=async()=>{await cp($('clT').value);$('dCl').close();toast('Instrucciones copiadas. Pégalas en el chat con Claude.')};
$('clS').onclick=()=>guard(async()=>{await cp($('clT').value);const n=await write(()=>build({notes:true}),stem()+' (para Claude).pdf');if(n){$('dCl').close();toast('Guardado: '+n+'. Las instrucciones ya están copiadas: adjunta el PDF en el chat y pégalas.',8000)}else $('toast').hidden=true});
$('clM').onclick=()=>guard(async()=>{const n=await write(async()=>{let o=$('clT').value+'\n';for(let i=0;i<S.pages.length;i++)o+=`\n\n## Página ${i+1}\n\n`+(await pageText(V.get(S.pages[i].id))||'[Sin texto: página escaneada]');return new TextEncoder().encode(o)},stem()+' (texto).md',{type:'text/markdown'});if(n){$('dCl').close();toast('Guardado: '+n)}});

/* ---------- teclado y arranque ---------- */
$('bUndo').onclick=()=>{blurText();hist(undo,redo)};$('bRedo').onclick=()=>hist(redo,undo);
addEventListener('keydown',e=>{const k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey,ty=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable;if(document.querySelector('dialog[open]'))return;
  if(c&&k==='o'){e.preventDefault();pick(false)}else if(c&&k==='s'){e.preventDefault();if(S.pages.length)save({as:e.shiftKey})}else if(c&&k==='p'){e.preventDefault();if(S.pages.length)print()}else if(c&&k==='f'){e.preventDefault();$('q').focus();$('q').select()}
  else if(c&&(k==='+'||k==='=')){e.preventDefault();setZoom(zoom*1.2)}else if(c&&k==='-'){e.preventDefault();setZoom(zoom/1.2)}else if(c&&k==='0'){e.preventDefault();fit=true;size()}
  else if(e.key==='Escape'){if(edFocus)blurText();else if(S.pages.length)setTool('sel')}
  else if(!ty){if(c&&k==='z'){e.preventDefault();e.shiftKey?hist(redo,undo):hist(undo,redo)}else if(c&&k==='y'){e.preventDefault();hist(redo,undo)}else if((k==='delete'||k==='backspace')&&sel){e.preventDefault();delSel()}
    else if(sel&&k.startsWith('arrow')){e.preventDefault();snap();const o=by(sel),d=e.shiftKey?10:1;o.x+=k==='arrowleft'?-d:k==='arrowright'?d:0;o.y+=k==='arrowup'?-d:k==='arrowdown'?d:0;redraw()}
    else if(S.pages.length&&(k==='pagedown'||k==='pageup')){e.preventDefault();const n=cl(cur+(k==='pagedown'?1:-1),0,S.pages.length-1);go(n)}}});
addEventListener('beforeunload',e=>{if(dirty&&S.pages.length){e.preventDefault();e.returnValue=''}});
D?.onFiles(f=>openFiles(f,false));boot.then(()=>D?.ready(),e=>{console.error(e);toast('No se pudo iniciar. Usa una versión actual de Chrome o Edge.',0)});
if('launchQueue'in window)launchQueue.setConsumer(async p=>{if(p.files?.length)openFiles(await read(await Promise.all(p.files.map(h=>h.getFile()))),false)});
if(D?.win){$('hDef').hidden=false;$('hDef').onclick=()=>D.defaultApp()}
ui();
})();
