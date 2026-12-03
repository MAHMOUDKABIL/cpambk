/* لوحة الإدارة · مكتب محمود الباز قابيل
   - لا يُحفظ تسجيل الدخول: الجلسة في ذاكرة الصفحة فقط، وتنتهي بالتحديث أو الإغلاق.
   - عند ربط Google Sheet (config.js) يتم التحقق من الدخول على الخادم، وتُقرأ التسجيلات وتُحفظ المقالات هناك. */
(function(){
'use strict';

const API = ((window.SITE_CONFIG || {}).API || '').trim();
const ART_KEY = 'corp_articles';
/* دخول احتياطي قبل ربط قاعدة البيانات: بصمة SHA-256 لكلمة المرور، وليست كلمة المرور نفسها */
const LOCAL_USER = 'admin';
const LOCAL_HASH = '18bd4ebd1a9436142d16224c33327a9b8323ac8949af256d1c37930c6308b2db';

// تنظيف أي جلسة قديمة كانت محفوظة في المتصفح
try{ localStorage.removeItem('corp_admin_auth'); sessionStorage.clear(); }catch(e){}

const DEFAULT_ARTICLES = [
  {id:1,title:'دليلك الشامل للإقرار الضريبي السنوي 2026',category:'ضرائب',status:'published',date:'2026-01-15',image:'',excerpt:'كل ما تحتاج معرفته عن مواعيد تقديم الإقرار الضريبي.',content:'يُعد الإقرار الضريبي السنوي من أهم الالتزامات القانونية.'},
  {id:2,title:'خطوات التسجيل في منظومة الفاتورة الإلكترونية',category:'الفاتورة الإلكترونية',status:'published',date:'2026-01-08',image:'',excerpt:'دليل عملي شامل للتسجيل في منظومة الفاتورة.',content:'أصبحت منظومة الفاتورة الإلكترونية إلزامية لشرائح واسعة من الممولين.'},
  {id:3,title:'أفضل شكل قانوني لشركتك الناشئة في 2026',category:'تأسيس شركات',status:'published',date:'2026-01-02',image:'',excerpt:'مقارنة شاملة بين أنواع الشركات.',content:'اختيار الشكل القانوني المناسب هو أول قرار استراتيجي.'},
  {id:4,title:'كيف تعد دراسة جدوى مشروع ناجحة؟',category:'دراسات جدوى',status:'published',date:'2025-12-28',image:'',excerpt:'الخطوات الأساسية لإعداد دراسة جدوى.',content:'دراسة الجدوى هي البوصلة التي تحدد مصير مشروعك.'},
  {id:5,title:'خصومات ضريبية قد لا تعرفها لشركتك',category:'ضرائب',status:'published',date:'2025-12-20',image:'',excerpt:'قائمة بأهم المصروفات والخصومات.',content:'كثير من أصحاب الأعمال يفقدون مبالغ كبيرة.'},
  {id:6,title:'دليل المبتدئين في الاستيراد والتصدير 2026',category:'استيراد وتصدير',status:'published',date:'2025-12-15',image:'',excerpt:'كل ما تحتاج معرفته لبدء نشاط الاستيراد.',content:'الدخول إلى عالم الاستيراد يتطلب فهم الإجراءات.'}
];

let session = null;          // {mode:'api', token} أو {mode:'local'}
let ARTS = [];
let USERS = [];

const $ = id => document.getElementById(id);
const loginScreen = $('adminLogin');
const appScreen = $('adminApp');

function esc(s){ const d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
function fmtDate(iso){ try{ return new Date(iso).toLocaleDateString('ar-EG-u-nu-latn',{year:'numeric',month:'short',day:'numeric'}); }catch(e){ return iso; } }

async function api(action, data){
  const r = await fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify(Object.assign({action, token: session && session.token}, data || {}))});
  const j = await r.json();
  if(!j.ok && j.error === 'auth'){ logout(); throw new Error('انتهت الجلسة، سجّل الدخول من جديد.'); }
  if(!j.ok) throw new Error(j.error || 'error');
  return j;
}
async function sha256(t){
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
}

/* ---------- الدخول والخروج ---------- */
$('adminLoginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const u = $('alUser').value.trim(), p = $('alPass').value, err = $('alError'), btn = $('alSubmit');
  err.textContent = ''; btn.disabled = true; btn.textContent = 'جارٍ التحقق…';
  try{
    if(API){
      const r = await fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({action:'login', user:u, pass:p})});
      const j = await r.json();
      if(!j.ok){
        err.textContent = j.error === 'locked' ? 'محاولات كثيرة خاطئة. حاول بعد 10 دقائق.' : j.error === 'not_configured' ? 'لم تُضبط بيانات الدخول في Google Apps Script بعد.' : 'اسم المستخدم أو كلمة المرور غير صحيحة.';
        return;
      }
      session = {mode:'api', token:j.token};
    }else{
      if(u !== LOCAL_USER || await sha256(p) !== LOCAL_HASH){ err.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة.'; return; }
      session = {mode:'local'};
    }
    $('adminLoginForm').reset();
    loginScreen.style.display = 'none';
    appScreen.classList.add('show');
    $('dbState').textContent = session.mode === 'api' ? 'متصل بـ Google Sheet' : 'غير متصل بقاعدة بيانات';
    await refreshAll();
    switchView('dashboard');
  }catch(ex){
    err.textContent = 'تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.';
  }finally{
    btn.disabled = false; btn.textContent = 'دخول';
  }
});

function logout(){
  if(session && session.mode === 'api'){ fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({action:'logout', token:session.token})}).catch(()=>{}); }
  session = null; ARTS = []; USERS = [];
  appScreen.classList.remove('show');
  loginScreen.style.display = 'flex';
}
$('logoutBtn').addEventListener('click', logout);

/* ---------- المقالات ---------- */
function localLoad(){
  let l = []; try{ l = JSON.parse(localStorage.getItem(ART_KEY) || '[]'); }catch(e){}
  return l.length ? l : DEFAULT_ARTICLES.slice();
}
async function loadArticles(){
  if(session.mode === 'api'){
    let j = await api('listArticles');
    if(!j.articles.length){ await api('importArticles', {articles: DEFAULT_ARTICLES}); j = await api('listArticles'); }
    ARTS = j.articles;
  }else ARTS = localLoad();
}
async function saveArticle(a){
  if(session.mode === 'api'){ await api('saveArticle', {article:a}); }
  else{
    const l = localLoad(); const i = l.findIndex(x => String(x.id) === String(a.id));
    if(i > -1) l[i] = a; else l.push(a);
    localStorage.setItem(ART_KEY, JSON.stringify(l));
  }
}
async function removeArticle(id){
  if(session.mode === 'api') await api('deleteArticle', {id});
  else localStorage.setItem(ART_KEY, JSON.stringify(localLoad().filter(a => String(a.id) !== String(id))));
}

/* ---------- المسجلون ---------- */
async function loadUsers(){
  if(session.mode !== 'api'){ USERS = []; return; }
  USERS = (await api('users')).users;
}
function renderUsers(){
  const q = ($('usersSearch').value || '').trim();
  const list = q ? USERS.filter(u => (u.name + ' ' + u.phone + ' ' + u.email).includes(q)) : USERS;
  $('usersCount').textContent = USERS.length;
  $('usersNotice').innerHTML = session.mode !== 'api'
    ? '<div class="adm-notice">التسجيلات تُحفظ في Google Sheet. لم يُربط الموقع بها بعد: اتبع خطوات ملف <b>apps-script/SETUP.md</b> ثم ضع رابط السكربت في <b>config.js</b>.</div>' : '';
  $('usersBody').innerHTML = list.length ? list.map(u => `
    <tr>
      <td>${fmtDate(u.date)}</td>
      <td class="td-title"><b>${esc(u.name)}</b></td>
      <td><a href="https://wa.me/2${esc(String(u.phone).replace(/\D/g,'').replace(/^2?0?/,'0'))}" target="_blank" rel="noopener" dir="ltr">${esc(u.phone)}</a></td>
      <td dir="ltr">${u.email ? `<a href="mailto:${esc(u.email)}">${esc(u.email)}</a>` : '—'}</td>
      <td>${esc(u.job) || '—'}</td>
      <td>${esc(u.gov) || '—'}</td>
      <td style="max-width:280px">${esc(u.note) || '—'}</td>
      <td><button class="act-btn del" data-del-user="${u.row}" title="حذف"><i class="fa-solid fa-trash"></i></button></td>
    </tr>`).join('') : `<tr><td colspan="8"><div class="empty-state">لا توجد تسجيلات${q ? ' مطابقة' : ' بعد'}.</div></td></tr>`;
  $('usersBody').querySelectorAll('[data-del-user]').forEach(b => b.addEventListener('click', async () => {
    if(!confirm('حذف هذا التسجيل نهائيًا من الشيت؟')) return;
    try{ await api('deleteUser', {row: +b.dataset.delUser}); await loadUsers(); renderUsers(); renderDashboard(); toast('تم حذف التسجيل'); }catch(ex){ toast(ex.message); }
  }));
}
$('usersSearch').addEventListener('input', renderUsers);
$('usersReload').addEventListener('click', async () => { try{ await loadUsers(); renderUsers(); renderDashboard(); toast('تم التحديث'); }catch(ex){ toast(ex.message); } });
$('usersCsv').addEventListener('click', () => {
  if(!USERS.length) return toast('لا توجد بيانات للتصدير');
  const cols = ['date','name','phone','email','job','gov','note'];
  const head = ['التاريخ','الاسم','الهاتف','البريد','الصفة','المحافظة','ملاحظات'];
  const rows = [head].concat(USERS.map(u => cols.map(c => u[c] == null ? '' : String(u[c]))));
  const csv = '﻿' + rows.map(r => r.map(v => '"' + v.replace(/"/g,'""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
  a.download = 'registrations.csv'; a.click();
});

/* ---------- العرض ---------- */
const titles = {dashboard:'الرئيسية', users:'المسجلون', list:'إدارة المقالات', editor:'محرر المقالات'};
function switchView(name){
  document.querySelectorAll('.admin-view').forEach(v => v.style.display = 'none');
  $('view-' + name).style.display = 'block';
  $('viewTitle').textContent = titles[name] || '';
  document.querySelectorAll('.sb-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  closeSidebar();
  if(name === 'dashboard') renderDashboard();
  if(name === 'users') renderUsers();
  if(name === 'list') renderTable();
  if(name === 'editor' && !$('editId').value) resetForm();
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));

const badge = a => `<span class="badge ${a.status==='published'?'pub':'draft'}">${a.status==='published'?'منشور':'مسودة'}</span>`;
function renderDashboard(){
  const pub = ARTS.filter(a => a.status === 'published');
  $('statTotal').textContent = ARTS.length;
  $('statPub').textContent = pub.length;
  $('statDraft').textContent = ARTS.length - pub.length;
  $('statUsers').textContent = session && session.mode === 'api' ? USERS.length : '—';
  const recent = ARTS.slice().sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0,5);
  $('recentBody').innerHTML = recent.map(a => `<tr><td class="td-title"><b>${esc(a.title)}</b></td><td><span class="badge cat">${esc(a.category)}</span></td><td>${badge(a)}</td><td>${fmtDate(a.date)}</td></tr>`).join('');
}
function renderTable(){
  const list = ARTS.slice().sort((a,b) => new Date(b.date) - new Date(a.date));
  $('listCount').textContent = list.length;
  const body = $('articlesBody');
  if(!list.length){ body.innerHTML = `<tr><td colspan="5"><div class="empty-state">لا توجد مقالات بعد</div></td></tr>`; return; }
  body.innerHTML = list.map(a => `
    <tr>
      <td class="td-title"><b>${esc(a.title)}</b><span>${esc(a.excerpt)}</span></td>
      <td><span class="badge cat">${esc(a.category)}</span></td>
      <td>${badge(a)}</td>
      <td>${fmtDate(a.date)}</td>
      <td><div class="td-actions">
        <button class="act-btn edit" data-edit="${esc(a.id)}" title="تعديل"><i class="fa-solid fa-pen"></i></button>
        <button class="act-btn view" data-preview="${esc(a.id)}" title="معاينة"><i class="fa-solid fa-eye"></i></button>
        <button class="act-btn del" data-del="${esc(a.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`).join('');
  body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.edit)));
  body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => delArticle(b.dataset.del)));
  body.querySelectorAll('[data-preview]').forEach(b => b.addEventListener('click', () => window.open('articles.html#' + b.dataset.preview, '_blank')));
}

function resetForm(){
  $('articleForm').reset();
  $('editId').value = '';
  $('fDate').value = new Date().toISOString().slice(0,10);
  $('submitLabel').textContent = 'نشر المقال';
  updateImgPreview();
}
function openEditor(id){
  const a = ARTS.find(x => String(x.id) === String(id));
  if(!a) return;
  $('editId').value = a.id; $('fTitle').value = a.title; $('fExcerpt').value = a.excerpt; $('fContent').value = a.content;
  $('fCategory').value = a.category; $('fStatus').value = a.status; $('fDate').value = a.date; $('fImage').value = a.image || '';
  $('submitLabel').textContent = 'حفظ التعديلات';
  updateImgPreview();
  switchView('editor');
}
$('articleForm').addEventListener('submit', async e => {
  e.preventDefault();
  const idVal = $('editId').value;
  const prev = ARTS.find(x => String(x.id) === String(idVal)) || {};
  const a = Object.assign({}, prev, {
    id: idVal || String(Date.now()),
    title: $('fTitle').value.trim(), excerpt: $('fExcerpt').value.trim(), content: $('fContent').value.trim(),
    category: $('fCategory').value, status: $('fStatus').value,
    date: $('fDate').value || new Date().toISOString().slice(0,10), image: $('fImage').value.trim()
  });
  try{
    await saveArticle(a); await loadArticles();
    toast(idVal ? 'تم حفظ التعديلات' : (a.status === 'published' ? 'تم نشر المقال' : 'تم حفظ المسودة'));
    resetForm(); switchView('list');
  }catch(ex){ toast('تعذر الحفظ: ' + ex.message); }
});
async function delArticle(id){
  if(!confirm('هل تريد حذف هذا المقال؟')) return;
  try{ await removeArticle(id); await loadArticles(); renderTable(); renderDashboard(); toast('تم حذف المقال'); }
  catch(ex){ toast('تعذر الحذف: ' + ex.message); }
}

const fImage = $('fImage');
function updateImgPreview(){
  const box = $('imgPreview'), url = fImage.value.trim();
  box.innerHTML = '';
  if(url){ const img = new Image(); img.alt = 'معاينة'; img.src = url; img.onerror = () => { box.textContent = 'الرابط غير صالح'; }; box.appendChild(img); }
  else box.textContent = 'معاينة الصورة';
}
fImage.addEventListener('input', updateImgPreview);

let toastTimer;
function toast(msg){
  const t = $('toast'); $('toastMsg').textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

const sidebar = $('sidebar'), sbOverlay = $('sbOverlay');
function closeSidebar(){ sidebar.classList.remove('open'); sbOverlay.classList.remove('show'); }
$('sbToggle').addEventListener('click', () => { sidebar.classList.toggle('open'); sbOverlay.classList.toggle('show'); });
sbOverlay.addEventListener('click', closeSidebar);

async function refreshAll(){
  try{ await loadArticles(); }catch(ex){ toast('تعذر تحميل المقالات: ' + ex.message); ARTS = []; }
  try{ await loadUsers(); }catch(ex){ USERS = []; }
  renderDashboard(); renderTable(); renderUsers();
}

loginScreen.style.display = 'flex';
})();
