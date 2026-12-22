/*v*/(function(){var v='6be4215a9f',d=document.documentElement;if(d.getAttribute('data-ver')===v)return;try{if(Date.now()-(+sessionStorage.getItem('recarga')||0)<60000)return;sessionStorage.setItem('recarga',Date.now())}catch(e){return}fetch(location.pathname,{cache:'reload'}).catch(function(){}).then(function(){location.reload()})})();
// Vista para tele: solo lectura, sin botones. Sintaxis conservadora para navegadores de tele.
(function(){
var SB='https://bdvogmzrfxqlecuqrqvw.supabase.co',KEY='sb_publishable_mSLjJqIVFw73rWzG-murqQ_mPxknWpe';
// Sesión aparte de la del tablón normal.
var sb=supabase.createClient(SB,KEY,{auth:{storageKey:'tablon-tele',detectSessionInUrl:false}});
var $=function(i){return document.getElementById(i)};
var COL=['#2c5878','#b0502a','#5a6b2b','#69417a','#a3446a','#2a6a68','#7a5a24','#4f5654'];
var rows=[],pages={},on=false,okAt=null,busy=false,again=false,chan=null,booted='';
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})};
var p2=function(n){return (n<10?'0':'')+n};
// Hora de Madrid sin fiarse del reloj ni de la zona horaria de la tele:
// «skew» corrige el reloj con la hora del servidor y Intl convierte a Europe/Madrid.
var skew=0,TZ='Europe/Madrid',PF=null;
try{PF=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}catch(e){}
var now=function(){return Date.now()+skew},dnow=function(){return new Date(now())};
function mad(d){
  if(PF&&PF.formatToParts){var o={};PF.formatToParts(d).forEach(function(p){o[p.type]=p.value});return{y:o.year,m:o.month,d:o.day,h:+o.hour%24,mi:+o.minute}}
  // Sin Intl: hora peninsular calculada a mano (último domingo de marzo y de octubre, a la 1:00 UTC).
  var y=d.getUTCFullYear(),last=function(m){var x=new Date(Date.UTC(y,m+1,0,1));return x-x.getUTCDay()*864e5},off=d>=last(2)&&d<last(9)?2:1,x=new Date(+d+off*36e5);
  return{y:''+y,m:p2(x.getUTCMonth()+1),d:p2(x.getUTCDate()),h:x.getUTCHours(),mi:x.getUTCMinutes(),y2:x.getUTCFullYear()};
}
var iso=function(d){var o=mad(d);return (o.y2||o.y)+'-'+o.m+'-'+o.d};
var hm=function(d){var o=mad(d);return p2(o.h)+':'+p2(o.mi)};
function sync(){fetch('tele.html',{method:'HEAD',cache:'no-store'}).then(function(r){var t=Date.parse(r.headers.get('Date')||'');if(t){var k=t+500-Date.now();skew=Math.abs(k)>60000?k:0;clock();render()}}).catch(function(){})}
var okd=function(d){return /^\d{4}-\d\d-\d\d$/.test(d||'')};
var add=function(d,n){return new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10)};
var wk=function(d){return add(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7))};
var fmt=function(d,o){var x={timeZone:'UTC'};for(var k in o)x[k]=o[k];try{return new Date(d+'T12:00:00Z').toLocaleDateString('es-ES',x)}catch(e){return new Date(d+'T12:00:00').toLocaleDateString('es-ES',o)}};
var get=function(c){return rows.filter(function(r){return r.collection===c}).map(function(r){return Object.assign({},r.data,{id:r.id})})};

// --- Tiempo: datos abiertos de MET Norway. El lugar se elige en Configuración (config/weather).
var WX={key:'',series:[],next:0};
var SUN='<circle cx="12" cy="12" r="4.6" fill="#f2b632"/><g stroke="#f2b632" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M19.1 4.9l-1.9 1.9M6.8 17.2l-1.9 1.9"/></g>';
var MOON='<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" fill="#d8c98a"/>';
var cloud=function(dy,c){return '<path transform="translate(0 '+dy+')" d="M7 19a4.4 4.4 0 0 1-.5-8.8A5.6 5.6 0 0 1 17.2 11 4 4 0 0 1 17.5 19z" fill="'+c+'"/>'};
function icon(code){
  code=String(code||'');var night=/_night$/.test(code),s;
  var star='<g transform="translate(7 -1) scale(.62)">'+(night?MOON:SUN)+'</g>';
  var drops='<g stroke="#4a9fd8" stroke-width="1.9" stroke-linecap="round"><path d="M8 18.4l-1 3M12.4 18.4l-1 3M16.8 18.4l-1 3"/></g>';
  if(/thunder/.test(code))s=cloud(-4,'#8d9696')+'<path d="M12.6 14l-3 4.6h2.6l-1 4 3.8-5.2h-2.6l1.2-3.4z" fill="#f2b632"/>';
  else if(/snow|sleet/.test(code))s=cloud(-4,'#a9b1b1')+'<g fill="#7fc0e8"><circle cx="8" cy="19" r="1.3"/><circle cx="12.4" cy="21" r="1.3"/><circle cx="16.4" cy="19" r="1.3"/></g>';
  else if(/rain/.test(code))s=(/showers/.test(code)?star:'')+cloud(-4,'#a9b1b1')+drops;
  else if(/fog/.test(code))s='<g stroke="#a9b1b1" stroke-width="2" stroke-linecap="round"><path d="M4 8h16M6 12h14M4 16h16M7 20h10"/></g>';
  else if(/clearsky/.test(code))s=night?MOON:SUN;
  else if(/fair|partly/.test(code))s=star+cloud(0,'#b9c0c0');
  else s=cloud(-2,'#a9b1b1');
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>'}
function wxText(c){c=String(c||'');return /thunder/.test(c)?'Tormenta':/snow/.test(c)?'Nieve':/sleet/.test(c)?'Aguanieve':/heavyrain/.test(c)?'Lluvia fuerte':/lightrain/.test(c)?'Lluvia débil':/rain/.test(c)?'Lluvia':/fog/.test(c)?'Niebla':/clearsky/.test(c)?'Despejado':/fair/.test(c)?'Casi despejado':/partly/.test(c)?'Nubes y claros':'Nublado'}
var r0=function(n){var x=Math.round(n);return x===0?0:x};
function place(){var w=get('config').filter(function(c){return c.id==='weather'})[0];return w&&isFinite(w.lat)&&isFinite(w.lon)&&w.lat!==null&&w.lon!==null?w:null}
function wxLoad(){
  var p=on&&place();if(!p)return;
  var key=(+p.lat).toFixed(2)+','+(+p.lon).toFixed(2),t=Date.now();
  if(key!==WX.key){WX={key:key,series:[],next:0}}
  if(t<WX.next)return;
  // Cada media hora, con un margen al azar como pide el servicio. El navegador respeta su caducidad.
  WX.next=t+(30+Math.random()*5)*60000;var mine=WX;
  fetch('https://api.met.no/weatherapi/locationforecast/2.0/complete?lat='+key.split(',')[0]+'&lon='+key.split(',')[1]).then(function(r){if(!r.ok)throw Error('tiempo '+r.status);return r.json()}).then(function(j){mine.series=j.properties.timeseries;if(mine===WX)render()}).catch(function(e){console.error(e);mine.next=Date.now()+600000});
}
function forecast(){
  var T=now(),L=WX.series.map(function(s){var d=new Date(s.time);return{t:+d,d:iso(d),h:mad(d).h,x:s.data}}).filter(function(s){return s.t>T-3600000});
  if(!L.length||L[0].t>T+3600000*2)return null;
  var days={},end=0;
  L.forEach(function(s){
    var o=days[s.d]||(days[s.d]={max:-99,min:99,mm:0,sym:'',off:99}),one=s.x.next_1_hours,six=s.x.next_6_hours,T=s.x.instant.details.air_temperature;
    o.max=Math.max(o.max,T);o.min=Math.min(o.min,T);
    if(!one&&six&&six.details.air_temperature_max!=null&&s.h<18){o.max=Math.max(o.max,six.details.air_temperature_max);o.min=Math.min(o.min,six.details.air_temperature_min)}
    var b=one||six;if(b&&s.t>=end){o.mm+=b.details.precipitation_amount||0;end=s.t+(one?1:6)*3600000}
    var y=six||one,off=Math.abs(s.h-10);if(y&&off<o.off){o.off=off;o.sym=y.summary.symbol_code}
  });
  var c=L[0],t0=iso(dnow()),wet=L.filter(function(s){return s.d===t0&&s.x.next_1_hours&&s.x.next_1_hours.details.precipitation_amount>=.2}),rain='Sin más lluvia prevista hoy';
  if(wet.length){var a=wet[0],z=a;wet.forEach(function(s){if(s.t-z.t===3600000)z=s});var to=(z.h+1)%24;rain=(a===c?'Lluvia hasta las ':'Lluvia de '+a.h+' a ')+(to||24)+' h'}
  var wind=0;L.forEach(function(s){if(s.d===t0)wind=Math.max(wind,s.x.instant.details.wind_speed*3.6)});
  var n=c.x.next_1_hours||c.x.next_6_hours;
  return{days:days,temp:c.x.instant.details.air_temperature,wind:c.x.instant.details.wind_speed*3.6,top:wind,sym:n?n.summary.symbol_code:'',rain:rain}}

function render(){
  if(!on)return;
  var conf={},names={a:'Compañero 1',b:'Compañero 2'};
  get('config').forEach(function(c){if(c.id==='board')conf=c;if(c.id==='people')names={a:c.a||names.a,b:c.b||names.b}});
  var ppl=get('people');if(!ppl.length)ppl=[{id:'a',name:names.a,color:0},{id:'b',name:names.b,color:1}];
  var fold={};get('folders').forEach(function(f){fold[f.id]=f.name});
  var tasks=get('tasks'),t0=iso(dnow()),w=wk(t0);
  var done=function(t){return t.status==='done'},late=function(t){return okd(t.due)&&!done(t)&&t.due<t0};
  var team=function(t){var l=Array.isArray(t.whos)&&t.whos.indexOf(t.who)>=0?t.whos:[t.who];return ppl.filter(function(p){return l.indexOf(p.id)>=0})};
  var sort=function(x,y){return (done(x)-done(y))||((y.urgent?1:0)-(x.urgent?1:0))||String(x.due||'').localeCompare(String(y.due||''))||((x.createdAt||0)-(y.createdAt||0))};
  var item=function(extra){return function(t){
    var l=team(t),bits=[l.length?l.map(function(p){return esc(p.name)}).join(', '):'Sin asignar',esc(fold[t.folder]||'')].filter(Boolean).join(' · '),red=extra?extra(t):'';
    return '<div class="it'+(done(t)?' ok':'')+'">'+'<div class="avs">'+(l.map(function(p){return '<div class="av" style="background:'+(COL[p.color]||COL[0])+'">'+esc(String(p.name).trim().charAt(0).toUpperCase())+'</div>'}).join('')||'<div class="av n"></div>')+'</div>'+'<div><b>'+esc(t.title)+'</b><small>'+bits+'</small>'+(red?'<small class="red">'+red+'</small>':'')+'</div></div>'}};
  var flags=function(t){return done(t)?'':t.block?'Frenada: '+esc(t.block):late(t)?'Atrasada':t.urgent?'Urgente':''};
  // Mismo cálculo que el tablón: cada fecha prevista es un compromiso.
  var n=0,ok=0;tasks.forEach(function(t){
    (Array.isArray(t.slips)?t.slips:[]).forEach(function(s){if(s&&okd(s.due)&&wk(s.due)===w)n++});
    if(okd(t.due)&&wk(t.due)===w){n++;if(done(t)&&(!t.doneAt||iso(new Date(t.doneAt))<=t.due))ok++}});
  $('title').textContent=conf.title||'Tablón de obra';
  $('ppc').textContent=n?ok+' de '+n:'0';$('ppt').textContent=n?'cumplidas esta semana':'planificadas esta semana';
  // Cinco días laborables seguidos desde hoy; en fin de semana, desde el lunes.
  var dow=function(d){return new Date(d+'T12:00:00Z').getUTCDay()},days=[];
  for(var q=t0;days.length<5;q=add(q,1))if(dow(q)%6)days.push(q);
  // Lo previsto para un sábado o domingo sale en el viernes anterior (o en la primera columna), con su fecha.
  var col=function(d){if(!okd(d)||d<t0||dow(d)%6)return d;var f=add(d,dow(d)===6?-1:-2);return f<days[0]?days[0]:f};
  var dayFlags=function(t){var f=flags(t),x=okd(t.due)&&!(dow(t.due)%6)&&!done(t)?'Para el '+fmt(t.due,{weekday:'long',day:'numeric'}):'';return x&&f?x+' · '+f:x||f};
  $('days').style.gridTemplateColumns=days.map(function(d){return d===t0?'1.5fr':'1fr'}).join(' ');
  var P=place(),F=P&&forecast(),dayWx=function(k){var o=F&&F.days[k];return o&&o.sym?'<div class="wx">'+icon(o.sym)+r0(o.max)+'° / '+r0(o.min)+'°'+(o.mm>=.5?' · '+(o.mm<10?String(Math.round(o.mm*10)/10).replace('.',','):Math.round(o.mm))+' mm':'')+'</div>':''};
  var box=function(k,cls,h,none){return '<section class="'+cls+'"><h2>'+h+'</h2>'+dayWx(k)+'<div class="list" id="l-'+k+'" data-none="'+none+'"></div><p class="more" id="m-'+k+'"></p></section>'};
  $('days').innerHTML=days.map(function(d){return box(d,d===t0?'now':'',d===t0?'Hoy, '+fmt(d,{weekday:'long'})+' '+(+d.slice(8)):fmt(d,{weekday:'long'})+' '+(+d.slice(8)),d===t0?'Nada previsto para hoy':'')}).join('');
  var open=tasks.filter(function(t){return !done(t)}),doing=open.filter(function(t){return t.status==='doing'}),stop=open.filter(function(t){return t.block}),lat=open.filter(late),free=open.filter(function(t){return !okd(t.due)&&t.status!=='doing'&&!t.block});
  $('panels').innerHTML=box('doing','',esc(conf.doing||'En curso')+' '+doing.length,'Nadie tiene nada empezado')+box('stop',stop.length?'hot':'','Frenadas '+stop.length,'Ninguna')+box('late',lat.length?'hot':'','Atrasadas '+lat.length,'Ninguna. Vais al día')+box('free','','Sin fecha '+free.length,'Todo planificado')+(P?'<section id="wx"><h2>Tiempo en '+esc(P.name)+'</h2>'+(F?'<div class="big">'+icon(F.sym)+'<div class="num">'+r0(F.temp)+'°</div></div><p><b>'+wxText(F.sym)+'</b></p><p>'+F.rain+'</p><p>Viento '+r0(F.wind)+' km/h, máximo hoy '+r0(F.top)+'</p>':'<p>Cargando la previsión…</p>')+'<p class="src">Datos: MET Norway</p></section>':'');
  $('panels').className=P?'five':'';
  days.forEach(function(d){fill(d,tasks.filter(function(t){return col(t.due)===d}).sort(sort),item(dayFlags))});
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
function clock(){var d=dnow();$('time').textContent=hm(d);$('date').textContent=fmt(iso(d),{weekday:'long',day:'numeric',month:'long'});
  var old=okAt&&d-okAt>150000;$('off').hidden=!on||!old;if(old)$('off').textContent='Sin conexión. Datos de las '+hm(okAt)}
function all(from,acc){return sb.from('docs').select('collection,id,data').order('collection').order('id').range(from,from+999).then(function(r){if(r.error)throw r.error;acc=acc.concat(r.data);return r.data.length<1000?acc:all(from+1000,acc)})}
var fixing=null;
function renew(){
  if(fixing)return fixing;
  fixing=sb.auth.refreshSession().then(function(r){
    var e=r.error,st=e&&e.status;
    // Sesión anulada (tele quitada en Accesos): volver a pedir código. Otros fallos: se reintenta en la próxima carga.
    if(e&&(st===400||st===401||st===403||/refresh/i.test(e.message||''))){leave();return false}
    return !e;
  }).catch(function(){return false}).then(function(ok){fixing=null;return ok});
  return fixing;
}
function expired(e){return e&&(e.status===401||e.code==='PGRST301'||e.code==='PGRST303'||/jwt/i.test(e.message||''))}
function keep(){if(!on)return;sb.auth.getSession().then(function(r){var s=r.data&&r.data.session;if(s&&s.expires_at&&s.expires_at*1000-Date.now()<15*60000)renew()})}
function load(){
  if(!on)return;if(busy){again=true;return}busy=true;again=false;
  all(0,[]).then(function(d){
    if(!d.length)return sb.auth.getUser().then(function(u){var st=u.error&&u.error.status;if(st===401||st===403||st===404)leave();else{okAt=dnow();rows=d;render();clock()}});
    okAt=dnow();rows=d;wxLoad();render();clock()
  }).catch(function(e){console.error(e);if(!okAt)okAt=new Date(0);if(expired(e))return renew().then(function(ok){if(ok)again=true})}).then(function(){busy=false;if(again)load()});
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
sync();setInterval(sync,3600000);setInterval(load,60000);setInterval(keep,5*60000);setInterval(turn,12000);
setInterval(function(){clock();var d=dnow(),o=mad(d),day=iso(d);if(!booted)booted=day;
  // De madrugada se recarga para coger versiones nuevas, solo si hay conexión.
  if(day!==booted&&o.h>=4){booted=day;fetch('tele.html',{cache:'no-store'}).then(function(r){if(r.ok)location.reload()}).catch(function(){})}},10000);
addEventListener('online',load);addEventListener('resize',render);
})();
