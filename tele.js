// Vista para tele: solo lectura, sin botones. Sintaxis conservadora para navegadores de tele.
(function(){
var SB='https://bdvogmzrfxqlecuqrqvw.supabase.co',KEY='sb_publishable_mSLjJqIVFw73rWzG-murqQ_mPxknWpe';
// Sesión aparte de la del tablón normal.
var sb=supabase.createClient(SB,KEY,{auth:{storageKey:'tablon-tele',detectSessionInUrl:false}});
var $=function(i){return document.getElementById(i)};
var COL=['#2c5878','#b0502a','#5a6b2b','#69417a','#a3446a','#2a6a68','#7a5a24','#4f5654'];
var rows=[],pages={},on=false,okAt=null,busy=false,again=false,chan=null,booted=new Date().toDateString();
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})};
var p2=function(n){return (n<10?'0':'')+n};
var iso=function(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
var okd=function(d){return /^\d{4}-\d\d-\d\d$/.test(d||'')};
var add=function(d,n){var x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return iso(x)};
var wk=function(d){var x=new Date(d+'T12:00:00');return add(d,-((x.getDay()+6)%7))};
var fmt=function(d,o){return new Date(d+'T12:00:00').toLocaleDateString('es-ES',o)};
var get=function(c){return rows.filter(function(r){return r.collection===c}).map(function(r){return Object.assign({},r.data,{id:r.id})})};

function render(){
  if(!on)return;
  var conf={},names={a:'Compañero 1',b:'Compañero 2'};
  get('config').forEach(function(c){if(c.id==='board')conf=c;if(c.id==='people')names={a:c.a||names.a,b:c.b||names.b}});
  var ppl=get('people');if(!ppl.length)ppl=[{id:'a',name:names.a,color:0},{id:'b',name:names.b,color:1}];
  var fold={};get('folders').forEach(function(f){fold[f.id]=f.name});
  var tasks=get('tasks'),t0=iso(new Date()),w=wk(t0);
  var done=function(t){return t.status==='done'},late=function(t){return okd(t.due)&&!done(t)&&t.due<t0};
  var per=function(t){return ppl.filter(function(p){return p.id===t.who})[0]};
  var sort=function(x,y){return (done(x)-done(y))||((y.urgent?1:0)-(x.urgent?1:0))||String(x.due||'').localeCompare(String(y.due||''))||((x.createdAt||0)-(y.createdAt||0))};
  var item=function(extra){return function(t){
    var p=per(t),bits=[p?esc(p.name):'Sin asignar',esc(fold[t.folder]||'')].filter(Boolean).join(' · '),red=extra?extra(t):'';
    return '<div class="it'+(done(t)?' ok':'')+'">'+(p?'<div class="av" style="background:'+(COL[p.color]||COL[0])+'">'+esc(String(p.name).trim().charAt(0).toUpperCase())+'</div>':'<div class="av n"></div>')+'<div><b>'+esc(t.title)+'</b><small>'+bits+'</small>'+(red?'<small class="red">'+red+'</small>':'')+'</div></div>'}};
  var flags=function(t){return done(t)?'':t.block?'Frenada: '+esc(t.block):late(t)?'Atrasada':t.urgent?'Urgente':''};
  // Mismo cálculo que el tablón: cada fecha prevista es un compromiso.
  var n=0,ok=0;tasks.forEach(function(t){
    (Array.isArray(t.slips)?t.slips:[]).forEach(function(s){if(s&&okd(s.due)&&wk(s.due)===w)n++});
    if(okd(t.due)&&wk(t.due)===w){n++;if(done(t)&&(!t.doneAt||iso(new Date(t.doneAt))<=t.due))ok++}});
  $('title').textContent=conf.title||'Tablón de obra';
  $('ppc').textContent=n?ok+' de '+n:'0';$('ppt').textContent=n?'cumplidas esta semana':'planificadas esta semana';
  var days=[0,1,2,3,4,5,6].map(function(i){return add(w,i)}).filter(function(d,i){return i<5||d===t0||tasks.some(function(t){return t.due===d})});
  $('days').style.gridTemplateColumns=days.map(function(d){return d===t0?'1.5fr':'1fr'}).join(' ');
  var box=function(k,cls,h,none){return '<section class="'+cls+'"><h2>'+h+'</h2><div class="list" id="l-'+k+'" data-none="'+none+'"></div><p class="more" id="m-'+k+'"></p></section>'};
  $('days').innerHTML=days.map(function(d){return box(d,d===t0?'now':'',d===t0?'Hoy, '+fmt(d,{weekday:'long'})+' '+(+d.slice(8)):fmt(d,{weekday:'long'})+' '+(+d.slice(8)),d===t0?'Nada previsto para hoy':'')}).join('');
  var open=tasks.filter(function(t){return !done(t)}),doing=open.filter(function(t){return t.status==='doing'}),stop=open.filter(function(t){return t.block}),lat=open.filter(late),free=open.filter(function(t){return !okd(t.due)&&t.status!=='doing'&&!t.block});
  $('panels').innerHTML=box('doing','',esc(conf.doing||'En curso')+' '+doing.length,'Nadie tiene nada empezado')+box('stop',stop.length?'hot':'','Frenadas '+stop.length,'Ninguna')+box('late',lat.length?'hot':'','Atrasadas '+lat.length,'Ninguna. Vais al día')+box('free','','Sin fecha '+free.length,'Todo planificado');
  days.forEach(function(d){fill(d,tasks.filter(function(t){return t.due===d}).sort(sort),item(flags))});
  fill('doing',doing.sort(sort),item(flags));
  fill('stop',stop.sort(sort),item(function(t){return esc(t.block)+(t.blockNote?'. '+esc(t.blockNote):'')}));
  fill('late',lat.sort(sort),item(function(t){return 'Era para el '+fmt(t.due,{weekday:'short',day:'numeric',month:'short'})}));
  fill('free',free.sort(sort),item(flags));
}
// Pone las que caben; si sobran, se van turnando.
function fill(k,l,html){
  var el=$('l-'+k),more=$('m-'+k),p=pages[k]||(pages[k]={from:0,n:0});p.total=l.length;
  if(p.from>=l.length)p.from=0;
  if(!l.length){el.innerHTML='<p class="none">'+el.getAttribute('data-none')+'</p>';return}
  var put=function(note){more.textContent=note?'.':'';el.innerHTML='';var i=p.from;
    for(;i<l.length;i++){el.insertAdjacentHTML('beforeend',html(l[i]));if(el.scrollHeight>el.clientHeight+1&&i>p.from){el.removeChild(el.lastChild);break}}
    p.n=i-p.from};
  put(false);
  if(p.n<l.length){put(true);more.textContent=(p.from+1)+(p.n>1?' a '+(p.from+p.n):'')+' de '+l.length}
}
function turn(){var ch=false;for(var k in pages){var p=pages[k];if(p.n&&p.n<p.total){p.from=p.from+p.n>=p.total?0:p.from+p.n;ch=true}}if(ch)render()}
function clock(){var d=new Date();$('time').textContent=p2(d.getHours())+':'+p2(d.getMinutes());$('date').textContent=d.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
  var old=okAt&&d-okAt>150000;$('off').hidden=!on||!old;if(old)$('off').textContent='Sin conexión. Datos de las '+p2(okAt.getHours())+':'+p2(okAt.getMinutes())}
function all(from,acc){return sb.from('docs').select('collection,id,data').order('collection').order('id').range(from,from+999).then(function(r){if(r.error)throw r.error;acc=acc.concat(r.data);return r.data.length<1000?acc:all(from+1000,acc)})}
function load(){
  if(!on)return;if(busy){again=true;return}busy=true;again=false;
  all(0,[]).then(function(d){
    if(!d.length)return sb.auth.getUser().then(function(u){var st=u.error&&u.error.status;if(st===401||st===403||st===404)leave();else{okAt=new Date();rows=d;render();clock()}});
    okAt=new Date();rows=d;render();clock()
  }).catch(function(e){console.error(e);if(!okAt)okAt=new Date(0)}).then(function(){busy=false;if(again)load()});
}
function enter(){if(on)return;on=true;$('pair').hidden=true;$('tv').hidden=false;clock();load();
  chan=sb.channel('tele').on('postgres_changes',{event:'*',schema:'public',table:'docs'},function(){clearTimeout(chan.t);chan.t=setTimeout(load,200)}).subscribe();
  if(navigator.wakeLock){var lock=function(){if(!document.hidden)navigator.wakeLock.request('screen').catch(function(){})};lock();document.addEventListener('visibilitychange',lock)}}
function leave(){on=false;rows=[];$('off').hidden=true;$('tv').hidden=true;$('pair').hidden=false;$('code').focus()}
$('pf').onsubmit=function(e){e.preventDefault();$('go').disabled=true;$('err').textContent='';
  sb.functions.invoke('accesos',{body:{action:'tele',code:$('code').value}}).then(function(r){
    if(!r.error)return r.data;
    return (r.error.context&&r.error.context.json?r.error.context.json():Promise.resolve({})).catch(function(){return{}}).then(function(j){throw Error(j.error||'No hay conexión. Inténtalo de nuevo.')})
  }).then(function(d){return sb.auth.signInWithPassword({email:d.email,password:d.password})}).then(function(r){if(r.error)throw Error('No se ha podido conectar. Crea otro código.');$('code').value='';enter()})
  .catch(function(x){$('err').textContent=x.message}).then(function(){$('go').disabled=false})};
sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT'&&on)setTimeout(leave,0)});
sb.auth.getSession().then(function(r){if(r.data&&r.data.session)enter();else leave()});
setInterval(load,60000);setInterval(turn,12000);
setInterval(function(){clock();var d=new Date();
  // De madrugada se recarga para coger versiones nuevas, solo si hay conexión.
  if(d.toDateString()!==booted&&d.getHours()>=4){booted=d.toDateString();fetch('tele.html',{cache:'no-store'}).then(function(r){if(r.ok)location.reload()}).catch(function(){})}},10000);
addEventListener('online',load);addEventListener('resize',render);
})();
