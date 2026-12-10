/* Ajyal & Haya — standalone demo backend.
   Replaces the hosted database, sign-in, file uploads and downloads with an
   in-browser version so the full site (customer + admin) can be tried on any
   static host. Data lives only in the visitor's own browser. */
(function(){
 if(window.claude&&window.claude.use)return;
 var KEY='ahdemo:db:v3',RK='ahdemo:role',SEED=window.__AH_SEED__||{};
 var BUNDLED=window.__AH_BLOBS__||{};
 var store=null;try{store=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
 if(!store)store=JSON.parse(JSON.stringify(SEED));
 var save=function(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){console.warn('demo storage is full')}};
 var subs=[],cp=function(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v))};
 var snapDoc=function(p){return{exists:Object.prototype.hasOwnProperty.call(store,p),id:p.split('/').pop(),data:function(){return cp(store[p])||{}}}};
 var colDocs=function(c){var n=c.split('/').length+1;return Object.keys(store).filter(function(k){return k.indexOf(c+'/')===0&&k.split('/').length===n}).sort().map(snapDoc)};
 var notify=function(){save();setTimeout(function(){subs.slice().forEach(function(s){try{s()}catch(e){console.error(e)}})},0)};
 var doc=function(p){return{
  get:function(){return Promise.resolve(snapDoc(p))},
  set:function(d){store[p]=cp(d);notify();return Promise.resolve()},
  update:function(d){store[p]=Object.assign({},store[p]||{},cp(d));notify();return Promise.resolve()},
  delete:function(){delete store[p];notify();return Promise.resolve()},
  onSnapshot:function(f){var s=function(){f(snapDoc(p))};subs.push(s);setTimeout(s,0);return function(){var i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}}}};
 var collection=function(c){return{
  get:function(){var d=colDocs(c);return Promise.resolve({docs:d,empty:!d.length})},
  onSnapshot:function(f){var s=function(){var d=colDocs(c);f({docs:d,empty:!d.length})};subs.push(s);setTimeout(s,0);return function(){var i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}},
  doc:function(k){return doc(c+'/'+k)}}};
 var db={doc:doc,collection:collection};

 /* uploaded files: kept in IndexedDB, served as object URLs */
 var URLS={},idb=null;
 var openIdb=function(){return new Promise(function(res){try{var r=indexedDB.open('ahdemo-assets',1);r.onupgradeneeded=function(){r.result.createObjectStore('a')};r.onsuccess=function(){idb=r.result;res()};r.onerror=function(){res()}}catch(e){res()}})};
 var ready=openIdb().then(function(){if(!idb)return;return new Promise(function(res){try{var tx=idb.transaction('a','readonly'),os=tx.objectStore('a'),rq=os.openCursor();rq.onsuccess=function(){var c=rq.result;if(c){URLS[c.key]=URL.createObjectURL(c.value);c.continue()}else res()};rq.onerror=function(){res()}}catch(e){res()}})});
 window.__blobURL=function(id){return URLS[id]||BUNDLED[id]||'blob/missing.svg'};
 var assets={
  upload:function(file){var id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
   return new Promise(function(res,rej){var done=function(){URLS[id]=URL.createObjectURL(file);res({id:id,url:URLS[id],sizeBytes:file.size,contentType:file.type})};
    if(!idb){done();return}try{var tx=idb.transaction('a','readwrite');tx.objectStore('a').put(file,id);tx.oncomplete=done;tx.onerror=function(){rej(new Error('upload failed'))}}catch(e){rej(e)}})},
  list:function(){return Promise.resolve({assets:Object.keys(URLS).map(function(k){return{id:k,url:URLS[k]}}),usage:{}})},
  delete:function(id){delete URLS[id];if(idb)try{idb.transaction('a','readwrite').objectStore('a').delete(id)}catch(e){}return Promise.resolve()}};
 var downloads={save:function(o){var data=o.data instanceof Blob?o.data:new Blob([o.data]);var a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=o.filename||'download';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000);return Promise.resolve()}};

 /* who is signed in for this demo */
 var role='guest';try{role=localStorage.getItem(RK)||'guest'}catch(e){}
 var UID={admin:'demo-admin',customer:'demo8'};
 var user=role==='guest'?null:{id:function(){return Promise.resolve(UID[role])},canEdit:function(){return Promise.resolve(role==='admin')},isOwner:function(){return Promise.resolve(role==='admin')}};
 if(role==='admin'&&!store['members/demo-admin']){store['members/demo-admin']={name:'إدارة أجيال وهيا',phone:'50506629',email:'admin@example.com',no:'AH-00001',joined:1730000000000,country:'kw',agreed:{v:1,at:1730000000000}};save()}
 window.claude={use:function(n){return ready.then(function(){return n==='db'?db:n==='user'?user:n==='assets'?(role==='guest'?null:assets):n==='downloads'?downloads:null})}};

 /* demo switcher */
 var setRole=function(r){try{localStorage.setItem(RK,r)}catch(e){}try{sessionStorage.removeItem('ah-pv')}catch(e){}location.hash=r==='admin'?'#admin':r==='customer'?'#account':'#';location.reload()};
 var reset=function(){if(!confirm('ترجعين كل البيانات التجريبية لوضعها الأصلي؟ أي تعديل سويتيه بينمسح من هالجهاز.'))return;try{localStorage.removeItem(KEY)}catch(e){}try{indexedDB.deleteDatabase('ahdemo-assets')}catch(e){}location.reload()};
 var css='#ahdemo{position:fixed;inset-inline-start:14px;bottom:14px;z-index:9000;font:500 13px/1.4 "Readex Pro",Tahoma,sans-serif;direction:rtl}'+
  '#ahdemo .dt{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;background:#1d1d1f;color:#fff;border:0;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.25);font:inherit}'+
  '#ahdemo .dt i{width:8px;height:8px;border-radius:50%;background:#4ade80}'+
  '#ahdemo .dp{position:absolute;inset-inline-start:0;bottom:46px;width:260px;padding:14px;border-radius:16px;background:#fff;color:#1d1d1f;box-shadow:0 18px 50px rgba(0,0,0,.25);display:grid;gap:8px}'+
  '#ahdemo .dp[hidden]{display:none}#ahdemo .dp b{font-size:14px}#ahdemo .dp small{color:#777;line-height:1.5}'+
  '#ahdemo .dp button{all:unset;cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:9px 12px;border-radius:10px;border:1px solid #e6e4de}'+
  '#ahdemo .dp button.on{background:#1d1d1f;color:#fff;border-color:#1d1d1f}#ahdemo .dp .rs{color:#c10019;border-style:dashed;justify-content:center}'+
  '#ahwel{position:fixed;inset:0;z-index:9500;display:grid;place-items:center;background:rgba(20,20,22,.6);padding:16px;direction:rtl;font-family:"Readex Pro",Tahoma,sans-serif}'+
  '#ahwel .wb{width:min(440px,100%);background:#fff;border-radius:22px;padding:26px;display:grid;gap:12px;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.35)}'+
  '#ahwel img{height:46px;justify-self:center}#ahwel h2{margin:0;font-size:21px}#ahwel p{margin:0;color:#666;font-size:14px;line-height:1.7}'+
  '#ahwel button{all:unset;cursor:pointer;padding:13px 16px;border-radius:12px;border:1px solid #e6e4de;font-weight:600;display:grid;gap:2px;text-align:start}#ahwel button small{font-weight:400;color:#777;font-size:12px}'+
  '#ahwel button.pri{background:#e5001e;color:#fff;border-color:#e5001e}#ahwel button.pri small{color:#ffe4e7}';
 var mount=function(){
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  var L={guest:'زائرة (بدون حساب)',customer:'عميلة — نورة (تجريبي)',admin:'الإدارة — لوحة التحكم'};
  var w=document.createElement('div');w.id='ahdemo';
  w.innerHTML='<div class="dp" hidden><b>نسخة تجريبية</b><small>كل شي هني تجريبي، والتعديلات تنحفظ في متصفحج بس.</small>'+
   ['admin','customer','guest'].map(function(k){return '<button type="button" data-r="'+k+'" class="'+(k===role?'on':'')+'"><span>'+L[k]+'</span><span>'+(k===role?'✓':'')+'</span></button>'}).join('')+
   '<button type="button" class="rs" data-reset>إعادة ضبط البيانات التجريبية</button></div><button type="button" class="dt"><i></i>نسخة تجريبية · '+L[role].split(' ')[0]+'</button>';
  document.body.appendChild(w);var dp=w.querySelector('.dp');
  w.querySelector('.dt').onclick=function(){dp.hidden=!dp.hidden};
  w.querySelectorAll('[data-r]').forEach(function(b){b.onclick=function(){setRole(b.getAttribute('data-r'))}});
  w.querySelector('[data-reset]').onclick=reset;
  document.addEventListener('click',function(e){if(!w.contains(e.target))dp.hidden=true});
  var seen=false;try{seen=localStorage.getItem('ahdemo:welcome')==='1'}catch(e){}
  if(!seen){var o=document.createElement('div');o.id='ahwel';o.innerHTML='<div class="wb"><img src="img/logo-crop.png" alt=""><h2>أهلاً في النسخة التجريبية</h2><p>هذي نسخة تجريبية كاملة من موقع أجيال وهيا. تقدرين تتنقلين بين لوحة التحكم وحساب العميلة والزائرة من الزر الأسود تحت.</p>'+
   '<button type="button" class="pri" data-w="admin">ادخلي كإدارة<small>لوحة التحكم، الحجوزات، العضوات، الاتفاقيات والتذاكر</small></button>'+
   '<button type="button" data-w="customer">ادخلي كعميلة<small>حساب نورة: البطاقة، الحجوزات، التوقيع ورفع التذكرة</small></button>'+
   '<button type="button" data-w="guest">تصفحي كزائرة<small>الموقع مثل ما يشوفه أي شخص بدون حساب</small></button></div>';
   document.body.appendChild(o);o.querySelectorAll('[data-w]').forEach(function(b){b.onclick=function(){try{localStorage.setItem('ahdemo:welcome','1')}catch(e){}var r=b.getAttribute('data-w');if(r===role){o.remove();return}setRole(r)}})}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
