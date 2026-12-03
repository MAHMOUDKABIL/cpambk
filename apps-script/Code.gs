/**
 * قاعدة بيانات موقع مكتب محمود الباز قابيل على Google Sheets
 * --------------------------------------------------------------
 * - تحفظ تسجيلات الزوار الجدد في ورقة «المسجلون».
 * - تحفظ المقالات في ورقة «المقالات» ليراها كل الزوار.
 * - تتحقق من بيانات دخول الإدارة على الخادم، فلا تظهر كلمة المرور في كود الموقع.
 *
 * طريقة التركيب في ملف SETUP.md بنفس المجلد.
 * بيانات الدخول تُضبط من: Project Settings ثم Script properties
 *   ADMIN_USER  اسم المستخدم
 *   ADMIN_PASS  كلمة المرور
 */

var SHEET_USERS = 'المسجلون';
var SHEET_ARTICLES = 'المقالات';
var USER_COLS = ['التاريخ', 'الاسم', 'الهاتف', 'البريد', 'الصفة', 'المحافظة', 'ملاحظات', 'الصفحة'];
var ART_COLS = ['id', 'title', 'category', 'status', 'date', 'image', 'excerpt', 'content'];
var TOKEN_TTL = 60 * 60 * 2; // ساعتان

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || '';
  if (action === 'articles') {
    return json({ ok: true, articles: readArticles().filter(function (a) { return a.status === 'published'; }) });
  }
  return json({ ok: true, service: 'cpambk' });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json({ ok: false, error: 'bad_request' }); }
  var a = body.action;
  try {
    if (a === 'register') return json(register(body));
    if (a === 'login') return json(login(body));

    // كل ما بعده يحتاج تسجيل دخول
    if (!checkToken(body.token)) return json({ ok: false, error: 'auth' });
    if (a === 'users') return json({ ok: true, users: readUsers() });
    if (a === 'deleteUser') return json(deleteRow(SHEET_USERS, Number(body.row)));
    if (a === 'listArticles') return json({ ok: true, articles: readArticles() });
    if (a === 'saveArticle') return json(saveArticle(body.article));
    if (a === 'deleteArticle') return json(deleteArticle(String(body.id)));
    if (a === 'importArticles') return json(importArticles(body.articles || []));
    if (a === 'logout') { CacheService.getScriptCache().remove('tok_' + body.token); return json({ ok: true }); }
    return json({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

/* ---------- التسجيل ---------- */
function register(b) {
  var name = clean(b.name, 80), phone = String(b.phone == null ? '' : b.phone).trim().slice(0, 20);
  if (!name || !/^[0-9+ ]{8,15}$/.test(phone)) return { ok: false, error: 'invalid' };
  // منع التكرار السريع من نفس الرقم
  var cache = CacheService.getScriptCache();
  if (cache.get('reg_' + phone)) return { ok: true };
  cache.put('reg_' + phone, '1', 120);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    sheet(SHEET_USERS, USER_COLS).appendRow([
      new Date(), name, "'" + phone, clean(b.email, 120), clean(b.job, 60), clean(b.gov, 60), clean(b.note, 1000), clean(b.page, 60)
    ]);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

function readUsers() {
  var sh = sheet(SHEET_USERS, USER_COLS), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, USER_COLS.length).getValues().map(function (r, i) {
    return { row: i + 2, date: r[0] instanceof Date ? r[0].toISOString() : String(r[0]), name: r[1], phone: String(r[2]).replace(/^'/, ''), email: r[3], job: r[4], gov: r[5], note: r[6], page: r[7] };
  }).reverse();
}

/* ---------- الدخول ---------- */
function login(b) {
  var p = PropertiesService.getScriptProperties();
  var U = p.getProperty('ADMIN_USER'), P = p.getProperty('ADMIN_PASS');
  if (!U || !P) return { ok: false, error: 'not_configured' };
  // إبطاء المحاولات المتكررة
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails') || 0);
  if (fails >= 8) return { ok: false, error: 'locked' };
  if (String(b.user) !== U || String(b.pass) !== P) {
    cache.put('fails', String(fails + 1), 600);
    Utilities.sleep(800);
    return { ok: false, error: 'wrong' };
  }
  var token = Utilities.getUuid();
  cache.put('tok_' + token, '1', TOKEN_TTL);
  return { ok: true, token: token };
}
function checkToken(t) { return !!t && CacheService.getScriptCache().get('tok_' + t) === '1'; }

/* ---------- المقالات ---------- */
function readArticles() {
  var sh = sheet(SHEET_ARTICLES, ART_COLS), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, ART_COLS.length).getValues().map(function (r) {
    var o = {}; ART_COLS.forEach(function (k, i) { o[k] = r[i] instanceof Date ? Utilities.formatDate(r[i], 'Africa/Cairo', 'yyyy-MM-dd') : String(r[i]); });
    return o;
  }).filter(function (a) { return a.id; });
}
function articleRow(a) {
  return ART_COLS.map(function (k) { return k === 'content' ? clean(a[k], 40000) : clean(a[k], 2000); });
}
function saveArticle(a) {
  if (!a || !a.title) return { ok: false, error: 'invalid' };
  if (!a.id) a.id = String(Date.now());
  var sh = sheet(SHEET_ARTICLES, ART_COLS);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var i = ids.indexOf(String(a.id));
    if (i > -1) sh.getRange(i + 2, 1, 1, ART_COLS.length).setValues([articleRow(a)]);
    else sh.appendRow(articleRow(a));
  } finally { lock.releaseLock(); }
  return { ok: true, id: a.id };
}
function deleteArticle(id) {
  var sh = sheet(SHEET_ARTICLES, ART_COLS);
  if (sh.getLastRow() < 2) return { ok: true };
  var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
  var i = ids.indexOf(id);
  if (i > -1) sh.deleteRow(i + 2);
  return { ok: true };
}
function importArticles(list) {
  if (readArticles().length) return { ok: true, skipped: true };
  list.forEach(function (a) { saveArticle(a); });
  return { ok: true };
}

/* ---------- أدوات ---------- */
function deleteRow(name, row) {
  var sh = sheet(name, USER_COLS);
  if (row >= 2 && row <= sh.getLastRow()) sh.deleteRow(row);
  return { ok: true };
}
function sheet(name, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(cols);
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
  }
  return sh;
}
// يمنع تنفيذ الصيغ إذا بدأ النص بعلامة = أو + أو - أو @
function clean(v, max) {
  var s = String(v == null ? '' : v).trim().slice(0, max || 500);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
