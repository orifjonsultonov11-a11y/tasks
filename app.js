/* Мои задачи — вся логика. ES5-стиль, IIFE, без фреймворков и сборки. */
(function(){
'use strict';
var APP_VERSION='3.1';

var TOUCH=window.matchMedia&&matchMedia('(pointer:coarse)').matches;
var IOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
var STANDALONE=navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
var D=null,idb=null,saveT=null,DESK=false;
var UI={tab:'today',view:null,ed:null,edNew:false,sheet:null,q:'',boardCat:'',arm:null,upd:null,focusSel:null,restore:null,lastDay:null,bx:0,d:{}};
var REPO='https://github.com/orifjonsultonov11-a11y/tasks/blob/main/worker/worker.js';

/* версия для компьютера: окно от 1024 px — боковое меню, широкие экраны, перетаскивание, клавиши */
// WIDE — окно от 1800 px (большой монитор): «Сегодня» в три колонки, на доске и в матрице карточки сеткой
var WIDE=false;
function deskCheck(){var d=window.innerWidth>=1024,w=window.innerWidth>=1800;if(d!==DESK||w!==WIDE){DESK=d;WIDE=w;document.documentElement.classList.toggle('desk',d);document.documentElement.classList.toggle('wide',w);if(D)render()}}

/* ================= утилиты ================= */
function $(s){return document.querySelector(s)}
function vcmp(a,b){a=String(a).split('.');b=String(b).split('.');for(var i=0;i<Math.max(a.length,b.length);i++){var x=+(a[i]||0),y=+(b[i]||0);if(x!==y)return x-y}return 0}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function pad(n){return(n<10?'0':'')+n}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function pd(s){var a=s.split('-');return new Date(+a[0],+a[1]-1,+a[2])}
function today(){return ymd(new Date())}
function addDays(s,n){var d=pd(s);d.setDate(d.getDate()+n);return ymd(d)}
function addMonths(s,n){var d=pd(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);var last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return ymd(d)}
function dd(a,b){return Math.round((pd(b)-pd(a))/864e5)}
function nowHM(){var d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())}
var MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
var WD=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
function fdate(s){var k=dd(today(),s),d=pd(s);if(k===0)return'сегодня';if(k===1)return'завтра';if(k===-1)return'вчера';if(k===2)return'послезавтра';if(k>2&&k<7)return WD[d.getDay()];return d.getDate()+' '+MON[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'')}
function fdt(s){return fdate(s.slice(0,10))+', '+s.slice(11,16)}
function plural(n,a,b,c){var m=n%10,h=n%100;return n+' '+(m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c)}
function isTyping(){var a=document.activeElement;return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')}

/* ================= иконки (контуры Lucide, ISC) ================= */
var ICON={
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  kanban:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
  sliders:'<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  list:'<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8M13 12h8M13 18h8"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  right:'<path d="m9 18 6-6-6-6"/>',
  left:'<path d="m15 18-6-6 6-6"/>',
  arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  tag:'<path d="M12.59 2.59A2 2 0 0 0 11.17 2H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.42l8.7 8.7a2.43 2.43 0 0 0 3.42 0l6.58-6.58a2.43 2.43 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  save:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  phone:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'
};
function ic(n){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICON[n]||'')+'</svg>'}

/* ================= модель ================= */
// Квадранты матрицы Эйзенхауэра: 1 — важно и срочно, 2 — важно, не срочно, 3 — срочно, не важно, 4 — ни то ни другое.
var Q={1:{n:'Важно и срочно',a:'Сделать сейчас'},2:{n:'Важно, не срочно',a:'Запланировать'},3:{n:'Срочно, не важно',a:'Быстро разделаться'},4:{n:'Не важно, не срочно',a:'Потом или убрать'}};
var ST={todo:'To Do',doing:'В работе',done:'Готово'};
var REP={d:'каждый день',wd:'по будням',w:'каждую неделю',m:'каждый месяц'};
var DAYS={all:'все дни',wd:'будни',we:'выходные'};

function fresh(){return{v:1,tasks:[],
  cats:[{id:'c-home',name:'Дом',color:1},{id:'c-work',name:'Работа',color:2},{id:'c-study',name:'Учёба',color:3},{id:'c-proj',name:'Проекты',color:7}],
  places:[{id:'p-home',name:'Дом'},{id:'p-work',name:'Работа'}],
  set:{wip:3,focus:3,stale:{1:1,2:7,3:2,4:14}},lastBackup:null,del:{},mt:{}}}
function norm(d){
  var f=fresh();if(!d||typeof d!=='object')return f;
  if(!Array.isArray(d.tasks))d.tasks=[];
  if(!Array.isArray(d.cats))d.cats=f.cats;
  if(!Array.isArray(d.places))d.places=f.places;
  d.set=d.set||{};for(var k in f.set)if(d.set[k]==null)d.set[k]=f.set[k];
  for(var q=1;q<=4;q++)if(!d.set.stale[q])d.set.stale[q]=f.set.stale[q];
  if(!d.del||typeof d.del!=='object')d.del={};
  if(!d.mt||typeof d.mt!=='object')d.mt={};
  d.tasks.forEach(function(t){if(!Array.isArray(t.subs))t.subs=[];if(!t.st)t.st='todo';if(!t.cr)t.cr=Date.now();if(!t.mv)t.mv=t.cr});
  return d}
function newTask(o){var n=Date.now(),t={id:uid(),title:'',note:'',cat:null,q:null,st:'todo',due:null,at:null,pl:null,rep:null,subs:[],fd:null,cr:n,mv:n,done:null,nx:null};if(o)for(var k in o)if(o[k]!==undefined)t[k]=o[k];return t}
function byId(id){for(var i=0;i<D.tasks.length;i++)if(D.tasks[i].id===id)return D.tasks[i];return null}
function catOf(id){for(var i=0;i<D.cats.length;i++)if(D.cats[i].id===id)return D.cats[i];return null}
function placeOf(id){for(var i=0;i<D.places.length;i++)if(D.places[i].id===id)return D.places[i];return null}
function ccol(c){return'var(--s'+(c&&c.color||1)+')'}
function isInbox(t){return!t.q&&t.st==='todo'}
function isDone(t){return t.st==='done'}
function doingN(ex){return D.tasks.filter(function(t){return t.st==='doing'&&t.id!==(ex&&ex.id)}).length}
function ageDays(t){return Math.floor((Date.now()-(t.mv||t.cr))/864e5)}
function isStale(t){return t.st!=='done'&&!!t.q&&ageDays(t)>=(D.set.stale[t.q]||7)}
function overdue(t){return t.st!=='done'&&!!t.due&&t.due<today()}
function qcls(t){return'q'+(t.q||0)}

/* смена статуса: лимит «в работе», повтор, время движения */
function setSt(t,st,force){
  if(st===t.st)return true;
  if(st==='doing'&&!force&&doingN(t)>=D.set.wip){UI.sheet={k:'wip',id:t.id};return false}
  t.st=st;t.mv=Date.now();
  if(st==='done'){t.done=Date.now();if(t.rep)spawnNext(t)}else t.done=null;
  return true}
function nextD(s,rep){
  if(rep==='d')return addDays(s,1);if(rep==='w')return addDays(s,7);if(rep==='m')return addMonths(s,1);
  if(rep==='wd'){var x=addDays(s,1);while(pd(x).getDay()%6===0)x=addDays(x,1);return x}
  return addDays(s,1)}
function spawnNext(t){
  if(t.nx&&byId(t.nx))return;
  var n=clone(t),t0=today(),base=t.due||(t.at?t.at.slice(0,10):t0),nd=nextD(base,t.rep);
  while(nd<=t0&&base<t0)nd=nextD(nd,t.rep);
  if(nd<=t0)nd=nextD(t0,t.rep);
  n.id=uid();n.st='todo';n.done=null;n.nx=null;n.fd=null;n.cr=n.mv=Date.now();
  n.subs.forEach(function(s){s.d=false});
  if(t.due||(!t.due&&!t.at))n.due=nd;
  if(t.at)n.at=nd+t.at.slice(10);
  t.nx=n.id;D.tasks.push(n)}

/* ================= хранение ================= */
function idbOpen(){return new Promise(function(res){try{var r=indexedDB.open('tasks-app',1);r.onupgradeneeded=function(){r.result.createObjectStore('kv')};r.onsuccess=function(){res(r.result)};r.onerror=function(){res(null)};r.onblocked=function(){res(null)}}catch(e){res(null)}})}
function idbGet(k){return new Promise(function(res,rej){try{var r=idb.transaction('kv').objectStore('kv').get(k);r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}}catch(e){rej(e)}})}
function idbPut(k,v){return new Promise(function(res,rej){try{var tx=idb.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=function(){res()};tx.onerror=function(){rej(tx.error)}}catch(e){rej(e)}})}
function lsSave(d){try{localStorage.setItem('tasks-app',JSON.stringify(d))}catch(e){}}
function persist(){MUTN++;clearTimeout(saveT);saveT=setTimeout(flush,150)}
function flush(){clearTimeout(saveT);saveT=null;if(!D)return;var ch=stamp();if(ch&&syOn()){SY.dirty=true;sySave();sySoon()}if(ch)planSoon();var d=clone(D);if(idb)idbPut('state',d).catch(function(){lsSave(d)});else lsSave(d)}

/* ================= синхронизация ================= */
// Свой Cloudflare Worker (worker/worker.js). Данные шифруются на устройстве (gzip + AES-256-GCM),
// сервер хранит только шифр. Слияние по записям: у задач, категорий и мест — время изменения u,
// удалённые — надгробия D.del; настройки set — по D.mt (последний выигрывает).
// Настройки синхронизации — localStorage tasks-sync {u, k, ek, v, dirty, last, err}, не в D и не в копии.
var SY=null,SYB=false,syT=null,HS=null,MUTN=0;
try{SY=JSON.parse(localStorage.getItem('tasks-sync')||'null')}catch(e){}
function sySave(){try{if(SY)localStorage.setItem('tasks-sync',JSON.stringify(SY));else localStorage.removeItem('tasks-sync')}catch(e){}}
function syOn(){return!!(SY&&SY.ek&&SY.u&&SY.k&&D)}
var SYM=['set'];
function recH(r){return JSON.stringify(r,function(k,v){return k==='u'?undefined:v})}
function syColl(d){return[['t:',d.tasks],['c:',d.cats],['p:',d.places]]}
function hsBuild(d){var h={};syColl(d).forEach(function(p){p[1].forEach(function(r){h[p[0]+r.id]=recH(r)})});SYM.forEach(function(k){h['m:'+k]=JSON.stringify(d[k]||null)});return h}
/* отметить изменения с прошлого сохранения: u у изменённых записей, надгробия у удалённых, mt у настроек */
function stamp(){
  if(!HS){HS=hsBuild(D);return false}
  var now=Date.now(),ch=false,seen={};
  syColl(D).forEach(function(p){p[1].forEach(function(r){var k=p[0]+r.id,h=recH(r);seen[k]=1;if(HS[k]!==h){r.u=now;HS[k]=h;ch=true;delete D.del[k]}})});
  Object.keys(HS).forEach(function(k){if(k.slice(0,2)==='m:'||seen[k])return;D.del[k]=now;delete HS[k];ch=true});
  SYM.forEach(function(k){var h=JSON.stringify(D[k]||null);if(HS['m:'+k]!==h){D.mt[k]=now;HS['m:'+k]=h;ch=true}});
  var old=now-400*864e5;Object.keys(D.del).forEach(function(k){if(D.del[k]<old)delete D.del[k]});
  return ch}
function syPayload(d){return{v:1,tasks:d.tasks,cats:d.cats,places:d.places,del:d.del||{},mt:d.mt||{},set:d.set,lastBackup:d.lastBackup||null}}
function stable(v){if(Array.isArray(v))return'['+v.map(stable).join(',')+']';if(v&&typeof v==='object')return'{'+Object.keys(v).sort().filter(function(k){return v[k]!==undefined}).map(function(k){return JSON.stringify(k)+':'+stable(v[k])}).join(',')+'}';return JSON.stringify(v===undefined?null:v)}
function canon(p){var q={};Object.keys(p).forEach(function(k){q[k]=p[k]});['tasks','cats','places'].forEach(function(k){q[k]=(p[k]||[]).slice().sort(function(a,b){return a.id<b.id?-1:a.id>b.id?1:0})});return stable(q)}
function syMerge(L,R){
  var M={},del={},mt={},lm=L.mt||{},rm=R.mt||{};Object.keys(L).forEach(function(k){M[k]=L[k]});
  [L.del||{},R.del||{}].forEach(function(o){Object.keys(o).forEach(function(k){if(!del[k]||o[k]>del[k])del[k]=o[k]})});M.del=del;
  [['t:','tasks'],['c:','cats'],['p:','places']].forEach(function(p){
    var m={},order=[];(L[p[1]]||[]).forEach(function(r){m[r.id]=r;order.push(r.id)});
    (R[p[1]]||[]).forEach(function(r){var o=m[r.id];if(!o){m[r.id]=r;order.push(r.id);return}var a=o.u||0,b=r.u||0;if(b>a||(b===a&&recH(r)>recH(o)))m[r.id]=r});
    M[p[1]]=order.map(function(id){return m[id]}).filter(function(r){var d=del[p[0]+r.id];return!d||(r.u||0)>d});
  });
  Object.keys(lm).concat(Object.keys(rm)).forEach(function(k){mt[k]=Math.max(lm[k]||0,rm[k]||0)});M.mt=mt;
  if((rm.set||0)>(lm.set||0)&&R.set)M.set=R.set;
  var a=L.lastBackup||0,b=R.lastBackup||0;M.lastBackup=Math.max(a,b)||null;
  return norm(M)}
function u8b64(u){var s='';for(var i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
function b64u8(s){var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
function rnd(n){var a=new Uint8Array(n);crypto.getRandomValues(a);return a}
function syKey(){return crypto.subtle.importKey('raw',b64u8(SY.ek),'AES-GCM',false,['encrypt','decrypt'])}
async function syEnc(obj){
  var raw=new TextEncoder().encode(JSON.stringify(obj)),z=0;
  if(window.CompressionStream){raw=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());z=1}
  var iv=rnd(12),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},await syKey(),raw));
  return JSON.stringify({a:'aes-gcm',z:z,iv:u8b64(iv),ct:u8b64(ct)})}
async function syDec(blob){
  if(!blob)return null;var o=JSON.parse(blob),pt;
  try{pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64u8(o.iv)},await syKey(),b64u8(o.ct)))}catch(e){throw new Error('wrongkey')}
  if(o.z)pt=new Uint8Array(await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(pt))}
function syFetch(path,opt,cfg){cfg=cfg||SY;opt=opt||{};opt.headers=opt.headers||{};opt.headers['X-Key']=cfg.k;opt.cache='no-store';
  return fetch(cfg.u+path,opt).then(function(r){if(r.status===401)throw new Error('key');if(r.status===404)throw new Error('old');if(r.status===500)return r.json().catch(function(){return{}}).then(function(j){throw new Error(j.error==='kv'?'kv':'exc:'+(j.note||'ошибка сервера'))});if(!r.ok&&r.status!==409)throw new Error('http '+r.status);return r.json().then(function(j){j._s=r.status;return j})})}
function sySoon(ms){clearTimeout(syT);syT=setTimeout(function(){syncNow()},ms==null?3000:ms)}
function syErrText(e){var m=e&&e.message||'';return m==='key'||m==='old'||m==='wrongkey'||m==='kv'?m:m.slice(0,4)==='exc:'?'Ошибка на сервере: '+m.slice(4):!navigator.onLine?'Нет интернета':'Нет связи с сервером'}
/* подсказка, что делать при ошибке подключения: открыть адрес/ping и посмотреть ответ */
function syHelp(err,u){
  if(err==='key'||err==='wrongkey'||err==='Нет интернета')return'';
  var t=err==='kv'?'К воркеру не привязано KV-хранилище: Settings → Bindings → Add → <b>KV namespace</b> (именно KV, не D1 и не R2), имя переменной <code>DATA</code>, хранилище <code>tasks-data</code> → Deploy.':
    err==='old'?'По этому адресу отвечает не тот сервер. Проверь адрес и что код сервера вставлен и развёрнут (Deploy).':
    err.indexOf('Ошибка на сервере')===0?'Сервер работает, но упал с ошибкой: «'+esc(err.slice(19))+'». Пришли этот текст Claude.':
    'Браузер не смог прочитать ответ сервера. Открой проверку ниже: <b>{"error":"key"}</b> — сервер в порядке; <b>Hello World</b> — код не развёрнут (Edit code → вставить → Deploy); <b>Error 1101</b> — вставь код сервера заново целиком, с новой версии сервер сам напишет причину; не открывается — неверный адрес или он ещё не заработал (подожди 2–3 минуты).';
  return'<div class="card warn"><div class="wt">'+ic('alert')+esc(err==='kv'?'Нет хранилища DATA':err==='old'?'Не тот сервер':err.indexOf('Ошибка на сервере')===0?'Ошибка на сервере':err)+'</div><p class="small">'+t+'</p>'+(u?'<a class="btn sm ghost mt" style="text-decoration:none" href="'+esc(u)+'/ping" target="_blank" rel="noopener">Открыть проверку '+esc(u.replace(/^https?:\/\//,''))+'/ping</a>':'')+'</div>'}
/* одна синхронизация: версия → при изменении скачать, объединить, отправить объединённое */
async function syncNow(opt){
  opt=opt||{};if(!syOn()||SYB||!navigator.onLine)return;SYB=true;var changed=false;
  try{
    if(saveT)flush();
    var m0=MUTN,ver=await syFetch('/sync/ver');
    if(ver.v===SY.v&&!SY.dirty&&!opt.force&&!opt.overwrite){SY.last=Date.now();SY.err=null;return}
    var g=ver.v&&!opt.overwrite?await syFetch('/sync'):{v:ver.v||0,blob:null},rv=g.v||0,R=await syDec(g.blob);
    for(var tries=0;tries<4;tries++){
      var M=R?syMerge(D,R):D,P=syPayload(M);
      if(!R||canon(P)!==canon(R)){
        var res=await syFetch('/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({base:rv,blob:await syEnc(P),force:!!opt.overwrite})});
        if(res._s===409){g=await syFetch('/sync');rv=g.v||0;R=await syDec(g.blob);continue}
        rv=res.v;
      }
      if(MUTN!==m0){SY.dirty=true;sySoon(1500);break}
      if(M!==D){changed=canon(syPayload(D))!==canon(P);D=M;HS=hsBuild(D);flush();if(changed)planSoon()}
      SY.v=rv;SY.dirty=false;SY.last=Date.now();SY.err=null;break;
    }
  }catch(e){SY.err=syErrText(e)}
  finally{SYB=false;sySave();if(changed||(UI.tab==='set'&&UI.view==='sync'))softRender()}
}
/* ---------- уведомления: расписание без текстов и подписка на push ---------- */
// На сервер: id задач со временем и окна мест. Тексты показывает service worker из IndexedDB.
var PLH=null;try{PLH=localStorage.getItem('tasks-plan')}catch(e){}
var planT=null;
function buildPlan(){
  var now=Date.now(),at=[],pl={},seen={};
  D.tasks.forEach(function(t){
    if(t.st==='done')return;
    if(t.at){var ms=new Date(t.at).getTime();if(ms>now-60000)at.push({i:t.id,t:ms})}
    if(t.pl&&placeOf(t.pl.id)){var w={ev:t.pl.ev||'in',from:t.pl.from||null,to:t.pl.to||null,days:t.pl.days||'all'},k=t.pl.id+JSON.stringify(w);if(!seen[k]){seen[k]=1;(pl[t.pl.id]=pl[t.pl.id]||[]).push(w)}}
  });
  at.sort(function(a,b){return a.t-b.t});
  return{tz:new Date().getTimezoneOffset(),at:at,pl:pl}}
function planSoon(){clearTimeout(planT);planT=setTimeout(function(){planSend()},2000)}
function planSend(force){
  if(!syOn()||!navigator.onLine)return Promise.resolve();
  var p=buildPlan(),h=JSON.stringify(p);
  if(!force&&h===PLH)return Promise.resolve();
  return syFetch('/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:h}).then(function(){PLH=h;try{localStorage.setItem('tasks-plan',h)}catch(e){}}).catch(function(){})}
function pushSupported(){return'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function ub64(s){s=String(s).replace(/-/g,'+').replace(/_/g,'/');s+='==='.slice((s.length+3)%4);return b64u8(s)}
function pushState(){
  if(!pushSupported()||!syOn())return;
  navigator.serviceWorker.getRegistration().then(function(reg){return reg?reg.pushManager.getSubscription():null}).then(function(sub){
    UI.push=UI.push||{};UI.push.sub=!!sub;
    return syFetch('/push/status').then(function(j){UI.push.n=(j.subs||[]).length;UI.push.err=null}).catch(function(e){var m=syErrText(e);UI.push.err=m==='old'?'На сервере старый код — нужно обновить сервер':m})
  }).then(function(){if(UI.tab==='set'&&(UI.view==='notif'||!UI.view))softRender()}).catch(function(){})}
/* открыть задачу или место по ссылке из уведомления (#t=id, #p=id) */
function openHash(h){
  h=h||'';var m=/^#([tp])=([\w-]+)$/.exec(h);if(!m||!D)return;
  try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  if(m[1]==='t'){var t=byId(m[2]);if(t){UI.ed=clone(t);UI.edNew=false;UI.arm=null}}
  else if(placeOf(m[2])){UI.ed=null;UI.sheet={k:'place',p:m[2]}}
  render()}

/* перерисовать, не мешая вводу: если пользователь печатает или открыт редактор — после */
function softRender(){if(UI.ed||isTyping()){UI.later=true;return}render()}
/* код подключения: адрес сервера, ключ и ключ шифрования в одной строке */
function syCode(){return'TSK1:'+btoa(unescape(encodeURIComponent(JSON.stringify({u:SY.u,k:SY.k,e:SY.ek})))).replace(/=+$/,'')}
function syParse(s){s=String(s||'').trim().replace(/\s+/g,'');var m=s.match(/TSK1:([A-Za-z0-9+/]+)/);if(!m)return null;try{var o=JSON.parse(decodeURIComponent(escape(atob(m[1]+'==='.slice((m[1].length+3)%4)))));return o&&o.u&&o.k&&o.e&&/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(o.u)?o:null}catch(e){return null}}
function syUrl(s){s=String(s||'').trim().replace(/\/+$/,'');if(!s)return'';if(!/^https?:\/\//.test(s))s='https://'+s;return/^(https:\/\/[^\s/]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(s)?s:''}
function hmOf(ms){var d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())}
function syStatus(plain){
  if(!SY||!SY.ek)return'Выключена';
  var e=SY.err;if(e){var t=e==='old'?'Обнови код сервера':e==='wrongkey'?'Другой код шифрования':e==='key'?'Сервер не принял ключ':e==='kv'?'На сервере нет хранилища DATA':e;return plain?t:'<span class="neg">'+esc(t)+'</span>'}
  var s=SY.last?(ymd(new Date(SY.last))===today()?'сегодня':fdate(ymd(new Date(SY.last))))+' в '+hmOf(SY.last):'ещё не было';
  return plain?'Включена · '+s:'<span class="pos">Включена</span> · '+s}

/* ================= разбор строки ================= */
// «Купить лампочку дома после 19 #дом !важно» → место, окно времени, категория, квадрант.
var WDP=[['воскресенье','вс'],['понедельник','пн'],['вторник','вт'],['среду','среда','ср'],['четверг','чт'],['пятницу','пятница','пт'],['субботу','суббота','сб']];
function wdIdx(w){for(var i=0;i<7;i++)if(WDP[i].indexOf(w)>=0)return i;return-1}
function nextWd(i){var t0=today(),k=(i-pd(t0).getDay()+7)%7;return addDays(t0,k||7)}
function tm(w){var m=/^(\d{1,2})(?:[:.](\d{2}))?$/.exec(w||'');if(!m)return null;var h=+m[1],mi=m[2]?+m[2]:0;if(h>23||mi>59)return null;return pad(h)+':'+pad(mi)}
function monIdx(w){if(!w||w.length<3)return-1;for(var i=0;i<12;i++)if(w.slice(0,3)===MON[i].slice(0,3))return i;return-1}
function mkDate(day,mon,year){var t0=today(),y=year||+t0.slice(0,4);if(y<100)y+=2000;var d=new Date(y,mon,day);if(d.getMonth()!==mon)return null;var s=ymd(d);if(!year&&s<t0)s=ymd(new Date(y+1,mon,day));return s}
function findCat(s){s=s.toLowerCase();for(var i=0;i<D.cats.length;i++)if(D.cats[i].name.toLowerCase().indexOf(s)===0)return D.cats[i];return null}
function findPlace(s){s=s.toLowerCase();for(var i=0;i<D.places.length;i++)if(D.places[i].name.toLowerCase().indexOf(s)===0)return D.places[i];return null}
// «на работе» → «Работа», «в спортзале» → «Спортзал»: совпадают первые 4 буквы (у коротких — все)
function stemPlace(w){for(var i=0;i<D.places.length;i++){var n=D.places[i].name.toLowerCase(),k=Math.min(4,n.length);if(n.length>=3&&w.length>=k&&w.slice(0,k)===n.slice(0,k))return D.places[i]}return null}
function parse(s){
  var w=String(s||'').trim().split(/\s+/).filter(Boolean),out=[],r={q:null,imp:false,urg:false,cat:null,pl:null,date:null,time:null,from:null,to:null,rep:null,bad:[]};
  for(var i=0;i<w.length;i++){
    var raw=w[i],lw=raw.toLowerCase(),x=lw.replace(/[,.;!?]+$/,''),nx=w[i+1]?w[i+1].toLowerCase().replace(/[,;!?]+$/,'').replace(/\.$/,''):'',c,p,t,k,m;
    if(lw[0]==='#'&&lw.length>1){c=findCat(x.slice(1));if(c){r.cat=c.id;continue}r.bad.push('категории «'+x.slice(1)+'»');out.push(raw);continue}
    if(lw[0]==='@'&&lw.length>1){p=findPlace(x.slice(1));if(p){r.pl=p.id;continue}r.bad.push('места «'+x.slice(1)+'»');out.push(raw);continue}
    if(lw[0]==='!'){
      if(/^!!+$/.test(lw)){r.imp=r.urg=true;continue}
      var b=lw.slice(1).replace(/[,.;]+$/,'');
      if(/^[1-4]$/.test(b)){r.q=+b;continue}
      if(b&&'важно'.indexOf(b)===0){r.imp=true;continue}
      if(b&&'срочно'.indexOf(b)===0){r.urg=true;continue}
    }
    if(x==='сегодня'){r.date=today();continue}
    if(x==='завтра'){r.date=addDays(today(),1);continue}
    if(x==='послезавтра'){r.date=addDays(today(),2);continue}
    if(x==='дома'||x==='домой'){p=stemPlace('дом');if(p){r.pl=p.id;continue}}
    if(x==='ежедневно'){r.rep='d';continue}
    if(x==='еженедельно'){r.rep='w';continue}
    if(x==='ежемесячно'){r.rep='m';continue}
    if(/^кажд(ый|ую|ое)$/.test(x)&&nx){
      k={'день':'d','неделю':'w','месяц':'m'}[nx];
      if(k){r.rep=k;i++;continue}
      if(wdIdx(nx)>=0){r.rep='w';r.date=nextWd(wdIdx(nx));i++;continue}
    }
    if(x==='по'&&nx==='будням'){r.rep='wd';i++;continue}
    if(x==='после'||x==='с'||x==='от'){t=tm(nx);if(t){r.from=t;i++;continue}}
    if(x==='до'){t=tm(nx);if(t){r.to=t;i++;continue}}
    if(x==='в'||x==='во'||x==='на'||x==='к'){
      t=tm(nx);if(t){r.time=t;i++;continue}
      k=wdIdx(nx);if(k>=0&&x!=='на'){r.date=nextWd(k);i++;continue}
      if(x!=='к'&&nx.length>=3){p=stemPlace(nx);if(p){r.pl=p.id;i++;continue}}
    }
    if(/^\d{1,2}:\d{2}$/.test(x)){t=tm(x);if(t){r.time=t;continue}}
    m=/^(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?$/.exec(x);
    if(m){var dt=mkDate(+m[1],+m[2]-1,m[3]?+m[3]:0);if(dt){r.date=dt;continue}}
    if(/^\d{1,2}$/.test(x)&&monIdx(nx)>=0){var dt2=mkDate(+x,monIdx(nx),0);if(dt2){r.date=dt2;i++;continue}}
    out.push(raw);
  }
  if(!r.q&&(r.imp||r.urg))r.q=r.imp&&r.urg?1:r.imp?2:3;
  if(!r.cat&&r.pl){var pn=placeOf(r.pl).name.toLowerCase();for(var j=0;j<D.cats.length;j++)if(D.cats[j].name.toLowerCase()===pn){r.cat=D.cats[j].id;break}}
  r.title=out.join(' ');
  return r}
function fromParse(r){
  var o={title:r.title||'Без названия',q:r.q,cat:r.cat,rep:r.rep};
  if(r.pl){o.pl={id:r.pl,ev:'in',from:r.from||r.time||null,to:r.to||null,days:'all'};if(r.date)o.due=r.date}
  else{
    var tt=r.time||r.from;
    if(tt){var day=r.date||(tt>nowHM()?today():addDays(today(),1));o.at=day+'T'+tt;if(r.date)o.due=r.date}
    else if(r.date)o.due=r.date;
  }
  if(r.rep&&!o.due&&!o.at)o.due=today();
  return o}
function prevHtml(){
  if(!UI.q.trim())return'';
  var r=parse(UI.q),o=fromParse(r),h=[];
  if(o.q)h.push('<span class="pc qx q'+o.q+'">'+Q[o.q].n+'</span>');
  if(o.cat){var c=catOf(o.cat);h.push('<span class="pc"><i class="cdot" style="--cc:'+ccol(c)+'"></i>'+esc(c.name)+'</span>')}
  if(o.pl)h.push('<span class="pc">'+ic('pin')+esc(placeOf(o.pl.id).name)+(o.pl.from?' после '+o.pl.from:'')+(o.pl.to?' до '+o.pl.to:'')+'</span>');
  if(o.at)h.push('<span class="pc">'+ic('bell')+fdt(o.at)+'</span>');
  if(o.due&&!(o.at&&o.at.slice(0,10)===o.due))h.push('<span class="pc">'+ic('cal')+'срок '+fdate(o.due)+'</span>');
  if(o.rep)h.push('<span class="pc">'+ic('repeat')+REP[o.rep]+'</span>');
  r.bad.forEach(function(b){h.push('<span class="pc bad">нет '+esc(b)+'</span>')});
  if(!o.q)h.push('<span class="pc">'+ic('inbox')+'во «Входящие»</span>');
  return h.join('')}

/* ================= общие куски ================= */
function tmeta(t,skip){
  var a=[],c=catOf(t.cat);skip=skip||{};
  if(c&&!skip.cat)a.push('<span><i class="cdot" style="--cc:'+ccol(c)+'"></i>'+esc(c.name)+'</span>');
  if(t.due&&t.st!=='done')a.push('<span'+(overdue(t)?' class="neg"':'')+'>'+ic('cal')+(overdue(t)?'просрочено, ':'')+fdate(t.due)+'</span>');
  if(t.at&&t.st!=='done')a.push('<span>'+ic('bell')+fdt(t.at)+'</span>');
  if(t.pl){var p=placeOf(t.pl.id);if(p)a.push('<span>'+ic('pin')+esc(p.name)+(t.pl.ev==='out'?' (уход)':'')+(t.pl.from?' с '+t.pl.from:'')+(t.pl.to?' до '+t.pl.to:'')+'</span>')}
  if(t.rep)a.push('<span>'+ic('repeat')+REP[t.rep]+'</span>');
  if(t.subs.length)a.push('<span>'+ic('list')+t.subs.filter(function(s){return s.d}).length+'/'+t.subs.length+'</span>');
  if(skip.st!==true&&t.st==='doing')a.push('<span>в работе</span>');
  return a.length?'<div class="meta">'+a.join('')+'</div>':''}
function trow(t,o){
  o=o||{};
  return'<div class="task '+qcls(t)+(isDone(t)?' done':'')+'" data-act="open" data-id="'+t.id+'">'+
    (o.check?'<button class="ck'+(isDone(t)?' on':'')+'" data-act="toggleDone" data-id="'+t.id+'" aria-label="Готово">'+ic('check')+'</button>':'<span class="bar"></span>')+
    '<div class="tmid"><b>'+esc(t.title)+'</b>'+tmeta(t,o.skip)+'</div>'+(o.right||'')+'</div>'}
function addBox(){
  return'<div class="addrow"><input id="qin" class="qin" placeholder="Что нужно сделать?" value="'+esc(UI.q)+'" enterkeyhint="done" autocomplete="off" autocapitalize="sentences"><button class="btn" data-act="quickAdd">'+ic('plus')+'</button></div><div id="qprev" class="prev">'+prevHtml()+'</div>'}
function qpick(t){return'<div class="qpick">'+[1,2,3,4].map(function(q){return'<button class="qb q'+q+'" data-act="setQ" data-id="'+t.id+'" data-q="'+q+'" aria-label="'+Q[q].n+'">'+q+'</button>'}).join('')+'</div>'}
function sortTasks(a){return a.sort(function(x,y){
  if((x.st==='doing')!==(y.st==='doing'))return x.st==='doing'?-1:1;
  var dx=x.due||(x.at&&x.at.slice(0,10))||'9999',dy=y.due||(y.at&&y.at.slice(0,10))||'9999';
  if(dx!==dy)return dx<dy?-1:1;return x.cr-y.cr})}

/* ================= «Сегодня» ================= */
function viewToday(){
  var t0=today(),d=new Date(),h=d.getHours(),s='';
  s+='<h1>Сегодня</h1><div class="sub">'+WD[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()]+'</div>';
  if(!D.tasks.length){
    return s+'<div class="card"><h3>'+ic('inbox')+'Начни с «Входящих»</h3><p class="small">Выгрузи из головы всё, что висит: дела по дому, работе, учёбе, проектам. Одной строкой, без раздумий. Потом разберёшь по матрице и выберешь главное на день.</p><button class="btn block mt" data-act="tab" data-t="inbox">Записать задачи</button></div>';
  }
  var L='',R='',L2='';
  var focus=D.tasks.filter(function(t){return t.fd===t0}),fdone=focus.filter(isDone).length;
  L+='<div class="card"><div class="between"><h3>'+ic('target')+'Фокус дня</h3>'+(focus.length?'<span class="muted">'+fdone+' из '+focus.length+'</span>':'')+'</div>';
  if(!focus.length)L+='<p class="small">Выбери до '+D.set.focus+' главных задач на сегодня — и начни с них.</p><button class="btn block mt" data-act="pickFocus">Выбрать задачи</button>';
  else L+='<div class="list mt">'+focus.map(function(t){return trow(t,{check:true})}).join('')+'</div><button class="link" data-act="pickFocus">Изменить фокус</button>';
  L+='</div>';

  if(h>=18&&focus.length){
    var left=focus.filter(function(t){return!isDone(t)});
    L+='<div class="card'+(left.length?' warn':'')+'"><h3>Итог дня</h3><p class="small">'+(left.length?'Сделано '+fdone+' из '+focus.length+'. Не страшно — перенеси остальное на завтра или верни в общий список.':'Всё из фокуса сделано. Отличный день!')+'</p>'+
      (left.length?'<div class="btnrow"><button class="btn sm" data-act="carryFocus">На завтра</button><button class="btn sm ghost" data-act="dropFocus">Убрать из фокуса</button></div>':'')+'</div>';
  }

  var stale=D.tasks.filter(function(t){return isStale(t)&&t.fd!==t0}).sort(function(a,b){return a.q-b.q||ageDays(b)-ageDays(a)});
  if(stale.length){
    R+='<div class="card warn"><div class="wt">'+ic('alert')+'Зависли · '+stale.length+'</div><p class="small">Давно без движения. Реши, что с ними делать.</p>'+stale.slice(0,5).map(staleRow).join('')+(stale.length>5?'<p class="small">И ещё '+plural(stale.length-5,'задача','задачи','задач')+'.</p>':'')+'</div>';
  }

  var dl=sortTasks(D.tasks.filter(function(t){return t.st!=='done'&&t.fd!==t0&&((t.due&&t.due<=t0)||(t.at&&t.at.slice(0,10)<=t0))}));
  if(dl.length)R+='<div class="card"><h3>'+ic('cal')+'Сроки на сегодня</h3><div class="list mt">'+dl.map(function(t){return trow(t,{check:true})}).join('')+'</div></div>';

  var doing=D.tasks.filter(function(t){return t.st==='doing'&&t.fd!==t0&&dl.indexOf(t)<0});
  var R2='';
  if(doing.length)R2+='<div class="card"><div class="between"><h3>'+ic('kanban')+'В работе</h3><span class="muted">'+doingN()+' из '+D.set.wip+'</span></div><div class="list mt">'+doing.map(function(t){return trow(t,{check:true,skip:{st:true}})}).join('')+'</div></div>';

  var ib=D.tasks.filter(isInbox).length;
  if(ib)L2+='<button class="sortbtn" data-act="goSort">'+ic('inbox')+'<b>Разобрать входящие<span>'+plural(ib,'задача ждёт','задачи ждут','задач ждут')+' решения</span></b>'+ic('right')+'</button>';

  var dn=D.tasks.filter(function(t){return t.done&&ymd(new Date(t.done))===t0}).length;
  if(dn)L2+='<p class="small" style="text-align:center">Сегодня сделано: '+dn+'</p>';
  if(DESK){
    if(!R)R='<div class="card"><h3>'+ic('check')+'Ничего не горит</h3><p class="small">Нет зависших задач и сроков на сегодня.</p></div>';
    if(WIDE)return s+'<div class="cols c3"><div>'+L+'</div><div>'+R+'</div><div>'+R2+L2+'</div></div>';
    return s+'<div class="cols"><div>'+L+L2+'</div><div>'+R+R2+'</div></div>'}
  return s+L+R+R2+L2}
function staleRow(t){
  var a=ageDays(t),arm=UI.arm==='drop:'+t.id;
  return'<div class="srow"><div data-act="open" data-id="'+t.id+'"><b>'+esc(t.title)+'</b><small>'+(t.st==='doing'?'В работе':'В To Do')+' без движения '+plural(a,'день','дня','дней')+' · '+Q[t.q].n.toLowerCase()+'</small></div>'+
    '<div class="sbtn"><button data-act="stDo" data-id="'+t.id+'">'+(t.st==='doing'?'Продолжаю':'Делаю')+'</button><button data-act="stSplit" data-id="'+t.id+'">Разбить</button><button data-act="stLater" data-id="'+t.id+'">Позже</button><button class="'+(arm?'armed':'')+'" data-act="stDrop" data-id="'+t.id+'">'+(arm?'Точно?':'Выкинуть')+'</button></div></div>'}

/* ================= «Входящие» ================= */
function viewInbox(){
  var list=D.tasks.filter(isInbox).sort(function(a,b){return b.cr-a.cr}),s='';
  s+='<h1>Входящие</h1><div class="sub">Всё, что в голове, — сюда. Разберёшь потом.</div>';
  s+='<div class="card">'+addBox()+'</div>';
  s+='<details class="help"><summary>Как писать одной строкой</summary><ul>'+
    '<li><code>#дом</code> — категория</li>'+
    '<li><code>!важно</code>, <code>!срочно</code>, <code>!!</code> — и то и другое (сразу в матрицу)</li>'+
    '<li><code>дома</code>, <code>на работе</code>, <code>@место</code> — напомнить, когда придёшь</li>'+
    '<li><code>после 19</code>, <code>до 22</code> — окно времени для места</li>'+
    '<li><code>завтра в 9</code>, <code>в пятницу</code>, <code>15.12</code> — время и срок</li>'+
    '<li><code>каждый день</code>, <code>по будням</code>, <code>каждую неделю</code></li>'+
    '</ul>Пример: <code>Поменять лампочку дома после 19 #дом !важно</code><br>Голосом — кнопка микрофона на клавиатуре iPhone.</details>';
  if(!list.length)return s+'<div class="empty">Входящие пусты</div>';
  s+='<div class="legend">'+qpick({id:''}).replace(/data-act="setQ"/g,'disabled')+'<span>Нажми квадрат справа — задача уйдёт в эту часть матрицы</span></div>';
  s+='<div class="card list">'+list.map(function(t){return trow(t,{right:qpick(t)})}).join('')+'</div>';
  if(list.length>1)s+='<button class="btn block ghost" data-act="goSort">Разобрать по одной</button>';
  return s}

/* ================= «Матрица» ================= */
function viewMatrix(){
  var ib=D.tasks.filter(isInbox).length,s='<h1>Матрица</h1><div class="sub">Что важно, а что только кажется срочным</div>';
  if(ib)s+='<button class="sortbtn" data-act="goSort">'+ic('inbox')+'<b>Разобрать входящие<span>'+plural(ib,'задача','задачи','задач')+' без места в матрице</span></b>'+ic('right')+'</button>';
  s+='<div class="mx"><div></div><div class="mxh">Срочно</div><div class="mxh">Не срочно</div>'+
    '<div class="mxh mxv">Важно</div>'+cell(1)+cell(2)+'<div class="mxh mxv">Не важно</div>'+cell(3)+cell(4)+'</div>';
  s+='<p class="small" style="margin:12px 4px">Важно — приближает к твоим целям. Срочно — есть срок или последствия, если не сделать скоро. Точка ярче — задача в работе.'+(DESK?' Задачи можно перетаскивать между квадратами.':'')+'</p>';
  return s}
function cell(q){
  var list=sortTasks(D.tasks.filter(function(t){return t.q===q&&t.st!=='done'})),max=WIDE?24:DESK?12:6;
  return'<div class="cell q'+q+'" data-dropq="'+q+'"><div class="cellh"><div><b>'+Q[q].n+'</b><span>'+Q[q].a+'</span></div>'+(list.length?'<span class="cnt">'+list.length+'</span>':'')+'<button data-act="newIn" data-q="'+q+'" aria-label="Добавить">'+ic('plus')+'</button></div>'+
    '<div class="mlist">'+list.slice(0,max).map(function(t){return'<div class="mi" data-act="open" data-id="'+t.id+'"'+drag(t)+'><i class="'+(t.st==='doing'?'doing':'')+'"></i><span>'+esc(t.title)+'</span></div>'}).join('')+'</div>'+
    (list.length>max?'<button class="more" data-act="quad" data-q="'+q+'">ещё '+(list.length-max)+'</button>':'')+'</div>'}

/* ================= «Доска» ================= */
function viewBoard(){
  var cf=UI.boardCat,t0=today();
  function okc(t){return!cf||t.cat===cf}
  var todo=sortTasks(D.tasks.filter(function(t){return t.st==='todo'&&t.q&&okc(t)})).sort(function(a,b){return a.q-b.q}),
      doing=D.tasks.filter(function(t){return t.st==='doing'&&okc(t)}).sort(function(a,b){return(a.q||5)-(b.q||5)}),
      done=D.tasks.filter(function(t){return t.st==='done'&&okc(t)&&t.done&&Date.now()-t.done<14*864e5}).sort(function(a,b){return b.done-a.done});
  var s='<h1>Доска</h1><div class="sub">Цвет полоски — часть матрицы'+(DESK?' · карточки можно перетаскивать':'')+'</div>';
  s+='<div class="chips fchips"><button class="chip'+(!cf?' on':'')+'" data-act="bcat" data-v="">Все</button>'+D.cats.map(function(c){return'<button class="chip'+(cf===c.id?' on':'')+'" data-act="bcat" data-v="'+c.id+'"><i class="cdot" style="--cc:'+ccol(c)+'"></i>'+esc(c.name)+'</button>'}).join('')+'</div>';
  var full=doingN()>=D.set.wip;
  s+='<div class="board">'+
    col('To Do',todo.length,todo.map(function(t){return kcard(t,'<button class="go" data-act="mv" data-id="'+t.id+'" data-to="doing">'+ic('arrow')+'В работу</button>')}).join('')+'<button class="addc" data-act="newIn" data-st="todo">+ Задача</button>','todo')+
    col('В работе','<span class="'+(full?'full':'')+'">'+doingN()+' / '+D.set.wip+'</span>',doing.map(function(t){return kcard(t,'<button data-act="mv" data-id="'+t.id+'" data-to="todo">'+ic('left')+'To Do</button><button class="go" data-act="mv" data-id="'+t.id+'" data-to="done">'+ic('check')+'Готово</button>')}).join('')||'<div class="empty">'+(DESK?'Перетащи задачу из To Do':'Возьми задачу из To Do')+'</div>','doing')+
    col('Готово',done.length,done.map(function(t){return kcard(t,'<button data-act="mv" data-id="'+t.id+'" data-to="todo">'+ic('undo')+'Вернуть</button>')}).join('')||'<div class="empty">Пока пусто</div>','done')+
    '</div>';
  if(done.length)s+='<p class="small" style="margin:6px 4px">В «Готово» — последние 14 дней.</p>';
  return s}
function drag(t){return DESK?' draggable="true" data-drag="'+t.id+'"':''}
function col(name,cnt,body,st){return'<div class="col" data-drop="'+st+'"><div class="colh"><b>'+name+'</b>'+(typeof cnt==='number'?'<span>'+cnt+'</span>':cnt)+'</div><div class="cards">'+body+'</div></div>'}
function kcard(t,acts){
  var n=t.subs.length,k=t.subs.filter(function(x){return x.d}).length;
  return'<div class="kc '+qcls(t)+(isDone(t)?' done':'')+'" data-act="open" data-id="'+t.id+'"'+drag(t)+'><b>'+esc(t.title)+'</b>'+tmeta(t,{st:true})+(n?'<div class="prog"><i style="width:'+Math.round(k/n*100)+'%"></i></div>':'')+'<div class="kact">'+acts+'</div></div>'}

/* ================= «Настройки» ================= */
function navRow(v,title,sub,icn){return'<button class="nrow" data-act="nav" data-v="'+v+'"><span class="nic">'+ic(icn)+'</span><span class="ntx"><b>'+title+'</b><small>'+sub+'</small></span>'+ic('right')+'</button>'}
function viewSettings(){
  if(UI.view==='cats')return viewCats();
  if(UI.view==='places')return viewPlaces();
  if(UI.view==='rules')return viewRules();
  if(UI.view==='notif')return viewNotif();
  if(UI.view==='backup')return viewBackup();
  if(UI.view==='sync')return viewSync();
  var s='<h1 style="margin-bottom:16px">Настройки</h1>';
  if(UI.upd)s+='<div class="card upd"><h3>Доступно обновление · версия '+esc(UI.upd.version)+'</h3><ul>'+((UI.upd.releases&&UI.upd.releases[0]&&UI.upd.releases[0].notes)||[]).map(function(n){return'<li>'+esc(n)+'</li>'}).join('')+'</ul><button class="btn block" data-act="doUpd">Обновить</button></div>';
  if(!STANDALONE&&!IOS&&DESK)s+='<div class="card"><h3>'+ic('phone')+'Установить как приложение</h3><p class="small">В Chrome: меню ⋮ → «Сохранить и поделиться» → «Установить страницу как приложение». Откроется в своём окне, без вкладок браузера.</p></div>';
  if(IOS&&!STANDALONE)s+='<div class="card warn"><div class="wt">'+ic('phone')+'Установи на экран «Домой»</div><p class="small">Safari → «Поделиться» → «На экран „Домой“». Без этого iPhone не даст присылать напоминания и может стереть данные через неделю без открытия.</p></div>';
  s+='<div class="navgrid">';
  s+=navRow('sync','Синхронизация',syStatus(true)+(SY&&SY.ek?'':' — телефон и компьютер не связаны'),'repeat');
  s+=navRow('cats','Категории',D.cats.map(function(c){return c.name}).join(', ')||'нет','tag');
  s+=navRow('places','Места',D.places.map(function(p){return p.name}).join(', ')||'нет','pin');
  s+=navRow('rules','Правила','В работе до '+D.set.wip+' · фокус до '+D.set.focus+' · зависшие','sliders');
  s+=navRow('notif','Уведомления',UI.push&&UI.push.sub?'Включены на этом устройстве':'По времени и по месту','bell');
  s+=navRow('backup','Резервная копия',D.lastBackup?'Последняя: '+fdate(ymd(new Date(D.lastBackup))):'Ещё не сохранялась','save');
  s+='</div>';
  var arm=UI.arm==='wipe';
  s+='<button class="btn block ghost danger mt" data-act="wipe">'+(arm?'Нажми ещё раз — удалить всё':'Удалить все данные')+'</button>';
  s+='<div class="ver">Мои задачи · версия '+APP_VERSION+'</div>';
  return s}
function guideSteps(){
  return'<ol class="steps">'+
    '<li>Зайди на <b>dash.cloudflare.com</b> (бесплатный тариф, можно тот же аккаунт, что для бюджета).</li>'+
    '<li><b>Storage &amp; Databases → KV → Create</b>, имя <code>tasks-data</code>.</li>'+
    '<li><b>Workers &amp; Pages → Create → Start with Hello World</b>, имя <code>tasks</code> → <b>Deploy</b>.</li>'+
    '<li><b>Edit code</b> → удали всё → вставь код сервера (кнопка ниже) → <b>Deploy</b>.</li>'+
    '<li>У воркера: <b>Settings → Bindings → Add → KV namespace</b>: имя переменной <code>DATA</code>, хранилище <code>tasks-data</code> → <b>Deploy</b>.</li>'+
    '<li>Скопируй адрес воркера вида <code>https://tasks.имя.workers.dev</code> и вставь сюда.</li></ol>'}
function viewSync(){
  var s=backBtn()+'<h1>Синхронизация</h1><div class="sub">Одни и те же задачи на телефоне и компьютере</div>',on=SY&&SY.ek;
  s+='<div class="card"><p class="small" style="margin-top:0">Изменения с обоих устройств объединяются: добавленное на одном появляется на другом, удалённое удаляется. Если одну задачу изменили на двух устройствах, остаётся последняя правка.</p><p class="small">Данные лежат на <b>твоём</b> сервере Cloudflare <b>в зашифрованном виде</b>: ключ шифрования есть только на твоих устройствах, сервер и Cloudflare прочитать задачи не могут.</p></div>';
  if(on){
    var e=SY.err;
    if(e)s+=syHelp(e,SY.u);
    if(e==='wrongkey')s+='<div class="card warn"><div class="wt">На сервере данные с другим кодом</div><p class="small">Их зашифровали другим кодом подключения. Подключи это устройство кодом с того устройства, где синхронизация включена первой, или начни заново — тогда данные на сервере заменятся данными этого устройства.</p><button class="btn sm mt'+(UI.arm==='syover'?' danger':'')+'" data-act="syOver">'+(UI.arm==='syover'?'Точно заменить?':'Начать заново с этого устройства')+'</button></div>';
    if(e==='key')s+='<div class="card warn"><div class="wt">Сервер не принял ключ</div><p class="small">У этого сервера уже другой ключ. Подключи устройство кодом с первого устройства.</p></div>';
    s+='<div class="card"><div class="srule"><span>Состояние</span><b style="font-weight:600">'+syStatus()+'</b></div><div class="srule"><span>Сервер</span><small style="max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(SY.u.replace(/^https?:\/\//,''))+'</small></div><button class="btn block mt" data-act="syNow"'+(SYB?' disabled':'')+'>'+(SYB?'Синхронизирую…':'Синхронизировать сейчас')+'</button></div>';
    s+='<div class="card"><h3>Подключить другое устройство</h3><p class="small">На другом устройстве: «Настройки» → «Синхронизация» → «Подключить по коду» — и вставь этот код. Удобно переслать себе в «Избранное» Telegram, а потом удалить сообщение.</p>'+
      (UI.syShow?'<div class="codebox mt">'+esc(syCode())+'</div><button class="btn block mt" data-act="syCopy">Скопировать код</button>':'<button class="btn ghost block mt" data-act="syShow">Показать код</button>')+
      '<p class="small">Код — это ключ к твоим задачам. Никому его не показывай.</p></div>';
    s+='<button class="btn block ghost danger" data-act="syOff">'+(UI.arm==='syoff'?'Точно выключить? Нажми ещё раз':'Выключить на этом устройстве')+'</button><p class="small" style="margin:6px 4px">Задачи на этом устройстве останутся, просто перестанут обмениваться.</p>';
    return s}
  if(UI.syErr)s+=UI.syErr.m==='key'?'<div class="card warn"><div class="wt">'+ic('alert')+'У сервера уже другой ключ</div><p class="small">Сервер уже подключён к другому устройству. Подключи это устройство по коду с того устройства.</p></div>':syHelp(UI.syErr.m,UI.syErr.u);
  s+='<div class="card"><h3>Уже включено на другом устройстве?</h3><p class="small">Там «Показать код» → «Скопировать», здесь вставь. Задачи этого устройства объединятся с теми.</p><textarea class="note mt" data-k="sycode" rows="3" placeholder="TSK1:…" autocomplete="off" spellcheck="false">'+esc(UI.d.sycode||'')+'</textarea><button class="btn block mt" data-act="syJoin">Подключить по коду</button></div>';
  s+='<div class="card"><h3>Первое устройство: свой сервер</h3><p class="small">Один раз, минут 5. Удобнее делать на компьютере.</p>'+guideSteps()+
    '<button class="btn ghost block mt" data-act="copyWorker">Скопировать код сервера</button>'+
    '<input class="fin mt" style="width:100%" data-k="syurl" placeholder="https://tasks.имя.workers.dev" value="'+esc(UI.d.syurl||'')+'" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url">'+
    '<button class="btn block mt" data-act="syStart"'+(UI.syBusy?' disabled':'')+'>'+(UI.syBusy?'Проверяю сервер…':'Включить синхронизацию')+'</button></div>';
  return s}
function backBtn(){return'<button class="back" data-act="back">'+ic('left')+'Настройки</button>'}
function viewCats(){
  var s=backBtn()+'<h1>Категории</h1><div class="sub">В строке ввода — через <b>#</b>: #дом, #раб</div><div class="card">';
  s+=D.cats.map(function(c){var arm=UI.arm==='cat:'+c.id;return'<div class="erow"><button class="cbtn" style="--cc:'+ccol(c)+'" data-act="catColor" data-id="'+c.id+'" aria-label="Цвет"></button><input class="fin" data-cn="'+c.id+'" value="'+esc(c.name)+'"><button class="x'+(arm?' neg':'')+'" data-act="catDel" data-id="'+c.id+'" aria-label="Удалить">'+(arm?'Да?':ic('trash'))+'</button></div>'}).join('');
  s+='<div class="erow"><input class="fin" id="newcat" placeholder="Новая категория"><button class="btn sm" data-act="catAdd">Добавить</button></div></div>';
  s+='<p class="small" style="margin:0 4px">Цвет меняется нажатием на кружок. Удалённая категория снимается с задач, сами задачи остаются.</p>';
  return s}
function viewPlaces(){
  var s=backBtn()+'<h1>Места</h1><div class="sub">Где напоминать о задачах</div><div class="card">';
  s+=D.places.map(function(p){var arm=UI.arm==='pl:'+p.id,n=D.tasks.filter(function(t){return t.pl&&t.pl.id===p.id&&t.st!=='done'}).length;return'<div class="erow"><span class="nic" style="width:30px;display:grid;place-items:center;color:var(--muted)">'+ic('pin')+'</span><input class="fin" data-pn="'+p.id+'" value="'+esc(p.name)+'"><small class="muted">'+(n||'')+'</small><button class="x'+(arm?' neg':'')+'" data-act="placeDel" data-id="'+p.id+'" aria-label="Удалить">'+(arm?'Да?':ic('trash'))+'</button></div>'}).join('');
  s+='<div class="erow"><input class="fin" id="newplace" placeholder="Например: Спортзал, Дача, Офис"><button class="btn sm" data-act="placeAdd">Добавить</button></div></div>';
  s+=viewSignals();
  s+='<p class="small" style="margin:0 4px">В строке ввода: «дома», «на работе», «в спортзале» или <b>@</b>название.</p>';
  return s}
/* сигналы «пришёл / ушёл» из «Команд» iPhone (шаг 1 напоминаний по месту: проверка, что сигнал доходит) */
function locLink(p,e){return SY.u+'/at/'+encodeURIComponent(SY.k)+'/'+p.id+'/'+e}
function locLoad(){
  if(!syOn())return;UI.locBusy=true;
  syFetch('/loc').then(function(j){UI.loc={cur:j.cur,log:j.log||[],t:Date.now()};UI.locErr=null}).catch(function(e){UI.locErr=syErrText(e)})
    .then(function(){UI.locBusy=false;if(UI.tab==='set'&&UI.view==='places')softRender()})}
function whenTxt(t){var d=ymd(new Date(t));return(d===today()?'сегодня':fdate(d))+' в '+hmOf(t)}
function viewSignals(){
  var s='<div class="card"><h3>'+ic('repeat')+'Сигналы из «Команд»</h3>';
  if(!syOn())return s+'<p class="small">Ссылки для «Команд» ведут на твой сервер — сначала включи синхронизацию.</p><button class="btn block ghost mt" data-act="nav" data-v="sync">Открыть «Синхронизацию»</button></div>';
  if(UI.locErr==='old')return s+'<p class="small">На сервере старый код — в нём нет приёма сигналов. Скопируй код сервера → Cloudflare → воркер → Edit code → выдели всё и вставь → Deploy.</p><button class="btn block mt" data-act="copyWorker">Скопировать код сервера</button><button class="btn block ghost mt" data-act="locRefresh">Проверить снова</button></div>';
  var L=UI.loc,cur=L&&L.cur,last=function(pid,e){var r=null;(L&&L.log||[]).forEach(function(x){if(x.p===pid&&x.e===e)r=x});return r};
  if(L){var cp=cur&&placeOf(cur.p);s+='<p class="small">'+(cur?'Последний сигнал: <b>'+(cur.e==='in'?'пришёл':'ушёл')+' — '+esc(cp?cp.name:cur.p)+'</b>, '+whenTxt(cur.t):'Сигналов ещё не было. Настрой автоматизации ниже и выйди из дома или зайди в него.')+'</p>'}
  else s+='<p class="small">'+(UI.locErr?'<span class="neg">'+esc(UI.locErr)+'</span>':'Загружаю…')+'</p>';
  s+=D.places.map(function(p){
    var a=last(p.id,'in'),b=last(p.id,'out');
    return'<div class="sig"><div class="between"><b>'+esc(p.name)+'</b><small class="muted">'+(a||b?'':'нет сигналов')+'</small></div>'+
      (a||b?'<div class="sigt"><span>'+ic('arrow')+'пришёл: '+(a?whenTxt(a.t):'—')+'</span><span>'+ic('undo')+'ушёл: '+(b?whenTxt(b.t):'—')+'</span></div>':'')+
      '<div class="btnrow"><button class="btn sm ghost" data-act="locCopy" data-id="'+p.id+'" data-e="in">Ссылка «Пришёл»</button><button class="btn sm ghost" data-act="locCopy" data-id="'+p.id+'" data-e="out">Ссылка «Ушёл»</button></div></div>'}).join('');
  s+='<button class="btn block mt" data-act="locRefresh"'+(UI.locBusy?' disabled':'')+'>'+(UI.locBusy?'Проверяю…':'Обновить')+'</button></div>';
  s+='<div class="card"><h3>'+ic('phone')+'Настройка в «Командах»</h3><ol class="steps">'+
    '<li>«Команды» → <b>Автоматизация</b> → «+» → <b>Прибытие</b>. Выбери адрес на карте, радиус 100–200 м.</li>'+
    '<li>Включи <b>«Запускать сразу»</b>, чтобы iPhone не спрашивал подтверждение.</li>'+
    '<li>Добавь действие <b>«Получить содержимое URL»</b> и вставь ссылку «Пришёл» этого места (кнопка выше).</li>'+
    '<li>Так же — автоматизация <b>Уход</b> со ссылкой «Ушёл».</li>'+
    '<li>Выйди из дома и вернись, потом нажми «Обновить»: здесь появится время сигнала.</li></ol>'+
    '<p class="small">Ссылка — это ключ к серверу: по ней можно только отметить «пришёл/ушёл», задачи по ней не видны. Никому её не показывай. Уведомления включаются в «Настройки → Уведомления».</p></div>';
  return s}
function stepper(key,val,q){return'<div class="step"><button data-act="num" data-k="'+key+'"'+(q?' data-q="'+q+'"':'')+' data-d="-1">−</button><b>'+val+'</b><button data-act="num" data-k="'+key+'"'+(q?' data-q="'+q+'"':'')+' data-d="1">+</button></div>'}
function viewRules(){
  var s=backBtn()+'<h1>Правила</h1><div class="sub">Чтобы начатое доводилось до конца</div>';
  s+='<div class="card"><div class="srule"><div>В работе одновременно<small>Новую задачу можно взять, только закончив или отложив одну</small></div>'+stepper('wip',D.set.wip)+'</div>';
  s+='<div class="srule"><div>Фокус дня — до<small>Сколько главных задач выбирать утром</small></div>'+stepper('focus',D.set.focus)+'</div></div>';
  s+='<div class="card"><h3>'+ic('alert')+'Когда задача зависла</h3><p class="small">Сколько дней без движения (смена статуса, отмеченный шаг), прежде чем «Сегодня» спросит, что с ней делать.</p>';
  for(var q=1;q<=4;q++)s+='<div class="srule q'+q+'"><div><b style="color:var(--qc)">'+Q[q].n+'</b><small>'+plural(D.set.stale[q],'день','дня','дней')+'</small></div>'+stepper('stale',D.set.stale[q],q)+'</div>';
  return s+'</div>'}
function viewNotif(){
  var s=backBtn()+'<h1>Уведомления</h1><div class="sub">По времени и по месту</div>',P=UI.push||{},pl=buildPlan(),np=Object.keys(pl.pl).length;
  if(!syOn())return s+'<div class="card"><h3>'+ic('bell')+'Нужна синхронизация</h3><p class="small">Уведомления присылает твой сервер Cloudflare — тот же, что для синхронизации. Сначала включи её.</p><button class="btn block mt" data-act="nav" data-v="sync">Открыть «Синхронизацию»</button></div>';
  if(IOS&&!STANDALONE)return s+'<div class="card warn"><div class="wt">'+ic('phone')+'Открой приложение с экрана «Домой»</div><p class="small">В Safari уведомления не работают. «Поделиться» → «На экран „Домой“», затем запусти приложение с иконки и вернись сюда.</p></div>';
  if(!pushSupported())return s+'<div class="card warn"><div class="wt">Этот браузер не умеет push-уведомления</div><p class="small">На iPhone нужна iOS 16.4 или новее, на компьютере — Chrome или Edge.</p></div>';
  var perm=Notification.permission;
  s+='<div class="card"><div class="srule"><span>На этом устройстве</span><b style="font-weight:600">'+(P.sub?'<span class="pos">Включены</span>':perm==='denied'?'<span class="neg">Запрещены</span>':'Выключены')+'</b></div>'+
    '<div class="srule"><span>Устройств с уведомлениями</span><b style="font-weight:600">'+(P.n==null?'…':P.n)+'</b></div>'+
    '<div class="srule"><span>Запланировано</span><small>'+plural(pl.at.length,'по времени','по времени','по времени')+' · '+plural(np,'место','места','мест')+'</small></div>';
  if(perm==='denied')s+='<p class="small neg">Уведомления запрещены. '+(IOS?'Настройки iPhone → Уведомления → «Задачи» → Допуск уведомлений.':'Нажми на значок слева от адреса → Уведомления → Разрешить.')+' Потом вернись сюда.</p>';
  if(!P.sub)s+='<button class="btn block mt" data-act="pushOn"'+(UI.pushBusy||perm==='denied'?' disabled':'')+'>'+(UI.pushBusy?'Включаю…':'Включить уведомления')+'</button>';
  else s+='<button class="btn block mt" data-act="pushTest"'+(UI.pushBusy?' disabled':'')+'>Прислать тестовое</button><button class="btn block ghost danger mt" data-act="pushOff">Выключить на этом устройстве</button>';
  if(P.err)s+='<p class="small neg">'+esc(P.err)+'</p>';
  s+='</div>';
  s+='<div class="card"><h3>'+ic('clock')+'По времени</h3><p class="small">В задаче — «Напомнить во время» или в строке ввода «завтра в 9». В нужную минуту сервер присылает push, текст задачи телефон берёт из своей памяти. У повторяющихся следующее время ставится само.</p></div>';
  s+='<div class="card"><h3>'+ic('pin')+'По месту</h3><p class="small">В задаче — «Напомнить в месте» или «дома после 19». Сигналы «пришёл/ушёл» присылают автоматизации «Команд» — настройка в «Местах». Пришёл раньше окна и не ушёл — напомнит в начале окна.</p><button class="btn block ghost mt" data-act="nav" data-v="places">Открыть «Места»</button></div>';
  s+='<p class="small" style="margin:0 4px">На сервер уходят только номера задач, время и окна мест — без текстов.</p>';
  return s}
function viewBackup(){
  var s=backBtn()+'<h1>Резервная копия</h1><div class="sub">Данные хранятся только на этом телефоне</div>';
  s+='<div class="card"><p class="small" style="margin-top:0">Файл со всеми задачами, категориями и местами. Сохрани его в «Файлы» или отправь себе.</p><button class="btn block mt" data-act="exportB">'+ic('save')+'Сохранить копию</button><button class="btn block ghost mt" data-act="importB">Восстановить из файла</button></div>';
  if(UI.restore){var r=UI.restore;s+='<div class="card warn"><div class="wt">Заменить данные?</div><p class="small">Сейчас: '+plural(D.tasks.length,'задача','задачи','задач')+'. В копии от '+esc((r.exported||'').slice(0,10))+': '+plural(r.data.tasks.length,'задача','задачи','задач')+'. Текущие данные будут заменены.</p><div class="btnrow"><button class="btn sm" data-act="restoreGo">Заменить</button><button class="btn sm ghost" data-act="restoreNo">Отмена</button></div></div>'}
  return s}

/* ================= оверлеи ================= */
function viewEditor(){
  var t=UI.ed,real=byId(t.id),s='';
  s+='<div class="sheet-bg" data-act="closeOv"></div><div class="sheet"><div class="grab"></div>';
  s+='<div class="shead"><button class="tbtn" data-act="closeOv">Отмена</button><b>'+(UI.edNew?'Новая задача':'Задача')+'</b><button class="tbtn strong" data-act="saveEd">Сохранить</button></div>';
  s+='<textarea class="tin" data-e="title" rows="2" placeholder="Что нужно сделать?">'+esc(t.title)+'</textarea>';
  s+='<div class="sec"><div class="lbl">Матрица'+(t.q?'<button data-act="edQ" data-q="0">в «Входящие»</button>':'<span>не разобрано</span>')+'</div><div class="qsel">'+[1,2,3,4].map(function(q){return'<button class="q'+q+(t.q===q?' on':'')+'" data-act="edQ" data-q="'+q+'"><b>'+Q[q].n+'</b><span>'+Q[q].a+'</span></button>'}).join('')+'</div></div>';
  s+='<div class="sec"><div class="lbl">Статус</div><div class="seg">'+['todo','doing','done'].map(function(k){return'<button class="'+(t.st===k?'on':'')+'" data-act="edSt" data-v="'+k+'">'+ST[k]+'</button>'}).join('')+'</div></div>';
  s+='<div class="sec"><div class="lbl">Категория</div><div class="chips">'+D.cats.map(function(c){return'<button class="chip'+(t.cat===c.id?' on':'')+'" data-act="edCat" data-v="'+c.id+'"><i class="cdot" style="--cc:'+ccol(c)+'"></i>'+esc(c.name)+'</button>'}).join('')+'</div></div>';
  var k=t.subs.filter(function(x){return x.d}).length;
  s+='<div class="sec subs"><div class="lbl">Шаги'+(t.subs.length?'<span>'+k+' из '+t.subs.length+'</span>':'')+'</div>'+
    t.subs.map(function(x,i){return'<div class="srow2"><button class="ck sq'+(x.d?' on':'')+'" data-act="subTog" data-i="'+i+'">'+ic('check')+'</button><input data-sub="'+i+'" value="'+esc(x.t)+'"><button class="x" data-act="subDel" data-i="'+i+'" aria-label="Удалить шаг">'+ic('x')+'</button></div>'}).join('')+
    '<div class="srow2"><span class="ck sq" style="opacity:.35"></span><input id="newsub" placeholder="'+(t.subs.length?'Ещё шаг':'Разбей на маленькие шаги')+'" enterkeyhint="done"><button class="x" data-act="subAdd" aria-label="Добавить шаг">'+ic('plus')+'</button></div></div>';
  s+='<div class="sec"><div class="lbl">Срок'+(t.due?'<button data-act="edClr" data-f="due">убрать</button>':'')+'</div><input class="fin" type="date" data-e="due" value="'+(t.due||'')+'"></div>';
  s+='<div class="sec"><div class="lbl">Напомнить во время'+(t.at?'<button data-act="edClr" data-f="at">убрать</button>':'')+'</div><input class="fin" type="datetime-local" data-e="at" value="'+(t.at||'')+'"></div>';
  s+='<div class="sec"><div class="lbl">Напомнить в месте'+(t.pl?'<button data-act="edPl" data-v="">убрать</button>':'')+'</div><div class="chips">'+D.places.map(function(p){return'<button class="chip'+(t.pl&&t.pl.id===p.id?' on':'')+'" data-act="edPl" data-v="'+p.id+'">'+ic('pin')+esc(p.name)+'</button>'}).join('')+(D.places.length?'':'<span class="small">Добавь места в настройках</span>')+'</div>';
  if(t.pl){
    s+='<div class="seg mt">'+[['in','Когда приду'],['out','Когда уйду']].map(function(e){return'<button class="'+(t.pl.ev===e[0]?'on':'')+'" data-act="edPlEv" data-v="'+e[0]+'">'+e[1]+'</button>'}).join('')+'</div>';
    s+='<div class="frow mt"><span class="muted">с</span><input class="fin" type="time" data-pe="from" value="'+(t.pl.from||'')+'"><span class="muted">до</span><input class="fin" type="time" data-pe="to" value="'+(t.pl.to||'')+'"></div>';
    s+='<div class="seg mt">'+['all','wd','we'].map(function(e){return'<button class="'+(t.pl.days===e?'on':'')+'" data-act="edPlDays" data-v="'+e+'">'+DAYS[e]+'</button>'}).join('')+'</div>';
    s+='<p class="small">Пусто — в любое время. «С 19:00»: если придёшь раньше и не уйдёшь, напомнит в 19:00.</p>';
  }
  s+='</div>';
  s+='<div class="sec"><div class="lbl">Повтор</div><div class="seg">'+[['','Нет'],['d','День'],['wd','Будни'],['w','Неделя'],['m','Месяц']].map(function(e){return'<button class="'+((t.rep||'')===e[0]?'on':'')+'" data-act="edRep" data-v="'+e[0]+'">'+e[1]+'</button>'}).join('')+'</div>'+(t.rep?'<p class="small">Когда отметишь «Готово», появится следующая — '+REP[t.rep]+'.</p>':'')+'</div>';
  s+='<div class="tg"><span>В фокусе сегодня</span><button class="sw'+(t.fd===today()?' on':'')+'" data-act="edFocus" aria-label="В фокусе сегодня"></button></div>';
  s+='<div class="sec"><div class="lbl">Заметка</div><textarea class="note" data-e="note" rows="3" placeholder="Подробности, ссылки">'+esc(t.note)+'</textarea></div>';
  if(real){var arm=UI.arm==='del:'+t.id;s+='<button class="btn block ghost danger mt" data-act="delEd">'+(arm?'Нажми ещё раз — удалить':'Удалить задачу')+'</button>'}
  return s+'</div>'}
function sheetWrap(title,body,close){return'<div class="sheet-bg" data-act="closeOv"></div><div class="sheet"><div class="grab"></div><div class="shead"><b>'+title+'</b><button class="tbtn strong" data-act="closeOv">'+(close||'Готово')+'</button></div>'+body+'</div>'}
function viewSheet(){
  var sh=UI.sheet,t0=today();
  if(sh.k==='add'){
    return sheetWrap('Новая задача',addBox()+'<div class="btnrow"><button class="btn sm ghost" data-act="addMore">Подробнее…</button></div>'+(sh.added&&sh.added.length?'<div class="added">'+sh.added.slice(-5).map(function(x){return'<div>'+ic('check')+esc(x)+'</div>'}).join('')+'</div>':''))}
  if(sh.k==='wip'){
    var t=byId(sh.id),doing=D.tasks.filter(function(x){return x.st==='doing'});
    if(!t)return'';
    return sheetWrap('В работе уже '+doing.length+' из '+D.set.wip,'<p class="small" style="margin-top:0">Чтобы взять «'+esc(t.title)+'», закончи или отложи одну из начатых. Так задачи не зависают на середине.</p><div class="list mt">'+doing.map(function(x){return trow(x,{skip:{st:true},right:'<div class="kact" style="margin:0"><button data-act="wipOut" data-id="'+x.id+'" data-to="todo">В To Do</button><button class="go" data-act="wipOut" data-id="'+x.id+'" data-to="done">Готово</button></div>'})}).join('')+'</div>','Отмена')}
  if(sh.k==='focus'){
    var fc=D.tasks.filter(function(x){return x.fd===t0}).length,cand=D.tasks.filter(function(x){return x.st!=='done'||x.fd===t0}).sort(function(a,b){return rank(a)-rank(b)||(a.cr-b.cr)}).slice(0,40);
    return sheetWrap('Фокус дня · '+fc+' из '+D.set.focus,'<p class="small" style="margin-top:0">Сверху — то, что в работе, важно и срочно или со сроком сегодня.</p><div class="list mt">'+(cand.map(function(x){var on=x.fd===t0;return'<div class="task '+qcls(x)+'" data-act="fpick" data-id="'+x.id+'"><span class="ck'+(on?' on':'')+'">'+ic('check')+'</span><div class="tmid"><b>'+esc(x.title)+'</b>'+tmeta(x)+'</div></div>'}).join('')||'<div class="empty">Нет задач — добавь во «Входящие»</div>')+'</div>')}
  if(sh.k==='sort'){
    var list=D.tasks.filter(isInbox).sort(function(a,b){return a.cr-b.cr});
    if(!list.length)return'';
    var i=Math.min(sh.i||0,list.length-1),x=list[i];
    return sheetWrap('Разбор · '+(i+1)+' из '+list.length,'<div class="sortq">'+esc(x.title)+'</div>'+tmeta(x)+
      '<p class="sorthint">Важно — приближает к твоим целям. Срочно — есть срок или последствия, если не сделать скоро.</p>'+
      '<div class="qsel qbig">'+[1,2,3,4].map(function(q){return'<button class="q'+q+'" data-act="sortQ" data-id="'+x.id+'" data-q="'+q+'"><b>'+Q[q].n+'</b><span>'+Q[q].a+'</span></button>'}).join('')+'</div>'+
      '<div class="btnrow"><button class="btn sm ghost" data-act="sortSkip">Пропустить</button><button class="btn sm ghost" data-act="open" data-id="'+x.id+'">Изменить</button><button class="btn sm ghost danger" data-act="sortDel" data-id="'+x.id+'">Удалить</button></div>','Закрыть')}
  if(sh.k==='place'){
    var pp=placeOf(sh.p),pls=sortTasks(D.tasks.filter(function(x){return x.pl&&x.pl.id===sh.p&&x.st!=='done'}));
    if(!pp)return'';
    return sheetWrap(esc(pp.name),'<div class="list">'+(pls.map(function(x){return trow(x,{check:true})}).join('')||'<div class="empty">Нет задач для этого места</div>')+'</div>')}
  if(sh.k==='quad'){
    var ql=sortTasks(D.tasks.filter(function(x){return x.q===sh.q&&x.st!=='done'}));
    return sheetWrap(Q[sh.q].n,'<div class="list">'+ql.map(function(x){return trow(x,{check:true})}).join('')+'</div><button class="btn block ghost mt" data-act="newIn" data-q="'+sh.q+'">+ Добавить</button>')}
  return''}
function rank(t){var t0=today();if(t.fd===t0)return 0;if(t.st==='doing')return 1;if(t.q===1)return 2;if((t.due&&t.due<=t0)||(t.at&&t.at.slice(0,10)<=t0))return 3;if(t.q===2)return 4;if(t.q===3)return 5;if(!t.q)return 6;return 7}

/* ================= рендер ================= */
var TABS=[['today','Сегодня','sun'],['inbox','Входящие','inbox'],['matrix','Матрица','grid'],['board','Доска','kanban'],['set','Настройки','sliders']];
function tabbar(){
  var ib=D.tasks.filter(isInbox).length;
  return'<nav class="tabbar"><div class="brand"><img src="icon-192.png" alt="">Мои задачи</div><button class="sidebtn" data-act="fab">'+ic('plus')+'Новая задача</button><div class="sidesep"></div>'+TABS.map(function(t,i){
    var extra=t[0]==='inbox'&&ib?'<span class="badge">'+ib+'</span>':t[0]==='set'&&(UI.upd||(SY&&SY.err))?'<span class="dot"></span>':'';
    return'<button class="'+(UI.tab===t[0]?'on':'')+'" data-act="tab" data-t="'+t[0]+'">'+ic(t[2])+t[1]+extra+'<kbd>'+(i+1)+'</kbd></button>'}).join('')+
    '<div class="sidehelp">'+(SY&&SY.ek?'<div class="sync">'+ic('repeat')+'<span>'+syStatus()+'</span></div>':'')+'<b>N</b> — новая задача<br><b>/</b> — запись во «Входящие»<br><b>1–5</b> — вкладки<br><b>Esc</b> — закрыть<br><b>Ctrl+Enter</b> — сохранить<br>В разборе: <b>1–4</b> — квадрант, <b>→</b> — пропустить</div></nav>'}
function render(){
  if(!D){$('#app').innerHTML='';return}
  var b=$('.board');if(b)UI.bx=b.scrollLeft;
  var v=UI.tab==='inbox'?viewInbox():UI.tab==='matrix'?viewMatrix():UI.tab==='board'?viewBoard():UI.tab==='set'?viewSettings():viewToday();
  var fab=UI.tab==='today'||UI.tab==='matrix'||UI.tab==='board';
  $('#app').innerHTML='<div class="wrap w-'+UI.tab+(UI.tab==='set'&&UI.view?' w-sub':'')+'">'+v+'</div>'+(fab?'<button class="fab" data-act="fab" aria-label="Новая задача">'+ic('plus')+'</button>':'')+tabbar();
  b=$('.board');if(b)b.scrollLeft=UI.bx;
  renderOv(true)}
function renderOv(fromRender){
  if(!fromRender){var ib=D.tasks.filter(isInbox).length,bd=document.querySelector('.tabbar .badge');if((bd?+bd.textContent:0)!==ib)return render()}
  var ov=$('#ov'),sh=ov.querySelector('.sheet'),st=sh?sh.scrollTop:0,h='';
  if(UI.ed)h=viewEditor();else if(UI.sheet)h=viewSheet();
  if(!h&&UI.sheet)UI.sheet=null;
  var opening=!!h&&!sh;
  ov.className=opening?'anim':'';ov.innerHTML=h;
  var sh2=ov.querySelector('.sheet');if(sh2&&!opening)sh2.scrollTop=st;
  if(UI.focusSel){var f=$(UI.focusSel);UI.focusSel=null;if(f){f.focus();if(f.setSelectionRange&&f.value)try{f.setSelectionRange(f.value.length,f.value.length)}catch(e){}}}}
function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove('show')},2200)}

/* ================= действия ================= */
var A={};
A.tab=function(el){UI.tab=el.dataset.t;UI.view=null;UI.arm=null;UI.restore=null;window.scrollTo(0,0)};
A.fab=function(){UI.sheet={k:'add',added:[]};UI.focusSel='#qin';return'ov'};
A.quickAdd=function(){
  var s=UI.q.trim();if(!s){var i=$('#qin');if(i)i.focus();return false}
  var t=newTask(fromParse(parse(s)));D.tasks.push(t);UI.q='';persist();
  toast(t.q?'Добавлено: '+Q[t.q].n.toLowerCase():'Добавлено во «Входящие»');
  if(UI.sheet&&UI.sheet.k==='add'){UI.sheet.added.push(t.title)}
  UI.focusSel='#qin'};
A.addMore=function(){var r=parse(UI.q),t=newTask(fromParse(r));if(!r.title)t.title='';UI.q='';UI.sheet=null;UI.ed=t;UI.edNew=true;UI.arm=null;UI.focusSel=t.title?null:'.tin';return'ov'};
A.setQ=function(el){var t=byId(el.dataset.id);if(!t)return false;t.q=+el.dataset.q;t.mv=Date.now();persist();toast('→ '+Q[t.q].n)};
A.goSort=function(){UI.sheet={k:'sort',i:0}};
A.sortQ=function(el){var t=byId(el.dataset.id);t.q=+el.dataset.q;t.mv=Date.now();persist();if(!D.tasks.filter(isInbox).length){UI.sheet=null;toast('Входящие разобраны')}};
A.sortSkip=function(){UI.sheet.i=(UI.sheet.i||0)+1;if(UI.sheet.i>=D.tasks.filter(isInbox).length)UI.sheet.i=0;return'ov'};
A.sortDel=function(el){D.tasks=D.tasks.filter(function(t){return t.id!==el.dataset.id});persist();toast('Удалено')};
A.quad=function(el){UI.sheet={k:'quad',q:+el.dataset.q}};
A.bcat=function(el){UI.boardCat=el.dataset.v};
A.mv=function(el){var t=byId(el.dataset.id),to=el.dataset.to;if(!t)return false;if(setSt(t,to)){persist();if(to==='done')toast(t.rep?'Готово. Следующая — '+REP[t.rep]:'Готово!')}};
A.wipOut=function(el){var x=byId(el.dataset.id),t=byId(UI.sheet.id);setSt(x,el.dataset.to,true);if(t&&doingN(t)<D.set.wip){setSt(t,'doing',true);UI.sheet=null;toast('«'+t.title+'» — в работе')}persist()};
A.toggleDone=function(el){var t=byId(el.dataset.id);if(!t)return false;setSt(t,isDone(t)?'todo':'done',true);persist();if(isDone(t))toast(t.rep?'Готово. Следующая — '+REP[t.rep]:'Готово!')};
A.pickFocus=function(){UI.sheet={k:'focus'}};
A.fpick=function(el){var t=byId(el.dataset.id),t0=today();if(t.fd===t0){t.fd=null}else{if(D.tasks.filter(function(x){return x.fd===t0}).length>=D.set.focus){toast('Не больше '+D.set.focus+' — в этом смысл фокуса');return false}t.fd=t0}persist()};
A.carryFocus=function(){var t0=today(),n=0;D.tasks.forEach(function(t){if(t.fd===t0&&!isDone(t)){t.fd=addDays(t0,1);n++}});persist();toast(plural(n,'задача перенесена','задачи перенесены','задач перенесено')+' на завтра')};
A.dropFocus=function(){var t0=today();D.tasks.forEach(function(t){if(t.fd===t0&&!isDone(t))t.fd=null});persist()};
A.stDo=function(el){var t=byId(el.dataset.id);if(t.st==='doing'){t.mv=Date.now();persist();toast('Вперёд!');return}if(setSt(t,'doing')){persist();toast('В работе')}};
A.stLater=function(el){var t=byId(el.dataset.id);t.mv=Date.now();persist();toast('Спрошу снова через '+plural(D.set.stale[t.q],'день','дня','дней'))};
A.stSplit=function(el){var t=byId(el.dataset.id);UI.ed=clone(t);UI.edNew=false;UI.arm=null;UI.focusSel='#newsub';return'ov'};
A.stDrop=function(el){var id=el.dataset.id;if(UI.arm!=='drop:'+id){UI.arm='drop:'+id;return}D.tasks=D.tasks.filter(function(t){return t.id!==id});UI.arm=null;persist();toast('Выкинуто — и это тоже решение')};

/* редактор */
A.open=function(el){var t=byId(el.dataset.id);if(!t)return false;UI.ed=clone(t);UI.edNew=false;UI.arm=null;return'ov'};
A.newIn=function(el){var q=+el.dataset.q||null,st=el.dataset.st||'todo';UI.ed=newTask({q:q||(UI.tab==='board'?4:null),st:st,cat:UI.tab==='board'&&UI.boardCat||null});UI.edNew=true;UI.arm=null;UI.focusSel='.tin';return'ov'};
A.closeOv=function(){if(UI.ed){UI.ed=null;if(UI.sheet&&UI.sheet.k==='sort'&&!D.tasks.filter(isInbox).length)UI.sheet=null}else UI.sheet=null;UI.arm=null};
A.edQ=function(el){var q=+el.dataset.q;UI.ed.q=q&&UI.ed.q!==q?q:null;return'ov'};
A.edSt=function(el){var v=el.dataset.v,real=byId(UI.ed.id);if(v==='doing'&&(!real||real.st!=='doing')&&doingN(UI.ed)>=D.set.wip){toast('В работе уже '+D.set.wip+' — сначала закончи одну');return false}UI.ed.st=v;return'ov'};
A.edCat=function(el){var v=el.dataset.v;UI.ed.cat=UI.ed.cat===v?null:v;return'ov'};
A.edClr=function(el){UI.ed[el.dataset.f]=null;return'ov'};
A.edPl=function(el){var v=el.dataset.v,p=UI.ed.pl;if(!v||(p&&p.id===v)){UI.ed.pl=null}else UI.ed.pl={id:v,ev:p?p.ev:'in',from:p?p.from:null,to:p?p.to:null,days:p?p.days:'all'};return'ov'};
A.edPlEv=function(el){UI.ed.pl.ev=el.dataset.v;return'ov'};
A.edPlDays=function(el){UI.ed.pl.days=el.dataset.v;return'ov'};
A.edRep=function(el){UI.ed.rep=el.dataset.v||null;return'ov'};
A.edFocus=function(){var t0=today();if(UI.ed.fd===t0){UI.ed.fd=null;return'ov'}var n=D.tasks.filter(function(x){return x.fd===t0&&x.id!==UI.ed.id}).length;if(n>=D.set.focus){toast('В фокусе уже '+D.set.focus);return false}UI.ed.fd=t0;return'ov'};
A.subAdd=function(){var i=$('#newsub'),v=i&&i.value.trim();if(!v){if(i)i.focus();return false}UI.ed.subs.push({id:uid(),t:v,d:false});UI.focusSel='#newsub';return'ov'};
A.subTog=function(el){var x=UI.ed.subs[+el.dataset.i];x.d=!x.d;return'ov'};
A.subDel=function(el){UI.ed.subs.splice(+el.dataset.i,1);return'ov'};
A.saveEd=function(){
  var e=UI.ed;e.title=(e.title||'').trim();if(!e.title){toast('Напиши, что нужно сделать');UI.focusSel='.tin';return'ov'}
  var pending=$('#newsub');if(pending&&pending.value.trim())e.subs.push({id:uid(),t:pending.value.trim(),d:false});
  e.subs=e.subs.filter(function(x){return x.t&&x.t.trim()});
  if(e.pl&&D.places.every(function(p){return p.id!==e.pl.id}))e.pl=null;
  var t=byId(e.id),st=e.st;
  if(!t){e.st='todo';D.tasks.push(e);t=e}
  else{
    var before=t.subs.filter(function(x){return x.d}).length;
    for(var k in e)if(k!=='st'&&k!=='mv'&&k!=='done'&&k!=='nx'&&k!=='cr')t[k]=e[k];
    if(t.subs.filter(function(x){return x.d}).length!==before)t.mv=Date.now();
  }
  setSt(t,st,true);
  UI.ed=null;UI.arm=null;persist();
  if(UI.sheet&&UI.sheet.k==='sort'&&!D.tasks.filter(isInbox).length)UI.sheet=null;
  toast(UI.edNew?'Задача добавлена':'Сохранено')};
A.delEd=function(){var id=UI.ed.id;if(UI.arm!=='del:'+id){UI.arm='del:'+id;return'ov'}D.tasks=D.tasks.filter(function(t){return t.id!==id});UI.ed=null;UI.arm=null;persist();toast('Удалено')};

/* настройки */
A.nav=function(el){UI.view=el.dataset.v;UI.arm=null;window.scrollTo(0,0);if(UI.view==='places')locLoad();if(UI.view==='notif')pushState()};
A.locRefresh=function(){locLoad()};
A.pushOn=function(){
  if(!pushSupported())return false;
  var pr;try{pr=Notification.requestPermission()}catch(e){pr=null}  // сразу в нажатии — иначе iOS не спросит
  UI.pushBusy=true;UI.push=UI.push||{};UI.push.err=null;
  Promise.resolve(pr).then(function(p){if((p||Notification.permission)!=='granted')throw new Error('denied');return syFetch('/push/key')})
    .then(function(j){return navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription().then(function(old){return old?old.unsubscribe():null}).then(function(){return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ub64(j.key)})})})})
    .then(function(sub){return syFetch('/push/sub',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sub:sub.toJSON(),dev:IOS?'iPhone':DESK?'Компьютер':'Телефон'})})})
    .then(function(){toast('Уведомления включены — сейчас придёт тестовое');return planSend(true).then(function(){return syFetch('/push/test',{method:'POST'})})})
    .catch(function(e){var m=e&&e.message;UI.push.err=m==='denied'?'Уведомления не разрешены':m==='old'?'На сервере старый код — нужно обновить сервер':'Не получилось: '+syErrText(e)})
    .then(function(){UI.pushBusy=false;pushState();render()})};
A.pushTest=function(){UI.pushBusy=true;syFetch('/push/test',{method:'POST'}).then(function(j){toast(j.sent?'Отправлено на '+plural(j.sent,'устройство','устройства','устройств'):'Не отправилось ('+(j.codes||[]).join(', ')+')')}).catch(function(e){toast(syErrText(e))}).then(function(){UI.pushBusy=false;render()})};
A.pushOff=function(){navigator.serviceWorker.getRegistration().then(function(reg){return reg&&reg.pushManager.getSubscription()}).then(function(sub){if(!sub)return;var ep=sub.endpoint;return sub.unsubscribe().then(function(){return syFetch('/push/unsub',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:ep})})})}).catch(function(){}).then(function(){toast('Уведомления выключены на этом устройстве');pushState();render()});return false};
A.locCopy=function(el){var p=placeOf(el.dataset.id);if(!p||!syOn())return false;copyText(locLink(p,el.dataset.e),'Ссылка «'+(el.dataset.e==='in'?'Пришёл':'Ушёл')+'» для «'+p.name+'» скопирована');return false};
A.back=function(){UI.view=null;UI.arm=null;UI.restore=null;window.scrollTo(0,0)};
A.catAdd=function(){var i=$('#newcat'),v=i.value.trim();if(!v)return false;var used=D.cats.map(function(c){return c.color}),col=1;for(var k=1;k<=8;k++)if(used.indexOf(k)<0){col=k;break}D.cats.push({id:'c-'+uid(),name:v,color:col});persist()};
A.catColor=function(el){var c=catOf(el.dataset.id);c.color=c.color%8+1;persist()};
A.catDel=function(el){var id=el.dataset.id;if(UI.arm!=='cat:'+id){UI.arm='cat:'+id;return}D.cats=D.cats.filter(function(c){return c.id!==id});D.tasks.forEach(function(t){if(t.cat===id)t.cat=null});if(UI.boardCat===id)UI.boardCat='';UI.arm=null;persist()};
A.placeAdd=function(){var i=$('#newplace'),v=i.value.trim();if(!v)return false;D.places.push({id:'p-'+uid(),name:v});persist()};
A.placeDel=function(el){var id=el.dataset.id;if(UI.arm!=='pl:'+id){UI.arm='pl:'+id;return}D.places=D.places.filter(function(p){return p.id!==id});D.tasks.forEach(function(t){if(t.pl&&t.pl.id===id)t.pl=null});UI.arm=null;persist()};
A.num=function(el){var k=el.dataset.k,d=+el.dataset.d;
  if(k==='wip')D.set.wip=Math.max(1,Math.min(9,D.set.wip+d));
  else if(k==='focus')D.set.focus=Math.max(1,Math.min(7,D.set.focus+d));
  else if(k==='stale'){var q=+el.dataset.q;D.set.stale[q]=Math.max(1,Math.min(60,D.set.stale[q]+d))}
  persist()};
A.wipe=function(){if(UI.arm!=='wipe'){UI.arm='wipe';return}if(SY){SY=null;sySave()}HS=null;D=fresh();UI.arm=null;UI.tab='today';UI.view=null;persist();toast('Все данные удалены')};
A.exportB=function(){
  var name='tasks-'+today()+'.json',json=JSON.stringify({app:'tasks',v:1,exported:new Date().toISOString(),data:D});
  function done(){D.lastBackup=Date.now();persist();render()}
  try{if(TOUCH&&navigator.canShare){var f=new File([json],name,{type:'application/json'});if(navigator.canShare({files:[f]})){navigator.share({files:[f]}).then(done).catch(function(){});return false}}}catch(e){}
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},5000);done();return false};
A.importB=function(){$('#file').value='';$('#file').click();return false};
A.restoreGo=function(){D=norm(UI.restore.data);UI.restore=null;persist();toast('Данные восстановлены')};
A.restoreNo=function(){UI.restore=null};
A.doUpd=async function(){try{var reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(reg)await reg.update();var ks=await caches.keys();await Promise.all(ks.map(function(k){return caches.delete(k)}))}catch(e){}location.reload();return false};

/* синхронизация */
function copyText(t,ok){try{navigator.clipboard.writeText(t).then(function(){toast(ok)},function(){toast('Не скопировалось')})}catch(e){toast('Не скопировалось')}}
A.copyWorker=function(){
  var p=fetch(new URL('worker/worker.js',location.href).href,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()});
  function fail(){toast('Не скопировалось — открываю код');setTimeout(function(){window.open(REPO,'_blank')},800)}
  try{
    if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){navigator.clipboard.write([new ClipboardItem({'text/plain':p.then(function(t){return new Blob([t],{type:'text/plain'})})})]).then(function(){toast('Код сервера скопирован')},fail);return false}
    p.then(function(t){return navigator.clipboard.writeText(t)}).then(function(){toast('Код сервера скопирован')},fail);
  }catch(e){fail()}
  return false};
A.syStart=function(){
  var u=syUrl(UI.d.syurl);if(!u){toast('Вставь адрес сервера: https://…workers.dev');return false}
  var cfg={u:u,k:u8b64(rnd(18)).replace(/[+/=]/g,'x'),ek:u8b64(rnd(32))};UI.syBusy=true;
  syFetch('/ping',null,cfg).then(function(){
    SY={u:cfg.u,k:cfg.k,ek:cfg.ek,v:0,dirty:true};sySave();UI.syBusy=false;UI.syErr=null;UI.d.syurl='';toast('Синхронизация включена');flush();return syncNow({force:true})
  }).catch(function(e){UI.syBusy=false;UI.syErr={m:syErrText(e),u:cfg.u};render();window.scrollTo(0,0)});
  UI.syErr=null;
};
A.syJoin=function(){var o=syParse(UI.d.sycode);if(!o){toast('Не похоже на код подключения (TSK1:…)');return false}SY={u:o.u,k:o.k,ek:o.e,v:0,dirty:true};sySave();UI.d.sycode='';flush();syncNow({force:true});toast('Подключаю…')};
A.syNow=function(){syncNow({force:true});setTimeout(render,50)};
A.syShow=function(){UI.syShow=true};
A.syCopy=function(){copyText(syCode(),'Код скопирован');return false};
A.syOff=function(){if(UI.arm!=='syoff'){UI.arm='syoff';return}UI.arm=null;SY=null;sySave();UI.syShow=false;toast('Синхронизация выключена на этом устройстве')};
A.syOver=function(){if(UI.arm!=='syover'){UI.arm='syover';return}UI.arm=null;syncNow({overwrite:true});toast('Заменяю данные на сервере…')};

/* ================= события ================= */
document.addEventListener('click',function(e){
  var el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  var f=A[el.dataset.act];if(!f)return;
  if(['wipe','stDrop','delEd','catDel','placeDel','syOff','syOver'].indexOf(el.dataset.act)<0)UI.arm=null;
  var r=f(el,e);
  if(r==='ov')renderOv();else if(r!==false)render();
  if(r!=='ov'&&r!==false&&UI.focusSel){var x=$(UI.focusSel);UI.focusSel=null;if(x)x.focus()}
});
document.addEventListener('input',function(e){
  var el=e.target,d=el.dataset;
  if(el.id==='qin'){UI.q=el.value;var p=$('#qprev');if(p)p.innerHTML=prevHtml();return}
  if(d.k){UI.d[d.k]=el.value;return}
  if(!UI.ed)return;
  if(d.e){UI.ed[d.e]=(d.e==='title'||d.e==='note')?el.value:(el.value||null);return}
  if(d.sub!=null){UI.ed.subs[+d.sub].t=el.value;return}
  if(d.pe&&UI.ed.pl){UI.ed.pl[d.pe]=el.value||null}
});
document.addEventListener('change',function(e){
  var el=e.target,d=el.dataset;
  if(d.cn){var c=catOf(d.cn);if(c&&el.value.trim()){c.name=el.value.trim();persist()}else el.value=c?c.name:'';return}
  if(d.pn){var p=placeOf(d.pn);if(p&&el.value.trim()){p.name=el.value.trim();persist()}else el.value=p?p.name:'';return}
  if(el.id==='file'&&el.files&&el.files[0]){
    var r=new FileReader();r.onload=function(){try{var j=JSON.parse(r.result);if(j&&j.app==='tasks'&&j.data&&Array.isArray(j.data.tasks)){UI.restore=j}else toast('Это не копия «Моих задач»')}catch(x){toast('Не удалось прочитать файл')}render()};r.readAsText(el.files[0]);
  }
});
document.addEventListener('keydown',function(e){
  var el=e.target;
  if(e.key==='Enter'&&el.id==='qin'){e.preventDefault();A.quickAdd();if(UI.sheet&&UI.sheet.k==='add')renderOv();else render();var i=$('#qin');if(i)i.focus();return}
  if(e.key==='Enter'&&el.id==='newsub'){e.preventDefault();if(A.subAdd()==='ov')renderOv();return}
  if(e.key==='Enter'&&el.dataset&&el.dataset.sub!=null){e.preventDefault();var ns=$('#newsub');if(ns)ns.focus();return}
  if(e.key==='Enter'&&(el.id==='newcat'||el.id==='newplace')){e.preventDefault();if((el.id==='newcat'?A.catAdd():A.placeAdd())!==false)render();var n=$('#'+el.id);if(n)n.focus();return}
  if(e.key==='Escape'&&(UI.ed||UI.sheet)){A.closeOv();render();return}
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&UI.ed){e.preventDefault();var r=A.saveEd();if(r==='ov')renderOv();else render();return}
  if(e.key==='Escape'&&UI.tab==='set'&&UI.view&&!isTyping()){A.back();render();return}
  if(isTyping()||e.ctrlKey||e.metaKey||e.altKey||UI.ed)return;
  if(UI.sheet){
    if(UI.sheet.k!=='sort')return;
    var cur=sortCur();if(!cur)return;
    if('1234'.indexOf(e.key)>=0&&e.key.length===1){e.preventDefault();A.sortQ({dataset:{id:cur.id,q:e.key}});render();return}
    if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();A.sortSkip();renderOv();return}
    if(e.key==='Delete'){e.preventDefault();A.sortDel({dataset:{id:cur.id}});render();return}
    return}
  var k=e.key.toLowerCase();
  if(k==='n'||k==='т'||k==='+'){e.preventDefault();A.fab();renderOv();return}
  if(k==='/'||k==='.'){e.preventDefault();UI.tab='inbox';UI.view=null;UI.focusSel='#qin';render();return}
  if('12345'.indexOf(e.key)>=0&&e.key.length===1){e.preventDefault();A.tab({dataset:{t:TABS[+e.key-1][0]}});render()}
});
function sortCur(){var list=D.tasks.filter(isInbox).sort(function(a,b){return a.cr-b.cr});return list[Math.min(UI.sheet.i||0,list.length-1)]||null}

/* перетаскивание мышью (компьютер): доска — между колонками, матрица — между квадратами */
var dragId=null;
document.addEventListener('dragstart',function(e){var el=e.target.closest&&e.target.closest('[data-drag]');if(!el)return;dragId=el.dataset.drag;el.classList.add('dragging');try{e.dataTransfer.setData('text/plain',dragId);e.dataTransfer.effectAllowed='move'}catch(x){}});
document.addEventListener('dragend',function(){dragId=null;document.querySelectorAll('.dragging,.over').forEach(function(x){x.classList.remove('dragging','over')})});
document.addEventListener('dragover',function(e){if(!dragId)return;var z=e.target.closest&&e.target.closest('[data-drop],[data-dropq]');if(!z)return;e.preventDefault();document.querySelectorAll('.over').forEach(function(x){if(x!==z)x.classList.remove('over')});z.classList.add('over')});
document.addEventListener('drop',function(e){
  var z=e.target.closest&&e.target.closest('[data-drop],[data-dropq]'),t=dragId&&byId(dragId);dragId=null;if(!z||!t)return;e.preventDefault();
  if(z.dataset.dropq){var q=+z.dataset.dropq;if(t.q!==q){t.q=q;t.mv=Date.now();persist();toast('→ '+Q[q].n)}}
  else{var to=z.dataset.drop;if(to===t.st){render();return}if(to==='todo'&&!t.q)t.q=4;if(setSt(t,to)){persist();if(to==='done')toast(t.rep?'Готово. Следующая — '+REP[t.rep]:'Готово!')}}
  render()});
document.addEventListener('focusout',function(){setTimeout(function(){if(UI.later&&!UI.ed&&!isTyping()){UI.later=false;render()}},0)});

/* iOS не слушается user-scalable=no — блокируем масштаб вручную */
['gesturestart','gesturechange','gestureend'].forEach(function(n){document.addEventListener(n,function(e){e.preventDefault()},{passive:false})});
document.addEventListener('touchmove',function(e){if(e.scale!==undefined&&e.scale!==1)e.preventDefault()},{passive:false});

/* ================= обновления, смена дня ================= */
function checkUpdate(){
  if(location.protocol==='file:')return;
  fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(v){
    if(v&&v.version&&vcmp(v.version,APP_VERSION)>0){var had=UI.upd;UI.upd=v;if(!had&&!UI.ed&&!UI.sheet&&!isTyping())render()}
  }).catch(function(){})}
function tick(){
  if(UI.lastDay!==today()){UI.lastDay=today();if(!UI.ed&&!UI.sheet&&!isTyping())render()}
}
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flush();else{checkUpdate();tick();syncNow();planSend();if(UI.tab==='set'&&UI.view==='places')locLoad()}});
window.addEventListener('resize',deskCheck);
window.addEventListener('online',function(){syncNow()});
window.addEventListener('pagehide',flush);

/* ================= запуск ================= */
async function init(){
  idb=await idbOpen();
  var d=null;
  if(idb){try{d=await idbGet('state')}catch(e){}}
  if(!d){try{d=JSON.parse(localStorage.getItem('tasks-app')||'null')}catch(e){}}
  D=norm(d||fresh());HS=hsBuild(D);UI.lastDay=today();
  deskCheck();render();
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(function(){});
  checkUpdate();setInterval(checkUpdate,120000);setInterval(tick,30000);
  syncNow();setInterval(function(){if(document.visibilityState==='visible')syncNow()},60000);
  setTimeout(function(){planSend();pushState()},1500);
  openHash(location.hash);
  if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.open)openHash(e.data.open)});
  window.addEventListener('hashchange',function(){openHash(location.hash)});
}
window.__tasks={get D(){return D},get SY(){return SY},UI:UI,parse:parse,fromParse:fromParse,render:render,save:flush,sync:function(o){return syncNow(o)}};
init();
})();
