/*v*/(function(){var v='ac26252407',d=document.documentElement;if(d.getAttribute('data-ver')===v)return;try{if(Date.now()-(+sessionStorage.getItem('recarga')||0)<60000)return;sessionStorage.setItem('recarga',Date.now())}catch(e){return}fetch(location.pathname,{cache:'reload'}).catch(function(){}).then(function(){location.reload()})})();
// Conexión con Supabase, pantalla de acceso y gestión de accesos.
{
const URL_SB='https://bdvogmzrfxqlecuqrqvw.supabase.co',KEY='sb_publishable_mSLjJqIVFw73rWzG-murqQ_mPxknWpe'; // clave pública: los permisos los decide la base de datos
const sb=supabase.createClient(URL_SB,KEY),$=i=>document.getElementById(i);
let rows=new Map(),loaded=false,busy=null,dirty=false,subs=[];
const snap=r=>({id:r?.id,exists:!!r,data:()=>r?.data});
const emit=()=>subs.forEach(f=>f());
async function fetchAll(){const m=new Map();for(let a=0;;a+=1000){const{data,error}=await sb.from('docs').select('collection,id,data').order('collection').order('id').range(a,a+999);if(error)throw error;for(const r of data)m.set(r.collection+'/'+r.id,r);if(data.length<1000)return m}}
// Si llega un cambio mientras se lee, se vuelve a leer para no mostrar datos viejos.
function reload(){if(busy){dirty=true;return busy}
  return busy=(async()=>{try{let m;do{dirty=false;m=await fetchAll()}while(dirty);rows=m;loaded=true;emit()}finally{busy=null}})()}
const quiet=()=>reload().catch(e=>console.error(e));
async function write(q,apply){const{error}=await q;if(error)throw error;if(busy)dirty=true;apply();emit()}
const doc=p=>{const[collection,id]=p.split('/');return{
  set:data=>write(sb.from('docs').upsert({collection,id,data}),()=>rows.set(p,{collection,id,data})),
  update:d=>write(sb.rpc('merge_doc',{c:collection,i:id,d}),()=>rows.set(p,{collection,id,data:{...rows.get(p)?.data,...d}})),
  delete:()=>write(sb.from('docs').delete().eq('collection',collection).eq('id',id),()=>rows.delete(p)),
  onSnapshot:f=>{const g=()=>f(snap(rows.get(p)));subs.push(g);if(loaded)g()}}};
window.tablonDb={doc,collection:c=>({onSnapshot:f=>{const g=()=>f({docs:[...rows.values()].filter(r=>r.collection===c).map(snap)});subs.push(g);if(loaded)g()}})};
const accesos=body=>call('accesos',body),telegram=body=>call('telegram',body);
async function call(fn,body){
  const{data,error}=await sb.functions.invoke(fn,{body});
  if(!error)return data;
  let m='';try{m=(await error.context.json()).error}catch{}
  throw Error(m||'No hay conexión. Inténtalo de nuevo.')}
const say=(id,m,ok)=>{$(id).textContent=m;$(id).className=ok?'hint':'err'};

let inside=false;
async function enter(){
  if(inside)return;inside=true;
  $('login').hidden=true;$('app').hidden=false;
  let t;sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},()=>{clearTimeout(t);t=setTimeout(quiet,120)}).subscribe(s=>{if(s==='SUBSCRIBED')quiet()});
  addEventListener('online',quiet);document.addEventListener('visibilitychange',()=>{if(!document.hidden)quiet()});
  window.arrancarTablon();
  for(let w=2000;;w=Math.min(w*2,30000)){try{await reload();break}catch(e){console.error(e);$('state').hidden=false;$('state').textContent='No se han podido cargar las tareas. Reintentando…';await new Promise(r=>setTimeout(r,w))}}
  list();tgState();
}
// Lugar del tiempo para la tele. La posición se redondea a 1 km aproximadamente.
let wx=null,wxPos=null;
const wxTip=()=>say('wx-m',wxPos?'Ubicación lista. Pon el nombre del lugar y guarda.':wx?`Guardado: ${wx.name} (${wx.lat}, ${wx.lon}). Para cambiar de sitio, pulsa el botón estando en la obra.`:'Estando en la obra, pulsa «Usar mi ubicación actual».',true);
doc('config/weather').onSnapshot(s=>{const d=s.data()||null;if(JSON.stringify(d)===JSON.stringify(wx)&&$('wx-m').textContent)return;wx=d;if(document.activeElement!==$('wx-n')&&!wxPos)$('wx-n').value=d?.name||'';wxTip()});
$('wx-g').onclick=()=>{if(!navigator.geolocation)return say('wx-m','Este navegador no da la ubicación.');say('wx-m','Buscando…',true);
  navigator.geolocation.getCurrentPosition(p=>{const r=n=>Math.round(n*100)/100;wxPos={lat:r(p.coords.latitude),lon:r(p.coords.longitude)};$('wx-n').value='';$('wx-n').focus();wxTip()},e=>say('wx-m',e.code===1?'Tienes que permitir la ubicación en el navegador.':'No se ha podido obtener la ubicación. Inténtalo al aire libre.'),{timeout:20000,maximumAge:60000})};
$('wxf').onsubmit=async e=>{e.preventDefault();const name=$('wx-n').value.trim(),p=wxPos||wx;if(!name)return;if(!p)return say('wx-m','Pulsa antes «Usar mi ubicación actual».');
  try{const d={name,lat:p.lat,lon:p.lon};wxPos=null;await doc('config/weather').set(d);say('wx-m','Guardado. La tele lo mostrará en un momento.',true)}catch{wxPos=p;say('wx-m','No se ha podido guardar. Revisa la conexión.')}};
// Avisos por Telegram
const nombre=id=>[...$('me').options].find(o=>o.value===id)?.textContent||'';
let tgWait;
function tgShow(person,m,ok=true){$('t-on').hidden=!!person;$('t-try').hidden=$('t-off').hidden=!person;if(person)$('t-l').hidden=true;say('t-m',m||(person?`Conectado. Recibes los avisos de ${nombre(person)||'tu nombre'}.`:'Sin conectar.'),ok)}
async function tgState(){try{const{person}=await telegram({action:'estado'});tgShow(person);return person}catch(e){tgShow(null,e.message,false)}}
const tgDo=(id,f)=>$(id).onclick=async()=>{$(id).disabled=true;try{await f()}catch(e){say('t-m',e.message)}$(id).disabled=false};
tgDo('t-on',async()=>{const person=$('me').value,{url}=await telegram({action:'conectar',person});
  if(!/^https:\/\/t\.me\//.test(url))throw Error('Respuesta inesperada.');
  $('t-a').href=url;$('t-l').hidden=false;say('t-m',`Recibirás los avisos de ${nombre(person)}. Abre Telegram y pulsa «Iniciar». El enlace dura 15 minutos.`,true);
  clearInterval(tgWait);let n=0;tgWait=setInterval(async()=>{if(++n>60)return clearInterval(tgWait);if(document.hidden)return;
    try{const r=await telegram({action:'estado'});if(r.person){clearInterval(tgWait);tgShow(r.person)}}catch{}},5000)});
tgDo('t-try',async()=>{await telegram({action:'prueba'});say('t-m','Enviado. Mira tu Telegram.',true)});
tgDo('t-off',async()=>{await telegram({action:'desconectar'});tgShow(null,'Desconectado. Ya no recibirás avisos.')});
async function list(){
  try{const{members,me}=await accesos({action:'lista'});
    $('l-a').replaceChildren(...members.map(m=>{const li=document.createElement('li'),s=document.createElement('span');const tv=m.role==='tele',name=tv?'Tele de la caseta':m.email;s.textContent=name;li.append(s);
      if(tv){const i=document.createElement('small');i.textContent='Solo lectura, conectada el '+new Date(m.created_at).toLocaleDateString('es-ES',{day:'numeric',month:'short'});s.append(i)}
      if(m.user_id===me){const i=document.createElement('small');i.textContent='Eres tú';s.append(i)}
      else{const b=document.createElement('button');b.textContent='Quitar';b.setAttribute('aria-label','Quitar el acceso a '+name);b.onclick=()=>{
        if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='¿Seguro? Quitar';setTimeout(()=>{b.dataset.ok='';b.textContent='Quitar'},5000);return}
        b.disabled=true;accesos({action:'quitar',user_id:m.user_id}).then(()=>{say('a-m','Acceso quitado. Sus tareas siguen en el tablón.',true);list()}).catch(e=>{say('a-m',e.message);b.disabled=false})};li.append(b)}
      return li}))}
  catch(e){if(/no tiene acceso/.test(e.message)){await sb.auth.signOut().catch(()=>{});sessionStorage.setItem('aviso',e.message);location.reload()}else say('a-m',e.message)}
}
$('af').onsubmit=async e=>{e.preventDefault();const email=$('a-e').value.trim(),b=e.submitter;if(b)b.disabled=true;
  try{const{code}=await accesos({action:'invitar',email});$('a-t').value=`Entra en ${location.origin+location.pathname}\nPulsa «Tengo un código» y usa:\nCorreo: ${email}\nCódigo: ${code}\nCaduca en 7 días.`;$('a-o').hidden=false;say('a-m','Envíale este mensaje. El código sirve una sola vez.',true)}
  catch(x){say('a-m',x.message)}if(b)b.disabled=false};
$('a-tv').onclick=async()=>{$('a-tv').disabled=true;
  try{const{code}=await accesos({action:'codigo-tele'});say('a-tvm',`En el navegador de la tele abre ${location.host+location.pathname.replace(/[^/]*$/,'')}tele y escribe este código: ${code}. Caduca en 30 minutos.`,true)}
  catch(x){say('a-tvm',x.message)}$('a-tv').disabled=false};
$('a-c').onclick=()=>navigator.clipboard.writeText($('a-t').value).then(()=>say('a-m','Copiado.',true)).catch(()=>{$('a-t').select();say('a-m','Selecciona el texto y cópialo.',true)});
$('out').onclick=async()=>{await sb.auth.signOut({scope:'local'});location.reload()};

let alta=false;
function mode(a){alta=a;$('x-code').hidden=!a;$('x-c').required=a;$('x-p').autocomplete=a?'new-password':'current-password';$('x-p').minLength=a?10:0;$('x-pl').textContent=a?'Elige una contraseña (mínimo 10 caracteres)':'Contraseña';$('x-go').textContent=a?'Crear acceso y entrar':'Entrar';$('x-sw').textContent=a?'Ya tengo contraseña':'Tengo un código';$('x-h').hidden=a;say('x-m','')}
$('x-sw').onclick=()=>mode(!alta);
$('xf').onsubmit=async e=>{e.preventDefault();const email=$('x-e').value.trim(),password=$('x-p').value;$('x-go').disabled=true;say('x-m','Un momento…',true);
  try{if(alta){await accesos({action:'alta',email,password,code:$('x-c').value});mode(false)}
    const{error}=await sb.auth.signInWithPassword({email,password});
    if(error)throw Error(error.code==='invalid_credentials'?'El correo o la contraseña no son correctos.':error.status===429?'Demasiados intentos. Espera un momento.':'No se ha podido entrar. Revisa la conexión.');
    $('x-p').value='';say('x-m','');enter()}
  catch(x){say('x-m',x.message)}$('x-go').disabled=false};
sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&inside)location.reload()});
sb.auth.getSession().then(({data})=>{if(data?.session)enter();else{$('login').hidden=false;const a=sessionStorage.getItem('aviso');if(a){say('x-m',a);sessionStorage.removeItem('aviso')}}});
}
