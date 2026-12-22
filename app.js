/*v*/(function(){var v='ac26252407',d=document.documentElement;if(d.getAttribute('data-ver')===v)return;try{if(Date.now()-(+sessionStorage.getItem('recarga')||0)<60000)return;sessionStorage.setItem('recarga',Date.now())}catch(e){return}fetch(location.pathname,{cache:'reload'}).catch(function(){}).then(function(){location.reload()})})();
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const BASE={title:'Tablón de obra',todo:'Por hacer',doing:'En curso',done:'Hecho',wip:2};
const WHY=['Falta información','Falta material','Proveedor o industrial','Cliente o dirección','Trabajo previo sin acabar','Falta de personal','Permisos','Mal planificada','Meteorología','Otro'];
let ST=['todo','doing','done'].map(k=>[k,BASE[k]]),texts=BASE;
const COL=[['#2c5878','Azul'],['#b0502a','Naranja'],['#5a6b2b','Verde'],['#69417a','Morado'],['#a3446a','Rosa'],['#2a6a68','Turquesa'],['#7a5a24','Marrón'],['#4f5654','Gris']];
// Sin compañeros guardados se usan los dos iniciales, con los nombres de la primera versión.
let names={a:'Compañero 1',b:'Compañero 2'},saved=[],pready=false,zones=[],edit=null,tasks=[],db=null,ready=false,filter='all',tab='todo',editing=null,me='a',timer,folders=[],fready=false,cur='',fediting=null,flt='',wo=0,VW='tablon';
const HOME='Todas las tareas';
try{me=localStorage.getItem('tablon-yo')||'a';cur=localStorage.getItem('tablon-carpeta')||''}catch{}
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const people=()=>saved.length?[...saved].sort((x,y)=>(x.createdAt||0)-(y.createdAt||0)||(x.id<y.id?-1:1)):['a','b'].map((id,i)=>({id,name:names[id],color:i,createdAt:i+1}));
const per=id=>people().find(p=>p.id===id),raw=t=>Array.isArray(t.whos)&&t.whos.includes(t.who)?t.whos:[t.who],whos=t=>[...new Set(raw(t))].filter(per),has=(t,k)=>k==='n'?!whos(t).length:whos(t).includes(k),
// «whos» son todas las personas; «who» es la primera, o 'n' si no hay nadie.
asg=l=>({who:l[0]||'n',whos:l}),label=k=>k==='n'?'Sin asignar':per(k)?.name||'';
const color=p=>(COL[p?.color]||COL[0])[0],yo=()=>per(me)?me:people()[0].id;
const same=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();
// Zonas: las guardadas más las que ya usan las tareas.
const zlist=()=>[...new Set([...zones.map(z=>z.name),...tasks.map(t=>t.zone)].filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
const stOf=t=>ST.some(s=>s[0]===t.status)?t.status:'todo';
const fo=id=>folders.find(f=>f.id===id);
// Ruta desde la raíz; una carpeta huérfana o en bucle cuelga de la raíz.
function path(id){const p=[];let f=fo(id);while(f&&!p.includes(f)){p.unshift(f);f=fo(f.parent)}return f?[fo(id)]:p}
const up=f=>{const p=path(f.id);return p.length>1?p[p.length-2].id:''};
const kids=id=>folders.filter(f=>up(f)===id).sort((a,b)=>String(a.name).localeCompare(String(b.name),'es',{numeric:true,sensitivity:'base'}));
const fid=t=>fo(t.folder)?t.folder:'';
const inside=(id,root)=>!root||path(id).some(f=>f.id===root);
const tree=(id='',n=0,skip)=>kids(id).filter(f=>f.id!==skip).flatMap(f=>[[f.id,'\u00a0\u00a0\u00a0'.repeat(n)+f.name],...tree(f.id,n+1,skip)]);
const opts=(first,skip)=>[['',first],...tree('',0,skip)].map(([v,x])=>`<option value="${esc(v)}">${esc(x)}</option>`).join('');
function go(id){cur=id;try{localStorage.setItem('tablon-carpeta',id)}catch{}render()}
const fref=id=>db.doc('folders/'+id),nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
async function file(id,to){const t=tasks.find(x=>x.id===id);if(!t||fid(t)===to)return;const old=fid(t);
  if(await patch(id,{folder:to}))toast('Guardada en «'+(fo(to)?.name||HOME)+'»',()=>patch(id,{folder:old}))}
const okd=d=>/^\d{4}-\d\d-\d\d$/.test(d||''),today=()=>iso(new Date()),isDone=t=>stOf(t)==='done';
const add=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return iso(x)};
const wk=d=>{const x=new Date(d+'T12:00');return add(d,-((x.getDay()+6)%7))};
const fmt=(d,o)=>new Date(d+'T12:00').toLocaleDateString('es-ES',o);
const late=t=>okd(t.due)&&!isDone(t)&&t.due<today(),wip=()=>Math.max(1,parseInt(texts.wip)||2);
const span=w=>{const e=add(w,6);return fmt(w,{day:'numeric',...(w.slice(0,7)===e.slice(0,7)?{}:{month:'short'})})+' al '+fmt(e,{day:'numeric',month:'short'})};
// Cada fecha prevista es un compromiso: ok true (a tiempo), false (fallado) o null (aún en plazo).
const commits=l=>l.flatMap(t=>[...(Array.isArray(t.slips)?t.slips:[]).filter(x=>okd(x?.due)).map(x=>({due:x.due,ok:false,why:x.why})),
  ...(okd(t.due)?[{due:t.due,ok:isDone(t)?(t.doneAt?iso(new Date(t.doneAt))<=t.due:true):late(t)?false:null,why:isDone(t)?t.lateWhy:''}]:[])]);
const week=(l,w)=>{const c=commits(l).filter(x=>wk(x.due)===w);return{ok:c.filter(x=>x.ok).length,n:c.length}};
// Se pide causa si la fecha ya pasó o si una tarea de esta semana sale de ella.
const slips=(t,nd)=>okd(t.due)&&!isDone(t)&&nd!==t.due&&(t.due<today()||wk(t.due)===wk(today())&&(!nd||wk(nd)>wk(t.due)));
const slipOf=(t,why)=>why==='-'?{}:{slips:[...(Array.isArray(t.slips)?t.slips:[]),{due:t.due,why,at:Date.now()}]};
const back=t=>({status:stOf(t),doneAt:t.doneAt||0,due:t.due||'',...asg(raw(t).filter(k=>k&&k!=='n')),slips:t.slips||[],lateWhy:t.lateWhy||''});
function ask(t,date,title,text){return new Promise(res=>{let out=null;
  $('wh').textContent=title;$('wt').textContent=text;$('w-dl').hidden=!date;$('w-d').required=date;$('w-d').min=date?today():'';$('w-d').value='';
  $('w-w').innerHTML='<option value="">Elige una causa</option>'+WHY.map(x=>`<option>${x}</option>`).join('')+'<option value="-">Era un error de fecha, no contar</option>';
  $('wf').onsubmit=e=>{e.preventDefault();out={why:$('w-w').value,due:$('w-d').value};$('wd').close()};
  $('wd').onclose=()=>res(out);$('wd').showModal()})}
async function replan(t,nd){
  let due=nd,d={};
  if(nd===undefined||slips(t,nd)){const r=await ask(t,nd===undefined,'Replanificar',`«${t.title}» estaba prevista para el ${fmt(t.due,{weekday:'long',day:'numeric',month:'long'})}.`);if(!r)return;due=nd===undefined?r.due:nd;d=slipOf(t,r.why)}
  if(await patch(t.id,{due,...d}))toast('Prevista para el '+fmt(due,{weekday:'long',day:'numeric'}),()=>patch(t.id,back(t)));
}
const names2=t=>whos(t).map(label).join(' y ').replace(/ y (?=.* y )/g,', ')||'Sin asignar',avs=t=>`<span class="avs">${(whos(t).length?whos(t):['n']).map(av).join('')}</span>`;
const av=w=>w==='n'?'<i class="av n" title="Sin asignar"></i>':`<i class="av" style="background:${color(per(w))}" title="${esc(label(w))}">${esc([...label(w).trim()][0]?.toUpperCase())}</i>`;
function due(t){
  if(!okd(t.due))return'';
  const now=new Date(),tm=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  const txt=t.due===iso(now)?'hoy':t.due===iso(tm)?'mañana':new Date(t.due+'T12:00').toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  return stOf(t)!=='done'&&t.due<iso(now)?`<b>Atrasada, era ${esc(txt)}</b>`:'Para '+esc(txt);
}
function card(t){
  const s=stOf(t),id=esc(t.id),b=(a,x,c='')=>`<button id="${a}-${id}" data-act="${a}" data-id="${id}" class="${c}">${x}</button>`;
  const fin=s==='done'&&t.doneAt?'Hecha el '+esc(new Date(t.doneAt).toLocaleDateString('es-ES',{day:'numeric',month:'short'})):due(t);
  const bits=[t.urgent&&s!=='done'?'<b>Urgente</b>':'',esc(t.zone),fin].filter(Boolean).join(' · ');
  const stop=t.block&&s!=='done',where=fid(t)!==cur?path(fid(t)).slice(cur?path(cur).length:0).map(f=>f.name).join(' › '):'';
  const act=s==='done'?b('todo','Reabrir','ghost'):(late(t)?b('plan','Replanificar','ghost'):'')+(stop?b('free','Quitar freno'):!whos(t).length?b('take','Me la quedo','main'):s==='todo'?b('doing','Empezar'):b('done','Terminar','main'));
  return `<article draggable="true" data-id="${id}">${b('open',esc(t.title),'open')}<div class="meta">${[esc(where),bits].filter(Boolean).join(' · ')}${t.notes?`<div>${esc(t.notes)}</div>`:''}</div>${stop?`<div class="stop">Frenada: ${esc(t.block)}${t.blockNote?'. '+esc(t.blockNote):''}</div>`:''}<div class="act"><span>${avs(t)}${esc(names2(t))}</span>${act}</div></article>`;
}
function render(){
  const f=document.activeElement?.id;
  const P=people(),ids=[...P.map(p=>p.id),'n'];if(filter!=='all'&&!ids.includes(filter))filter='all';
  $('h1').textContent=texts.title;
  $('me').innerHTML=P.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');$('me').value=yo();
  renderConf(P);renderWeek();renderWhy();
  if(cur&&fready&&!fo(cur))cur='';
  const here=fo(cur)?tasks.filter(t=>inside(fid(t),cur)):tasks,open=here.filter(t=>stOf(t)!=='done');
  const trail=path(cur),last=trail.length-1;
  $('crumbs').innerHTML=(cur&&trail.length?`<button id="go-" data-go="">${HOME}</button>`:`<strong>${HOME}</strong>`)+trail.map((f,i)=>`<span aria-hidden="true">›</span>`+(i===last?`<strong>${esc(f.name)}</strong>`:`<button id="go-${esc(f.id)}" data-go="${esc(f.id)}">${esc(f.name)}</button>`)).join('');
  $('fedit').hidden=!trail.length;$('fnew').textContent=trail.length?'Nueva subcarpeta':'Nueva carpeta';
  $('folders').innerHTML=kids(fo(cur)?cur:'').map(f=>{const n=tasks.filter(t=>stOf(t)!=='done'&&inside(fid(t),f.id)).length;return `<button id="fo-${esc(f.id)}" data-go="${esc(f.id)}">${esc(f.name)}<small aria-label="${n===1?'1 pendiente':n+' pendientes'}">${n}</small></button>`}).join('');
  $('filters').innerHTML=[['all','Todas',open.length],...ids.map(k=>[k,label(k),open.filter(t=>has(t,k)).length])].map(([k,x,n])=>`<button id="fl-${esc(k)}" data-f="${esc(k)}" aria-pressed="${filter===k}">${esc(x)} ${n}</button>`).join('');
  const cw=wk(today()),pw=week(here,cw),nb=open.filter(t=>t.block).length,nl=open.filter(late).length;
  const kp=(k,n,x,hot,ex='')=>`<button id="k-${k}" data-k="${k}" class="${hot?'hot':''}" aria-pressed="${flt===k}"><b>${n}</b><span>${x}</span>${ex}</button>`;
  $('kpi').innerHTML=kp('week',pw.n?`${pw.ok} de ${pw.n}`:'0',pw.n?'cumplidas del plan de esta semana':'tareas planificadas esta semana',false,`<span class="bar"><i style="width:${pw.n?pw.ok/pw.n*100:0}%"></i></span>`)+kp('block',nb,nb===1?'frenada':'frenadas',nb)+kp('late',nl,nl===1?'atrasada':'atrasadas',nl);
  const q=$('q').value.trim().toLowerCase();
  const seen=here.filter(t=>(!flt||(flt==='block'?t.block&&!isDone(t):flt==='late'?late(t):okd(t.due)&&wk(t.due)===cw))&&(filter==='all'||has(t,filter))&&(!q||[t.title,t.zone,t.notes].join(' ').toLowerCase().includes(q)));
  const by=s=>seen.filter(t=>stOf(t)===s).sort((x,y)=>s==='done'?(y.doneAt||0)-(x.doneAt||0):(y.urgent?1:0)-(x.urgent?1:0)||(x.due||'9').localeCompare(y.due||'9')||(x.createdAt||0)-(y.createdAt||0));
  $('tabs').innerHTML=ST.map(([s,x])=>`<button id="tb-${s}" data-t="${s}" aria-pressed="${tab===s}">${esc(x)} ${by(s).length}</button>`).join('');
  const load=()=>P.filter(p=>tasks.filter(t=>stOf(t)==='doing'&&has(t,p.id)).length>wip());
  $('board').innerHTML=ST.map(([s,x])=>{const l=by(s),go=s==='todo'?l.filter(t=>!t.block):l,st=s==='todo'?l.filter(t=>t.block):[],ov=s==='doing'?load():[];
    const none=q||filter!=='all'||flt?'Nada con este filtro.':s==='todo'?(cur?'No hay tareas pendientes en esta carpeta.':'No queda nada por hacer.'):s==='doing'?'Nadie tiene nada empezado.':'Aquí aparecerán las tareas terminadas.';
    return `<section data-s="${s}" class="${tab===s?'on':''}" aria-label="${esc(x)}"><h2><span>${esc(x)} ${l.length}</span>${s==='doing'?`<small class="${ov.length?'full':''}">${ov.length?esc(ov.map(p=>p.name).join(' y '))+(ov.length>1?' pasan':' pasa')+' de '+wip():'máximo '+wip()+' por persona'}</small>`:''}</h2>${go.map(card).join('')}${st.length?`<p class="sub">Frenadas, aún no se pueden empezar</p>${st.map(card).join('')}`:''}${!l.length&&ready?`<p class="empty">${none}</p>`:''}</section>`}).join('');
  $('demo').hidden=!tasks.some(t=>t.demo);
  if(f&&document.activeElement?.id!==f)$(f)?.focus({preventScroll:true});
}
function toast(m,undo,lb='Deshacer'){
  clearTimeout(timer);$('toast').textContent=m;$('toast').hidden=false;
  if(undo){const b=document.createElement('button');b.textContent=lb;b.onclick=()=>{$('toast').hidden=true;undo()};$('toast').append(b)}
  timer=setTimeout(()=>$('toast').hidden=true,undo?9000:5000);
}
async function save(fn){
  if(!db||!ready){toast('El tablón no está conectado. No se ha guardado.');return false}
  try{await fn();return true}catch(e){console.error(e);toast('No se ha podido guardar. Comprueba la conexión y que tienes permiso para editar.');return false}
}
const ref=id=>db.doc('tasks/'+id),patch=(id,d)=>save(()=>ref(id).update(d));
async function move(id,s,force){
  const t=tasks.find(x=>x.id===id);if(!t||stOf(t)===s)return;
  const d={status:s,doneAt:s==='done'?Date.now():0,lateWhy:''};
  if(s==='doing'){
    if(t.block&&!force)return toast('Está frenada: '+t.block+'.',()=>free(id),'Quitar freno');
    const l=whos(t).length?whos(t):[yo()];Object.assign(d,asg(l));
    const full=l.filter(w=>tasks.filter(x=>stOf(x)==='doing'&&has(x,w)).length>=wip());
    if(!force&&full.length)return toast(`${full.map(label).join(' y ')} ya ${full.length>1?'tienen':'tiene'} ${wip()} en curso. Mejor terminar una antes.`,()=>move(id,s,true),'Empezar igualmente');
  }
  if(s==='done'&&late(t)){const r=await ask(t,false,'Terminada con retraso',`«${t.title}» estaba prevista para el ${fmt(t.due,{weekday:'long',day:'numeric',month:'long'})}.`);if(!r)return;if(r.why==='-')d.due=today();else d.lateWhy=r.why}
  if(s==='done'){d.block='';d.blockNote=''}
  const o={...back(t),block:t.block||'',blockNote:t.blockNote||''};
  if(await patch(id,d))toast('Pasada a «'+ST.find(x=>x[0]===s)[1]+'»',()=>patch(id,o));
}
async function free(id){const t=tasks.find(x=>x.id===id);if(!t)return;const o={block:t.block||'',blockNote:t.blockNote||''};
  if(await patch(id,{block:'',blockNote:''}))toast('Freno quitado. Ya se puede hacer.',()=>patch(id,o))}
function openForm(t,day=''){
  editing=t?.id||null;$('dt').textContent=t?'Editar tarea':'Nueva tarea';$('del').hidden=!t;
  $('f-w').innerHTML=people().map(p=>`<label style="--c:${color(p)}"><input type="checkbox" id="fw-${esc(p.id)}" value="${esc(p.id)}"${t&&has(t,p.id)?' checked':''}><span>${esc(p.name)}</span></label>`).join('');
  $('f-s').innerHTML=ST.map(([s,x])=>`<option value="${s}">${esc(x)}</option>`).join('');
  $('f-f').innerHTML=opts('Sin carpeta');$('f-f').value=t?fid(t):fo(cur)?cur:'';
  $('f-t').value=t?.title||'';$('f-z').innerHTML='<option value="">Sin zona</option>'+zlist().map(z=>`<option value="=${esc(z)}">${esc(z)}</option>`).join('')+'<option value="+">Zona nueva…</option>';$('f-z').value=t?.zone?'='+t.zone:'';$('f-zn').value='';$('f-zn').hidden=true;$('f-zn').required=false;$('f-s').value=t?stOf(t):'todo';
  $('f-d').value=t?.due||day;$('f-b').innerHTML='<option value="">Nada, está lista</option>'+[...new Set([...WHY.filter(x=>x!=='Mal planificada'),...(t?.block?[t.block]:[])])].map(x=>`<option>${esc(x)}</option>`).join('');$('f-b').value=t?.block||'';$('f-bn').value=t?.blockNote||'';$('f-bn').hidden=!t?.block;$('f-u').checked=!!t?.urgent;$('f-n').value=t?.notes||'';$('dlg').showModal();
}
$('new').onclick=()=>openForm();
function openFolder(f,parent=fo(cur)?cur:''){
  fediting=f?.id||null;$('c-n').setCustomValidity('');$('fh').textContent=f?'Editar carpeta':'Nueva carpeta';$('c-del').hidden=$('c-h').hidden=!f;
  $('c-p').innerHTML=opts('Ninguna (carpeta principal)',f?.id);$('c-p').value=f?up(f):parent;$('c-n').value=f?.name||'';$('fd').showModal();
}
$('c-n').oninput=$('c-p').onchange=()=>$('c-n').setCustomValidity('');
$('fnew').onclick=()=>openFolder();$('fedit').onclick=()=>{const f=fo(cur);if(f)openFolder(f)};
$('crumbs').onclick=$('folders').onclick=e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)};
$('ff').onsubmit=async e=>{e.preventDefault();const name=$('c-n').value.trim(),parent=$('c-p').value,id=fediting,btn=e.submitter;if(!name)return;
  if(folders.some(f=>f.id!==id&&up(f)===parent&&String(f.name).toLowerCase()===name.toLowerCase())){$('c-n').setCustomValidity('Ya hay una carpeta con ese nombre aquí.');$('c-n').reportValidity();return}
  if(btn)btn.disabled=true;
  const ok=await save(()=>id?fref(id).update({name,parent}):fref(nid()).set({name,parent,createdAt:Date.now()}));
  if(btn)btn.disabled=false;if(ok){$('fd').close();toast(id?'Carpeta guardada':'Carpeta creada')}};
$('c-del').onclick=async()=>{const f=fo(fediting);if(!f)return $('fd').close();
  const to=up(f),ts=tasks.filter(t=>t.folder===f.id).map(t=>t.id),fs=kids(f.id).map(x=>x.id),{id,...d}=f;
  if(await save(async()=>{for(const t of ts)await ref(t).update({folder:to});for(const x of fs)await fref(x).update({parent:to});await fref(id).delete()})){
    $('fd').close();if(cur===id)go(to);
    toast('Carpeta eliminada',()=>save(async()=>{await fref(id).set(d);for(const x of fs)await fref(x).update({parent:id});for(const t of ts)await ref(t).update({folder:id})}))}};
$('folders').ondragover=e=>{const b=e.target.closest('button');if(b){e.preventDefault();document.querySelectorAll('.over').forEach(x=>x!==b&&x.classList.remove('over'));b.classList.add('over')}};
$('folders').ondrop=e=>{const b=e.target.closest('button');if(b){e.preventDefault();b.classList.remove('over');file(e.dataTransfer.getData('text/plain'),b.dataset.go)}};
$('f-b').onchange=()=>{$('f-bn').hidden=!$('f-b').value};
$('f-z').onchange=()=>{const n=$('f-z').value==='+';$('f-zn').hidden=!n;$('f-zn').required=n;if(n)$('f-zn').focus()};
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('me').onchange=()=>{me=$('me').value;try{localStorage.setItem('tablon-yo',me)}catch{}render()};
$('q').oninput=render;
$('filters').onclick=e=>{const b=e.target.closest('[data-f]');if(b){filter=b.dataset.f;render()}};
$('kpi').onclick=e=>{const b=e.target.closest('[data-k]');if(b){flt=flt===b.dataset.k?'':b.dataset.k;render()}};
$('tabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;render()}};
$('board').onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const{act,id}=b.dataset,t=tasks.find(x=>x.id===id);if(!t)return;
  if(act==='open')openForm(t);else if(act==='plan')replan(t);else if(act==='free')free(id);else if(act==='take')patch(id,asg([yo()])).then(ok=>ok&&toast('Asignada a '+label(yo()),()=>patch(id,asg([]))));else move(id,act)};
$('board').ondragstart=e=>{const a=e.target.closest?.('article');if(a)e.dataTransfer.setData('text/plain',a.dataset.id)};
$('board').ondragover=e=>{const s=e.target.closest('section');if(s){e.preventDefault();document.querySelectorAll('.over').forEach(x=>x!==s&&x.classList.remove('over'));s.classList.add('over')}};
$('board').ondragend=()=>document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));
$('board').ondrop=e=>{const s=e.target.closest('section');if(s){e.preventDefault();s.classList.remove('over');move(e.dataTransfer.getData('text/plain'),s.dataset.s)}};
$('f').onsubmit=async e=>{e.preventDefault();
  const title=$('f-t').value.trim();if(!title)return;
  const zv=$('f-z').value,typed=$('f-zn').value.trim(),zone=zv==='+'?zlist().find(z=>same(z,typed))||typed:zv.slice(1);
  const old=tasks.find(t=>t.id===editing),status=$('f-s').value;
  const d={title,folder:$('f-f').value,zone,...asg([...document.querySelectorAll('#f-w input:checked')].map(x=>x.value)),status,due:$('f-d').value,urgent:$('f-u').checked,notes:$('f-n').value.trim(),doneAt:status==='done'?(old?.doneAt||Date.now()):0,block:status==='done'?'':$('f-b').value,blockNote:status!=='done'&&$('f-b').value?$('f-bn').value.trim():''};
  if(old){const fin=status==='done'&&late(old)&&d.due===old.due;
    if(fin||slips(old,d.due)){const a=await ask(old,false,fin?'Terminada con retraso':'Cambio de plan',`«${old.title}» estaba prevista para el ${fmt(old.due,{weekday:'long',day:'numeric',month:'long'})}.`);if(!a)return;
      if(!fin)Object.assign(d,slipOf(old,a.why));else if(a.why==='-')d.due=today();else d.lateWhy=a.why}
    if(status!=='done')d.lateWhy=''}
  const id=editing,btn=e.submitter;if(btn)btn.disabled=true;
  const ok=id?await patch(id,d):await save(()=>ref(nid()).set({...d,createdAt:Date.now()}));
  if(btn)btn.disabled=false;
  if(ok&&zv==='+'&&typed&&!zones.some(z=>same(z.name,typed)))await save(()=>db.doc('zones/'+nid()).set({name:zone,createdAt:Date.now()}));
  if(ok){$('dlg').close();toast(id?'Cambios guardados':'Tarea añadida')}
};
$('del').onclick=async()=>{const t=tasks.find(x=>x.id===editing);if(!t)return $('dlg').close();
  const{id,...d}=t;if(await save(()=>ref(id).delete())){$('dlg').close();toast('Tarea eliminada',()=>save(()=>ref(id).set(d)))}};
$('clear').onclick=async()=>{const l=tasks.filter(t=>t.demo);
  if(await save(async()=>{for(const t of l)await ref(t.id).delete()}))toast('Ejemplos borrados',()=>save(async()=>{for(const{id,...d}of l)await ref(id).set(d)}))};
function renderConf(P){
  const n=(c,one,many)=>c===1?'1 '+one:c+' '+many,open=tasks.filter(t=>stOf(t)!=='done');
  const li=(k,id,name,sub,pre='',post='',pad=0)=>`<li style="margin-left:${pad}px">${pre}<span>${esc(name)}<small>${sub}</small></span>${post}<button id="${k}-${esc(id)}" data-e="${esc(id)}" aria-label="Editar ${esc(name)}">Editar</button></li>`;
  const pend=c=>n(c,'pendiente','pendientes');
  $('l-p').innerHTML=P.map(p=>li('ep',p.id,p.name,pend(open.filter(t=>has(t,p.id)).length),`<i style="background:${color(p)}"></i>`)).join('');
  $('l-z').innerHTML=zlist().map(z=>li('ez',z,z,n(tasks.filter(t=>t.zone===z).length,'tarea','tareas'))).join('')||'<li><span>Todavía no hay zonas</span></li>';
  const walk=(id,d)=>kids(id).map(f=>li('ef',f.id,f.name,pend(open.filter(t=>inside(fid(t),f.id)).length),'',`<button id="es-${esc(f.id)}" data-sub="${esc(f.id)}" aria-label="Añadir subcarpeta en ${esc(f.name)}">Subcarpeta</button>`,Math.min(d,4)*16)+walk(f.id,d+1)).join('');
  $('l-f').innerHTML=walk('',0)||'<li><span>Todavía no hay carpetas</span></li>';
  if(!$('bf').contains(document.activeElement))for(const k in BASE)$('b-'+k).value=texts[k];
}
// edit = {k:'p'|'z', id}; id nulo al crear.
function openEdit(k,id){
  const p=k==='p'&&id?per(id):null;edit={k,id};
  $('eh').textContent=k==='p'?(id?'Editar compañero':'Nuevo compañero'):(id?'Editar zona':'Nueva zona');
  $('e-n').value=k==='p'?p?.name||'':id||'';$('e-n').maxLength=k==='p'?24:60;$('e-n').setCustomValidity('');
  $('e-c').hidden=k!=='p';
  const used=people().map(x=>x.color),c=p?(COL[p.color]?p.color:0):Math.max(0,COL.findIndex((_,i)=>!used.includes(i)));
  $('e-c').innerHTML='<legend>Color</legend>'+COL.map(([h,x],i)=>`<label style="--c:${h}"><input type="radio" name="col" id="col-${i}" value="${i}" aria-label="${x}" title="${x}"${i===c?' checked':''}></label>`).join('');
  const last=k==='p'&&people().length<2;$('e-del').hidden=!id||last;
  $('e-h').textContent=!id?'':k==='z'?'El cambio de nombre se aplica a todas sus tareas. Si la eliminas, las tareas no se borran: se quedan sin zona.':last?'Tiene que quedar al menos una persona.':'Si lo eliminas, sus tareas no se borran: pasan a «Sin asignar».';
  $('ed').showModal();
}
$('e-n').oninput=()=>$('e-n').setCustomValidity('');
// Antes del primer cambio se guardan también los dos compañeros iniciales.
async function keep(){if(!pready)throw Error('compañeros sin cargar');if(!saved.length)for(const{id,...d}of people())await db.doc('people/'+id).set(d)}
const setZone=async(ids,zone)=>{for(const i of ids)await ref(i).update({zone})};
$('ef').onsubmit=async e=>{e.preventDefault();const{k,id}=edit,name=$('e-n').value.trim(),btn=e.submitter;if(!name)return;
  const dup=k==='p'?people().some(p=>p.id!==id&&same(p.name,name)):zlist().some(z=>z!==id&&same(z,name));
  if(dup){$('e-n').setCustomValidity('Ese nombre ya existe.');$('e-n').reportValidity();return}
  const col=+(document.querySelector('[name=col]:checked')?.value||0);if(btn)btn.disabled=true;
  const ok=await save(async()=>{
    if(k==='p'){await keep();await(id?db.doc('people/'+id).update({name,color:col}):db.doc('people/'+nid()).set({name,color:col,createdAt:Date.now()}));return}
    const docs=zones.filter(z=>z.name===id),ts=id?tasks.filter(t=>t.zone===id).map(t=>t.id):[];
    if(!docs.length)await db.doc('zones/'+nid()).set({name,createdAt:Date.now()});
    for(const z of docs)await db.doc('zones/'+z.id).update({name});
    if(name!==id)await setZone(ts,name)});
  if(btn)btn.disabled=false;if(ok){$('ed').close();toast('Guardado')}};
$('e-del').onclick=async()=>{const{k,id}=edit;
  if(k==='p'){const{id:_,...d}=per(id);if(await save(async()=>{await keep();await db.doc('people/'+id).delete()})){$('ed').close();toast('Compañero eliminado',()=>save(()=>db.doc('people/'+id).set(d)))}return}
  const docs=zones.filter(z=>z.name===id),ts=tasks.filter(t=>t.zone===id).map(t=>t.id);
  if(await save(async()=>{await setZone(ts,'');for(const z of docs)await db.doc('zones/'+z.id).delete()})){$('ed').close();
    toast('Zona eliminada',()=>save(async()=>{for(const{id:i,...d}of docs)await db.doc('zones/'+i).set(d);await setZone(ts,id)}))}};
$('add-p').onclick=()=>openEdit('p',null);$('add-z').onclick=()=>openEdit('z',null);$('add-f').onclick=()=>openFolder(null,'');
$('l-p').onclick=e=>{const b=e.target.closest('[data-e]');if(b)openEdit('p',b.dataset.e)};
$('l-z').onclick=e=>{const b=e.target.closest('[data-e]');if(b)openEdit('z',b.dataset.e)};
$('l-f').onclick=e=>{const b=e.target.closest('[data-e]'),u=e.target.closest('[data-sub]');if(u)openFolder(null,u.dataset.sub);else if(b&&fo(b.dataset.e))openFolder(fo(b.dataset.e))};
$('bf').onsubmit=async e=>{e.preventDefault();const d={};for(const k in BASE)d[k]=$('b-'+k).value.trim()||BASE[k];d.wip=Math.max(1,parseInt(d.wip)||2);if(await save(()=>db.doc('config/board').set(d)))toast('Cambios guardados')};
const item=t=>`<button class="it ${isDone(t)?'ok':''}" draggable="true" id="it-${esc(t.id)}" data-id="${esc(t.id)}">${avs(t)}<span><span class="t">${esc(t.title)}</span><small>${isDone(t)?'Hecha':[t.block?`<b>Frenada: ${esc(t.block)}</b>`:'',late(t)?'<b>Atrasada</b>':'',stOf(t)==='doing'?esc(texts.doing):'',esc(fo(t.folder)?.name||'')].filter(Boolean).join(' · ')}</small></span></button>`;
const order=(x,y)=>(isDone(x)-isDone(y))||(y.urgent?1:0)-(x.urgent?1:0)||(x.due||'').localeCompare(y.due||'');
function renderWeek(){
  const w=add(wk(today()),wo*7),p=week(tasks,w),by=d=>tasks.filter(t=>t.due===d).sort(order);
  $('wk').textContent=(wo===0?'Esta semana, ':wo===1?'Semana que viene, ':wo===-1?'Semana pasada, ':'Semana del ')+(wo>=-1&&wo<=1?'del ':'')+span(w);
  $('wp').textContent=p.n?`${p.ok} de ${p.n} cumplidas (${Math.round(p.ok/p.n*100)} %)`:'Nada planificado todavía.';
  $('days').innerHTML=[0,1,2,3,4,5,6].map(i=>add(w,i)).filter((d,i)=>i<5||by(d).length||d===today()).map(d=>`<section class="day ${d===today()?'now':''}" data-d="${d}"><h3><span>${fmt(d,{weekday:'short',day:'numeric'})}${d===today()?', hoy':''}</span><button id="ad-${d}" data-add="${d}" aria-label="Añadir tarea el ${fmt(d,{weekday:'long',day:'numeric'})}">+</button></h3>${by(d).map(item).join('')}</section>`).join('');
  const list=(l,m)=>l.sort(order).map(item).join('')||(ready?`<p class="hint">${m}</p>`:'');
  $('nodate').innerHTML=list(tasks.filter(t=>!isDone(t)&&!okd(t.due)),'Todas las tareas tienen fecha.');
  $('lates').innerHTML=list(tasks.filter(late),'Ninguna. Vais al día.');
}
function renderWhy(){
  const w=wk(today()),ws=[0,1,2,3,4,5].map(i=>add(w,-7*i)),c=commits(tasks);
  const row=(x,v,pc)=>`<div class="r"><div><span>${esc(x)}</span><b>${v}</b></div><span class="bar"><i style="width:${pc}%"></i></span></div>`;
  $('ppc').innerHTML=ws.map(x=>[x,week(tasks,x)]).filter(([,p])=>p.n).map(([x,p])=>{const pc=Math.round(p.ok/p.n*100);return row(x===w?'Esta semana, sin cerrar':'Del '+span(x),`${p.ok} de ${p.n}, ${pc} %`,pc)}).join('')||'<p class="hint">Pon fecha prevista a las tareas y aquí verás cuántas se cumplen.</p>';
  const n={};for(const x of c)if(x.why&&wk(x.due)>=ws[5])n[x.why]=(n[x.why]||0)+1;
  const l=Object.entries(n).sort((a,b)=>b[1]-a[1]);
  $('why').innerHTML=l.map(([x,v])=>row(x,v===1?'1 vez':v+' veces',v/l[0][1]*100)).join('')||'<p class="hint">Todavía no hay retrasos registrados.</p>';
}
$('w-prev').onclick=()=>{wo--;render()};$('w-next').onclick=()=>{wo++;render()};$('w-now').onclick=()=>{wo=0;render()};
$('v-semana').onclick=e=>{const a=e.target.closest('[data-add]'),b=e.target.closest('.it');if(a)openForm(null,a.dataset.add);else if(b){const t=tasks.find(x=>x.id===b.dataset.id);if(t)openForm(t)}};
$('v-semana').ondragstart=e=>{const a=e.target.closest?.('.it');if(a)e.dataTransfer.setData('text/plain',a.dataset.id)};
const clr=k=>document.querySelectorAll('.over').forEach(x=>x!==k&&x.classList.remove('over'));
$('days').ondragover=e=>{const d=e.target.closest('.day');if(d){e.preventDefault();clr(d);d.classList.add('over')}};
$('v-semana').ondragend=()=>clr();
$('days').ondrop=e=>{const d=e.target.closest('.day'),t=tasks.find(x=>x.id===e.dataTransfer.getData('text/plain'));clr();if(d&&t){e.preventDefault();if(t.due!==d.dataset.d&&!isDone(t))replan(t,d.dataset.d)}};
const VS=['tablon','semana','mejora','configuracion'];
function view(v){VW=VS.includes(v)?v:'tablon';for(const x of VS){$('v-'+x).hidden=x!==VW;if(x===VW)$('to-'+x).setAttribute('aria-current','page');else $('to-'+x).removeAttribute('aria-current')}scrollTo(0,0)}
$('views').onclick=e=>{const b=e.target.closest('[data-v]');if(b){view(b.dataset.v);try{location.hash=b.dataset.v}catch{}}};
addEventListener('hashchange',()=>{const v=location.hash.slice(1)||'tablon';if(v!==VW)view(v)});
view(location.hash.slice(1));
const off=m=>{$('state').textContent=m;$('state').hidden=false};
async function start(){
  const slow=setTimeout(()=>!ready&&off('Está tardando en conectar. Si no carga, revisa la cobertura o vuelve a abrir el tablón.'),10000);
  try{db=window.tablonDb}catch(e){console.error(e)}
  if(!db){clearTimeout(slow);return off('Sin conexión con las tareas. Vuelve a entrar.')}
  const fail=e=>{console.error(e);clearTimeout(slow);off('No se han podido cargar las tareas. Vuelve a abrir el tablón.')};
  db.collection('tasks').onSnapshot(s=>{tasks=s.docs.map(d=>({...d.data(),id:d.id}));ready=true;clearTimeout(slow);$('state').hidden=true;$('new').disabled=false;render()},fail);
  db.collection('folders').onSnapshot(s=>{folders=s.docs.map(d=>({...d.data(),id:d.id}));if(!s.metadata?.fromCache)fready=true;$('fnew').disabled=false;render()},fail);
  const warn=e=>console.error(e);
  db.doc('config/people').onSnapshot(s=>{if(s.exists){const d=s.data();names={a:d.a||names.a,b:d.b||names.b};render()}},warn);
  db.doc('config/board').onSnapshot(s=>{texts={...BASE,...(s.exists?s.data():{})};ST=ST.map(([k])=>[k,texts[k]]);render()},warn);
  db.collection('people').onSnapshot(s=>{saved=s.docs.map(d=>({...d.data(),id:d.id}));if(!s.metadata?.fromCache)pready=true;render()},warn);
  db.collection('zones').onSnapshot(s=>{zones=s.docs.map(d=>({...d.data(),id:d.id}));render()},warn);
}
render();window.arrancarTablon=start;
}
