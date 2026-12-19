/* متابعة أوامر الشغل · واجهة البرنامج */
(function () {
  var API = window.WO_API;
  var S = { me: null, users: [], userMap: {}, clients: [], statuses: [], workTypes: [], permList: [] };
  var F = { q: '', status: '', assignee: '', archived: false, special: '' };
  var STALE_DAYS = 14;
  var CACHE_KEY = 'wo_cache_v1';
  var D = {};          // ملفات العملاء المحملة: معرف العميل -> {client, updates}
  var lastUsers = null, lastRecent = null;
  var pending = 0;

  function saveCache() {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ me: S.me, users: S.users, clients: S.clients, statuses: S.statuses, workTypes: S.workTypes, permList: S.permList }));
    } catch (e) { /* المتصفح ممتلئ أو يمنع الحفظ: نكمل بدون نسخة محلية */ }
  }
  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; }
  }
  function clearCache() {
    try { localStorage.removeItem(CACHE_KEY); } catch (e) { /* لا شيء */ }
    D = {}; lastUsers = null; lastRecent = null;
  }
  function setSync(n) {
    pending = Math.max(0, pending + n);
    var el = document.getElementById('sync');
    if (el) el.hidden = pending === 0;
  }

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- تواريخ ---------- */
  function fmtDay(d) { if (!d) return ''; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function fmtTime(iso) {
    if (!iso) return '';
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(iso));
    var o = {}; parts.forEach(function (x) { o[x.type] = x.value; });
    return o.day + '/' + o.month + '/' + o.year + ' ' + o.hour + ':' + o.minute + ' ' + (String(o.dayPeriod).toLowerCase() === 'pm' ? 'م' : 'ص');
  }
  function dayDiff(day) { // عدد الأيام من اليوم حتى هذا التاريخ
    var t = API.today();
    return Math.round((Date.parse(day + 'T00:00:00Z') - Date.parse(t + 'T00:00:00Z')) / 86400000);
  }
  function isoDay(iso) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(iso)); }
  function ago(iso) {
    if (!iso) return '';
    var n = -dayDiff(isoDay(iso));
    if (n <= 0) return 'اليوم';
    if (n === 1) return 'أمس';
    if (n === 2) return 'منذ يومين';
    if (n <= 10) return 'منذ ' + n + ' أيام';
    return 'منذ ' + n + ' يوما';
  }
  function dueHtml(day) {
    if (!day) return '';
    var n = dayDiff(day);
    var cls = n < 0 ? 'late' : n <= 3 ? 'soon' : '';
    var note = n < 0 ? ' (متأخر ' + (-n) + ' يوم)' : n === 0 ? ' (اليوم)' : n === 1 ? ' (غدا)' : '';
    return '<span class="due ' + cls + '">' + fmtDay(day) + note + '</span>';
  }
  function isLate(c) { return c.dueDate && c.status !== 'مكتمل' && dayDiff(c.dueDate) < 0; }
  function isStale(c) { return c.status !== 'مكتمل' && c.lastUpdateAt && -dayDiff(isoDay(c.lastUpdateAt)) > STALE_DAYS; }

  var STATUS_CLASS = { 'جديد': 's-new', 'جاري العمل': 's-work', 'في انتظار العميل': 's-wait', 'في انتظار جهة حكومية': 's-gov', 'متوقف': 's-stop', 'مكتمل': 's-done' };
  function badge(s) { return s ? '<span class="badge ' + (STATUS_CLASS[s] || '') + '">' + esc(s) + '</span>' : ''; }
  function uname(id) { return S.userMap[id] ? S.userMap[id].name : 'مستخدم محذوف'; }
  function can(p) { return S.me && S.me.perms && S.me.perms[p]; }

  /* ---------- رسائل ---------- */
  var toastTimer;
  function toast(msg, err) {
    var t = $('#toast');
    t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, err ? 5000 : 2500);
  }

  function call(action, data) {
    setSync(1);
    return API.call(action, data).then(function (r) {
      setSync(-1);
      if (!r || !r.ok) {
        if (r && r.error === 'auth') { logoutLocal(); }
        var e = new Error((r && r.message) || 'حدث خطأ');
        e.code = r && r.error;
        throw e;
      }
      return r;
    });
  }

  function busy(btn, on) { if (btn) btn.disabled = on; }

  /* ---------- نافذة منبثقة ---------- */
  function openModal(title, html) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#modal').hidden = false;
    var first = $('#modal-body input, #modal-body textarea, #modal-body select');
    if (first) setTimeout(function () { first.focus(); }, 30);
  }
  function confirmBox(msg, okLabel, onOk) {
    openModal('تأكيد', '<p>' + esc(msg) + '</p><div class="form-foot"><button type="button" class="btn primary" id="cf-ok">' + esc(okLabel) + '</button><button type="button" class="btn" data-close>إلغاء</button></div>');
    $('#cf-ok').addEventListener('click', function () { closeModal(); onOk(); });
  }
  function closeModal() { $('#modal').hidden = true; $('#modal-body').innerHTML = ''; }
  document.addEventListener('click', function (e) {
    if (e.target.matches('[data-close]') || e.target.id === 'modal') closeModal();
    if (!e.target.closest('.me')) $('#me-menu').hidden = true;
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  /* ---------- الدخول ---------- */
  function showLogin() {
    $('#app').hidden = true; $('#login').hidden = false;
    $('#login-form').username.focus();
  }

  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = $('button', f), err = $('#login-error');
    err.hidden = true; busy(btn, true);
    API.call('login', { username: f.username.value, password: f.password.value }).then(function (r) {
      busy(btn, false);
      if (!r.ok) { err.textContent = r.message; err.hidden = false; return; }
      clearCache();
      API.setToken(r.token);
      f.password.value = '';
      start();
    });
  });

  function logoutLocal() {
    API.setToken(null);
    clearCache();
    S.me = null;
    showLogin();
  }

  $('#btn-logout').addEventListener('click', function () {
    API.call('logout', {}).then(logoutLocal);
  });
  $('#me-btn').addEventListener('click', function () { $('#me-menu').hidden = !$('#me-menu').hidden; });
  $('#btn-password').addEventListener('click', function () {
    $('#me-menu').hidden = true;
    openModal('تغيير كلمة المرور',
      '<form id="pw-form">' +
      '<label>كلمة المرور الحالية<input type="password" name="old" required autocomplete="current-password" dir="ltr"></label>' +
      '<label>كلمة المرور الجديدة (8 حروف على الأقل)<input type="password" name="n1" required minlength="8" autocomplete="new-password" dir="ltr"></label>' +
      '<label>اكتبها مرة أخرى<input type="password" name="n2" required minlength="8" autocomplete="new-password" dir="ltr"></label>' +
      '<div class="form-foot"><button class="btn primary">حفظ</button><button type="button" class="btn" data-close>إلغاء</button></div></form>');
    $('#pw-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (f.n1.value !== f.n2.value) { toast('كلمتا المرور غير متطابقتين', true); return; }
      busy($('button', f), true);
      call('changePassword', { oldPassword: f.old.value, newPassword: f.n1.value })
        .then(function () { closeModal(); toast('تم تغيير كلمة المرور'); })
        .catch(function (er) { busy($('button', f), false); toast(er.message, true); });
    });
  });

  if (API.demo) {
    $('#demo-bar').hidden = false;
    $('#demo-reset').addEventListener('click', function () { API.resetDemo(); location.hash = '#/'; location.reload(); });
  }

  /* ---------- بدء التشغيل ---------- */
  function applyLoad(r, fromCache) {
    S.me = r.me; S.users = r.users; S.clients = r.clients; S.statuses = r.statuses; S.workTypes = r.workTypes; S.permList = r.permList;
    setUsers(r.users);
    if (!fromCache) saveCache();
  }
  function setUsers(list) {
    S.users = list;
    S.userMap = {}; list.forEach(function (u) { S.userMap[u.id] = u; });
  }

  function refresh() { return call('load').then(function (r) { applyLoad(r); }); }

  function onListPage() { var h = location.hash.replace(/^#\/?/, ''); return h === '' && $('#modal').hidden; }

  function showShell() {
    $('#me-btn').textContent = S.me.name + ' ▾';
    $('#nav-admin').hidden = !can('admin');
    $('#tab-admin').hidden = !can('admin');
  }

  function start() {
    $('#login').hidden = true;
    $('#app').hidden = false;
    var cached = readCache();
    if (cached && cached.me) {
      // نعرض آخر نسخة محفوظة فورا، ونحدثها من الشيت في الخلفية
      applyLoad(cached, true);
      showShell();
      route();
      refresh().then(function () {
        showShell();
        if (onListPage()) renderClientsPreserving();
      }).catch(function (e) { if (e.code !== 'auth') toast(e.message, true); });
      return;
    }
    $('#view').innerHTML = '<div class="loading">جاري التحميل...</div>';
    refresh().then(function () {
      showShell();
      route();
    }).catch(function (e) { if (e.code !== 'auth') toast(e.message, true); });
  }

  // إعادة رسم قائمة العملاء بدون فقد ما كتبه المستخدم في البحث
  function renderClientsPreserving() {
    var q = $('#f-q'), focused = q && document.activeElement === q;
    viewClients();
    if (focused && $('#f-q')) { $('#f-q').focus(); var v = $('#f-q').value; $('#f-q').setSelectionRange(v.length, v.length); }
  }

  function upsertClient(c) {
    var found = false;
    S.clients = S.clients.map(function (x) { if (x.id === c.id) { found = true; return c; } return x; });
    if (!found) S.clients.unshift(c);
    if (D[c.id]) D[c.id].client = c;
    saveCache();
  }

  window.addEventListener('hashchange', function () { if (S.me) route(); });

  function route() {
    closeModal();
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    var nav = 'clients';
    if (parts[0] === 'c' && parts[1]) { viewClient(decodeURIComponent(parts[1])); }
    else if (parts[0] === 'recent') { nav = 'recent'; viewRecent(); }
    else if (parts[0] === 'admin' && can('admin')) { nav = 'admin'; viewAdmin(); }
    else { viewClients(); }
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === nav); });
    $('#fab-new').hidden = !(nav === 'clients' && parts[0] !== 'c' && can('add_client'));
    window.scrollTo(0, 0);
  }

  /* ---------- قائمة العملاء ---------- */
  function filtered() {
    var q = F.q.trim().toLowerCase();
    return S.clients.filter(function (c) {
      if (!F.archived && c.archived) return false;
      if (F.archived && !c.archived) return false;
      if (F.status && c.status !== F.status) return false;
      if (F.assignee && c.assignees.indexOf(F.assignee) < 0) return false;
      if (F.special === 'late' && !isLate(c)) return false;
      if (F.special === 'stale' && !isStale(c)) return false;
      if (F.special === 'mine' && c.assignees.indexOf(S.me.id) < 0) return false;
      if (F.special === 'open' && c.status === 'مكتمل') return false;
      if (q) {
        var hay = [c.name, c.fileNo, c.taxId, c.phone, c.workType, c.nextStep, c.lastUpdateText].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function (a, b) { return (b.lastUpdateAt || '') < (a.lastUpdateAt || '') ? -1 : 1; });
  }

  function viewClients() {
    var active = S.clients.filter(function (c) { return !c.archived; });
    var stats = [
      ['', 'كل العملاء', active.length],
      ['open', 'ملفات مفتوحة', active.filter(function (c) { return c.status !== 'مكتمل'; }).length],
      ['mine', 'المسؤول عنها أنا', active.filter(function (c) { return c.assignees.indexOf(S.me.id) >= 0; }).length],
      ['late', 'مواعيد متأخرة', active.filter(isLate).length, 'warn'],
      ['stale', 'بدون تحديث من ' + STALE_DAYS + ' يوما', active.filter(isStale).length, 'warn']
    ];
    var html = '<div class="page-head"><h1>العملاء</h1><div class="actions">' +
      (can('export') ? '<button class="btn" id="btn-export">تصدير إلى Excel</button>' : '') +
      (can('add_client') ? '<button class="btn primary" id="btn-new">+ عميل جديد</button>' : '') +
      '</div></div>' +
      '<div class="stats">' + stats.map(function (s) {
        return '<button class="stat ' + (s[3] && s[2] ? s[3] : '') + (F.special === s[0] && !F.archived ? ' on' : '') + '" data-special="' + s[0] + '"><b>' + s[2] + '</b><span>' + s[1] + '</span></button>';
      }).join('') + '</div>' +
      '<div class="filters">' +
      '<input class="search" id="f-q" type="search" placeholder="بحث باسم العميل أو رقم الملف أو التليفون أو نص التحديث" value="' + esc(F.q) + '">' +
      '<select id="f-status"><option value="">كل الحالات</option>' + S.statuses.map(function (s) { return '<option' + (F.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
      '<select id="f-assignee"><option value="">كل المسؤولين</option>' + S.users.filter(function (u) { return u.active; }).map(function (u) { return '<option value="' + esc(u.id) + '"' + (F.assignee === u.id ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') + '</select>' +
      '<label class="check"><input type="checkbox" id="f-arch"' + (F.archived ? ' checked' : '') + '> الأرشيف</label>' +
      '</div><div class="cards" id="list"></div>';
    $('#view').innerHTML = html;
    renderList();

    $('#f-q').addEventListener('input', function (e) { F.q = e.target.value; renderList(); });
    $('#f-status').addEventListener('change', function (e) { F.status = e.target.value; renderList(); });
    $('#f-assignee').addEventListener('change', function (e) { F.assignee = e.target.value; renderList(); });
    $('#f-arch').addEventListener('change', function (e) { F.archived = e.target.checked; renderList(); });
    $$('.stat').forEach(function (b) {
      b.addEventListener('click', function () {
        F.special = b.getAttribute('data-special'); F.archived = false;
        viewClients();
      });
    });
    if ($('#btn-new')) $('#btn-new').addEventListener('click', function () { clientForm(null); });
    if ($('#btn-export')) $('#btn-export').addEventListener('click', exportCsv);
  }

  function renderList() {
    var list = filtered();
    var el = $('#list');
    if (!list.length) {
      el.innerHTML = '<div class="empty">' + (S.clients.length ? 'لا يوجد عملاء بهذا البحث' : 'لا يوجد عملاء بعد. اضغط «عميل جديد» لإضافة أول ملف.') + '</div>';
      return;
    }
    el.innerHTML = list.map(function (c) {
      var who = c.assignees.map(uname).join('، ');
      return '<a class="card" href="#/c/' + encodeURIComponent(c.id) + '">' +
        '<div class="row1"><h3>' + esc(c.name) + '</h3>' + (c.fileNo ? '<span class="fileno">ملف ' + esc(c.fileNo) + '</span>' : '') + badge(c.status) + (c.archived ? '<span class="badge arch">مؤرشف</span>' : '') + '</div>' +
        '<div class="meta">' +
        (c.workType ? '<span>' + esc(c.workType) + '</span>' : '') +
        (who ? '<span>المسؤول: ' + esc(who) + '</span>' : '') +
        (c.nextStep ? '<span>الخطوة القادمة: ' + esc(c.nextStep) + (c.dueDate ? ' · ' + dueHtml(c.dueDate) : '') + '</span>' : (c.dueDate ? '<span>الموعد: ' + dueHtml(c.dueDate) + '</span>' : '')) +
        '</div>' +
        (c.lastUpdateText ? '<div class="last">' + esc(c.lastUpdateText) + ' <small class="' + (isStale(c) ? 'stale' : '') + '">· ' + esc(uname(c.lastUpdateBy)) + ' · ' + ago(c.lastUpdateAt) + '</small></div>' : '') +
        '</a>';
    }).join('');
  }

  /* ---------- نموذج العميل ---------- */
  function clientForm(c) {
    var isNew = !c;
    c = c || { status: 'جديد', assignees: [S.me.id] };
    var html = '<form id="client-form">' +
      '<label>اسم العميل *<input name="name" required value="' + esc(c.name) + '"></label>' +
      '<div class="two"><label>رقم الملف<input name="fileNo" value="' + esc(c.fileNo) + '"></label>' +
      '<label>نوع الشغل<input name="workType" list="work-types" value="' + esc(c.workType) + '"></label></div>' +
      '<datalist id="work-types">' + S.workTypes.map(function (w) { return '<option value="' + esc(w) + '">'; }).join('') + '</datalist>' +
      '<div class="two"><label>رقم التسجيل الضريبي<input name="taxId" dir="ltr" value="' + esc(c.taxId) + '"></label>' +
      '<label>التليفون<input name="phone" dir="ltr" value="' + esc(c.phone) + '"></label></div>' +
      '<label>الحالة<select name="status">' + S.statuses.map(function (s) { return '<option' + (c.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      (isNew ? '<div class="two"><label>الخطوة القادمة<input name="nextStep"></label><label>موعدها<input type="date" name="dueDate"></label></div>' : '') +
      '<label>المسؤولون عن الملف</label><div class="perm-list">' +
      S.users.filter(function (u) { return u.active || c.assignees.indexOf(u.id) >= 0; }).map(function (u) {
        return '<label class="check"><input type="checkbox" name="assignees" value="' + esc(u.id) + '"' + (c.assignees.indexOf(u.id) >= 0 ? ' checked' : '') + '> ' + esc(u.name) + '</label>';
      }).join('') + '</div>' +
      '<label>ملاحظات ثابتة عن العميل<textarea name="notes">' + esc(c.notes) + '</textarea></label>' +
      '<div class="form-foot"><button class="btn primary">' + (isNew ? 'إضافة العميل' : 'حفظ التعديل') + '</button><button type="button" class="btn" data-close>إلغاء</button></div></form>';
    openModal(isNew ? 'عميل جديد' : 'تعديل بيانات العميل', html);
    $('#client-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var data = {
        id: c.id || '', name: f.name.value, fileNo: f.fileNo.value, workType: f.workType.value, taxId: f.taxId.value,
        phone: f.phone.value, status: f.status.value, notes: f.notes.value,
        assignees: $$('input[name=assignees]:checked', f).map(function (x) { return x.value; })
      };
      if (isNew) { data.nextStep = f.nextStep.value; data.dueDate = f.dueDate.value; }
      busy($('button', f), true);
      call('saveClient', { client: data }).then(function (r) {
        upsertClient(r.client);
        closeModal();
        toast(isNew ? 'تمت إضافة العميل' : 'تم حفظ البيانات');
        if (isNew) location.hash = '#/c/' + encodeURIComponent(r.client.id);
        else if (D[r.client.id]) renderClient(D[r.client.id]);
        else route();
      }).catch(function (er) { busy($('button', f), false); toast(er.message, true); });
    });
  }

  /* ---------- صفحة العميل ---------- */
  function currentClientId() {
    var m = location.hash.match(/^#\/c\/(.+)$/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function viewClient(id) {
    // نعرض فورا ما عندنا (الملف المحمل قبل كده، أو بيانات العميل من القائمة)، ثم نجيب الجديد من الشيت
    var summary = S.clients.filter(function (x) { return x.id === id; })[0];
    if (D[id]) renderClient(D[id]);
    else if (summary) renderClient({ client: summary, updates: null });
    else $('#view').innerHTML = '<div class="loading">جاري تحميل ملف العميل...</div>';
    var before = D[id] ? JSON.stringify(D[id]) : '';
    call('client', { id: id }).then(function (r) {
      if (currentClientId() !== id) { D[id] = r; return; }
      if (JSON.stringify(r) === before) return;
      var uf = $('#update-form');
      if (uf && uf.text.value.trim()) { D[id] = r; upsertClient(r.client); return; }
      renderClient(r);
    }).catch(function (e) {
      if (currentClientId() !== id) return;
      if (D[id] || summary) toast(e.message, true);
      else $('#view').innerHTML = '<div class="empty">' + esc(e.message) + '<br><a href="#/">رجوع للعملاء</a></div>';
    });
  }

  function renderClient(r) {
    var c = r.client, loadingUps = !r.updates, ups = r.updates || [];
    if (!loadingUps) { D[c.id] = r; upsertClient(c); }
    var who = c.assignees.map(uname).join('، ') || 'لم يحدد';
    var html = '<a href="#/" class="back no-print">→ كل العملاء</a>' +
      '<div class="print-only"><h1>سجل ملف العميل</h1><p class="muted">مكتب محمود الباز قابيل · طبع في ' + fmtTime(new Date().toISOString()) + '</p></div>' +
      '<div class="page-head"><div><h1>' + esc(c.name) + '</h1><div class="row1">' + badge(c.status) + (c.archived ? '<span class="badge arch">مؤرشف</span>' : '') + (c.fileNo ? '<span class="fileno">ملف رقم ' + esc(c.fileNo) + '</span>' : '') + '</div></div>' +
      '<div class="actions no-print">' +
      (can('export') ? '<button class="btn" id="btn-print">طباعة السجل</button>' : '') +
      (can('edit_client') ? '<button class="btn" id="btn-edit">تعديل البيانات</button>' : '') +
      (can('archive_client') ? '<button class="btn" id="btn-arch">' + (c.archived ? 'إعادة من الأرشيف' : 'نقل للأرشيف') + '</button>' : '') +
      '</div></div>' +
      '<div class="client-grid"><div>' +
      '<div class="panel"><h2>بيانات الملف</h2><dl class="facts">' +
      fact('نوع الشغل', c.workType) + fact('رقم التسجيل الضريبي', c.taxId) + fact('التليفون', c.phone) +
      '<dt>المسؤول</dt><dd>' + esc(who) + '</dd>' +
      '<dt>فتح الملف</dt><dd>' + fmtTime(c.createdAt) + '<br><span class="muted small">بواسطة ' + esc(uname(c.createdBy)) + '</span></dd>' +
      '<dt>عدد التحديثات</dt><dd>' + (loadingUps ? '...' : ups.filter(function (u) { return !u.deleted; }).length) + '</dd>' +
      '</dl>' +
      (c.nextStep || c.dueDate ? '<div class="next-box"><b>الخطوة القادمة:</b> ' + esc(c.nextStep || '') + (c.dueDate ? '<br>الموعد: ' + dueHtml(c.dueDate) : '') + '</div>' : '') +
      (c.notes ? '<div class="next-box"><b>ملاحظات:</b><div style="white-space:pre-wrap">' + esc(c.notes) + '</div></div>' : '') +
      '</div>' +
      (can('add_update') && !c.archived ? updateFormHtml(c) : '') +
      (can('admin') ? ledgerHtml(r.ledger, loadingUps) : '') +
      '</div>' +
      '<div class="panel"><h2>سجل الملف' + (loadingUps ? '' : ' (' + ups.filter(function (u) { return !u.deleted; }).length + ')') + '</h2><div class="timeline">' +
      (loadingUps ? '<p class="muted">جاري تحميل السجل...</p>' : ups.length ? ups.map(tlItem).join('') : '<p class="muted">لا توجد تحديثات بعد.</p>') +
      '</div></div></div>';
    $('#view').innerHTML = html;

    if ($('#btn-print')) $('#btn-print').addEventListener('click', function () { window.print(); });
    if ($('#btn-edit')) $('#btn-edit').addEventListener('click', function () { clientForm(c); });
    if ($('#btn-arch')) $('#btn-arch').addEventListener('click', function () {
      confirmBox(c.archived ? 'إعادة العميل من الأرشيف؟' : 'نقل العميل للأرشيف؟ سيبقى سجله محفوظا بالكامل ويمكن إعادته في أي وقت.', c.archived ? 'إعادة' : 'نقل للأرشيف', function () {
        call('archiveClient', { id: c.id, archived: !c.archived }).then(function (res) {
          upsertClient(res.client);
          toast('تم');
          if (currentClientId() === c.id) renderClient({ client: res.client, updates: r.updates });
        }).catch(function (e) { toast(e.message, true); });
      });
    });

    var uf = $('#update-form');
    if (uf) uf.addEventListener('submit', function (e) {
      e.preventDefault();
      busy($('button', uf), true);
      call('addUpdate', {
        clientId: c.id, text: uf.text.value, eventDate: uf.eventDate.value, status: uf.status.value,
        nextStep: uf.nextStep.value, dueDate: uf.dueDate.value
      }).then(function (res) {
        toast('تم حفظ التحديث');
        if (currentClientId() === c.id) renderClient(res); else { D[c.id] = res; upsertClient(res.client); }
      }).catch(function (er) { busy($('button', uf), false); toast(er.message, true); });
    });

    $$('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var u = ups.filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0];
        editUpdateForm(u);
      });
    });
    $$('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        confirmBox('حذف هذا التحديث؟ سيبقى ظاهرا للمدير على أنه محذوف.', 'حذف', function () {
          call('deleteUpdate', { id: b.getAttribute('data-del') }).then(function (res) { toast('تم الحذف'); renderClient(res); })
            .catch(function (e) { toast(e.message, true); });
        });
      });
    });
    $$('[data-hist]').forEach(function (b) {
      b.addEventListener('click', function () { var h = $('#hist-' + b.getAttribute('data-hist')); h.hidden = !h.hidden; });
    });

    var lf = $('#ledger-form');
    if (lf) lf.addEventListener('submit', function (e) {
      e.preventDefault();
      busy($('button', lf), true);
      var kind = lf.type.value;
      call('addEntry', {
        clientId: c.id, type: kind, amount: lf.amount.value, entryDate: lf.entryDate.value, description: lf.description.value
      }).then(function (res) {
        toast(kind === 'in' ? 'تم تسجيل الوارد' : 'تم تسجيل المنصرف');
        if (currentClientId() === c.id) renderClient(res); else { D[c.id] = res; upsertClient(res.client); }
      }).catch(function (er) { busy($('button', lf), false); toast(er.message, true); });
    });
    $$('[data-del-entry]').forEach(function (b) {
      b.addEventListener('click', function () {
        confirmBox('حذف هذا المبلغ من حسابات العميل؟', 'حذف', function () {
          call('deleteEntry', { id: b.getAttribute('data-del-entry') }).then(function (res) { toast('تم الحذف'); renderClient(res); })
            .catch(function (er) { toast(er.message, true); });
        });
      });
    });
  }

  /* ---------- حسابات العميل (تظهر لمدير النظام فقط، والخادم لا يرسلها لغيره) ---------- */
  function fmtMoney(n) {
    return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function ledgerHtml(L, loading) {
    var head = '<div class="panel ledger no-print" style="margin-top:16px"><h2>حسابات العميل <span class="muted small">(تظهر لمدير النظام فقط)</span></h2>';
    if (!L) return head + '<p class="muted">' + (loading ? 'جاري تحميل الحسابات...' : 'الحسابات تشتغل بعد تحديث كود السكربت في Apps Script.') + '</p></div>';
    var bal = L.balance;
    return head +
      '<div class="ledger-sum">' +
      '<div><span>الوارد</span><b class="in">' + fmtMoney(L.totalIn) + '</b></div>' +
      '<div><span>المنصرف</span><b class="out">' + fmtMoney(L.totalOut) + '</b></div>' +
      '<div><span>الرصيد</span><b class="' + (bal < 0 ? 'out' : 'in') + '">' + fmtMoney(bal) + '</b></div>' +
      '</div>' +
      '<form id="ledger-form" class="ledger-form">' +
      '<div class="two"><label>النوع<select name="type"><option value="in">وارد (مبلغ داخل)</option><option value="out">منصرف (مبلغ خارج)</option></select></label>' +
      '<label>المبلغ (جنيه)<input name="amount" inputmode="decimal" required placeholder="0"></label></div>' +
      '<label>الوصف<input name="description" required maxlength="500" placeholder="مثال: أتعاب مراجعة 2025 أو رسوم مأمورية"></label>' +
      '<label>التاريخ<input type="date" name="entryDate" value="' + API.today() + '" required></label>' +
      '<button class="btn primary block">تسجيل المبلغ</button></form>' +
      (L.entries.length ? '<div class="ledger-list">' + L.entries.map(function (a) {
        return '<div class="ledger-row">' +
          '<div class="ledger-main"><span class="ledger-amt ' + a.type + '">' + (a.type === 'in' ? '+' : '-') + ' ' + fmtMoney(a.amount) + '</span>' +
          '<span class="ledger-desc">' + esc(a.description) + '</span></div>' +
          '<div class="ledger-meta">' + fmtDay(a.entryDate) + ' · ' + (a.type === 'in' ? 'وارد' : 'منصرف') + ' · ' + esc(uname(a.createdBy)) +
          ' <button class="link" data-del-entry="' + esc(a.id) + '">حذف</button></div></div>';
      }).join('') + '</div>' : '<p class="muted small" style="margin-top:10px">لا توجد مبالغ مسجلة بعد.</p>') +
      '</div>';
  }

  function fact(k, v) { return v ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : ''; }

  function updateFormHtml(c) {
    return '<form class="panel no-print" id="update-form" style="margin-top:16px"><h2>إضافة تحديث</h2>' +
      '<label>ما الذي حدث في الملف؟<textarea name="text" required placeholder="مثال: استلمنا الدفاتر من العميل وبدأنا المراجعة"></textarea></label>' +
      '<div class="two"><label>تاريخ الحدث<input type="date" name="eventDate" value="' + API.today() + '" required></label>' +
      '<label>وصلنا لإيه (الحالة)<select name="status">' + S.statuses.map(function (s) { return '<option' + (c.status === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="two"><label>الخطوة القادمة<input name="nextStep" value="' + esc(c.nextStep) + '"></label>' +
      '<label>موعدها<input type="date" name="dueDate" value="' + esc(c.dueDate) + '"></label></div>' +
      '<button class="btn primary block">حفظ التحديث</button></form>';
  }

  function tlItem(u) {
    var foot = ['سجله ' + esc(uname(u.userId)) + ' في ' + fmtTime(u.createdAt)];
    if (u.editedAt) foot.push('عدل في ' + fmtTime(u.editedAt) + ' بواسطة ' + esc(uname(u.editedBy)) + (u.history.length ? ' <button class="link" data-hist="' + esc(u.id) + '">النسخ السابقة</button>' : ''));
    if (u.deleted) foot.push('حذفه ' + esc(uname(u.deletedBy)) + ' في ' + fmtTime(u.deletedAt));
    if (u.canEdit) foot.push('<button class="link" data-edit="' + esc(u.id) + '">تعديل</button> <button class="link" data-del="' + esc(u.id) + '">حذف</button>');
    return '<div class="tl-item' + (u.deleted ? ' deleted' : '') + '">' +
      '<div class="tl-head"><span class="date">' + fmtDay(u.eventDate) + '</span>' + badge(u.status) + (u.deleted ? '<span class="badge s-stop">محذوف</span>' : '') + '</div>' +
      '<div class="tl-text">' + esc(u.text) + '</div>' +
      (u.nextStep ? '<div class="tl-next">الخطوة القادمة: ' + esc(u.nextStep) + (u.dueDate ? ' · ' + fmtDay(u.dueDate) : '') + '</div>' : '') +
      '<div class="tl-foot">' + foot.join('<span>·</span>') + '</div>' +
      (u.history.length ? '<div class="hist" id="hist-' + esc(u.id) + '" hidden>' + u.history.slice().reverse().map(function (h) {
        return '<div><b>' + fmtDay(h.eventDate) + '</b> · ' + esc(uname(h.by)) + ' · ' + fmtTime(h.at) + '<div style="white-space:pre-wrap">' + esc(h.text) + '</div></div>';
      }).join('<hr>') + '</div>' : '') +
      '</div>';
  }

  function editUpdateForm(u) {
    openModal('تعديل التحديث',
      '<form id="eu-form"><label>ما الذي حدث<textarea name="text" required>' + esc(u.text) + '</textarea></label>' +
      '<label>تاريخ الحدث<input type="date" name="eventDate" value="' + esc(u.eventDate) + '"></label>' +
      '<p class="muted small">النص القديم يبقى محفوظا في «النسخ السابقة».</p>' +
      '<div class="form-foot"><button class="btn primary">حفظ</button><button type="button" class="btn" data-close>إلغاء</button></div></form>');
    $('#eu-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      busy($('button', f), true);
      call('editUpdate', { id: u.id, text: f.text.value, eventDate: f.eventDate.value }).then(function (res) {
        closeModal(); toast('تم التعديل'); renderClient(res);
      }).catch(function (er) { busy($('button', f), false); toast(er.message, true); });
    });
  }

  /* ---------- آخر التحديثات ---------- */
  function viewRecent() {
    if (lastRecent) renderRecent(lastRecent);
    else $('#view').innerHTML = '<div class="page-head"><h1>آخر التحديثات</h1></div><div class="loading">جاري التحميل...</div>';
    call('recent', { limit: 150 }).then(function (r) {
      lastRecent = r;
      if (location.hash === '#/recent') renderRecent(r);
    }).catch(function (e) { toast(e.message, true); });
  }

  function renderRecent(r) {
      var html = '<div class="page-head"><h1>آخر التحديثات</h1><span class="muted small">آخر ما كتبه فريق المكتب على كل الملفات</span></div>';
      html += r.updates.length ? '<div class="cards">' + r.updates.map(function (u) {
        return '<a class="card recent-item" href="#/c/' + encodeURIComponent(u.clientId) + '"><div class="when">' + fmtTime(u.createdAt) + '<br>' + esc(uname(u.userId)) + '</div>' +
          '<div><div class="row1"><h3>' + esc(u.clientName) + '</h3>' + badge(u.status) + '<span class="fileno">' + fmtDay(u.eventDate) + '</span></div><div class="tl-text">' + esc(u.text) + '</div></div></a>';
      }).join('') + '</div>' : '<div class="empty">لا توجد تحديثات بعد</div>';
      $('#view').innerHTML = html;
  }

  /* ---------- لوحة الأدمن ---------- */
  function viewAdmin() {
    if (lastUsers) renderAdmin(lastUsers);
    else $('#view').innerHTML = '<div class="loading">جاري التحميل...</div>';
    call('users').then(function (r) {
      lastUsers = r;
      if (location.hash === '#/admin' && $('#modal').hidden) renderAdmin(r);
    }).catch(function (e) { toast(e.message, true); });
  }

  function renderAdmin(r) {
      var html = '<div class="page-head"><h1>المستخدمين والصلاحيات</h1><button class="btn primary" id="btn-new-user">+ مستخدم جديد</button></div>' +
        '<div style="overflow-x:auto"><table class="users"><thead><tr><th>الاسم</th><th>اسم الدخول</th><th>النوع</th><th>الحالة</th><th>آخر دخول</th><th></th></tr></thead><tbody>' +
        r.users.map(function (u) {
          return '<tr><td>' + esc(u.name) + '</td><td dir="ltr" style="text-align:right">' + esc(u.username) + '</td><td>' + (u.role === 'admin' ? 'مدير (كل الصلاحيات)' : 'مستخدم') + '</td>' +
            '<td>' + (u.active ? '<span class="badge s-done">نشط</span>' : '<span class="badge arch">موقوف</span>') + '</td>' +
            '<td class="small">' + (u.lastLoginAt ? fmtTime(u.lastLoginAt) : '<span class="muted">لم يدخل بعد</span>') + '</td>' +
            '<td><button class="btn" data-user="' + esc(u.id) + '">تعديل</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="muted small" style="margin-top:12px">المستخدم الموقوف لا يستطيع الدخول، وتبقى تحديثاته محفوظة باسمه في سجل العملاء.</p>';
      $('#view').innerHTML = html;
      $('#btn-new-user').addEventListener('click', function () { userForm(null, r.permList); });
      $$('[data-user]').forEach(function (b) {
        b.addEventListener('click', function () {
          userForm(r.users.filter(function (u) { return u.id === b.getAttribute('data-user'); })[0], r.permList);
        });
      });
  }

  function userForm(u, permList) {
    var isNew = !u;
    var defaults = { add_client: true, add_update: true };
    u = u || { role: 'user', active: true, perms: defaults };
    var html = '<form id="user-form">' +
      '<label>الاسم<input name="name" required value="' + esc(u.name) + '"></label>' +
      '<label>اسم الدخول (بالإنجليزي)<input name="username" required dir="ltr" pattern="[A-Za-z0-9._-]{3,30}" value="' + esc(u.username) + '"></label>' +
      '<label>' + (isNew ? 'كلمة المرور (8 حروف على الأقل)' : 'كلمة مرور جديدة (اتركها فارغة إن لم ترد تغييرها)') + '<input name="password" type="password" dir="ltr" autocomplete="new-password" ' + (isNew ? 'required minlength="8"' : 'minlength="8"') + '></label>' +
      '<label>النوع<select name="role"><option value="user"' + (u.role !== 'admin' ? ' selected' : '') + '>مستخدم (بالصلاحيات المحددة)</option><option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>مدير (كل الصلاحيات وإدارة المستخدمين)</option></select></label>' +
      '<div id="perms-box"><label>الصلاحيات</label><div class="perm-list">' + permList.map(function (p) {
        return '<label class="check"><input type="checkbox" name="perms" value="' + p[0] + '"' + (u.perms[p[0]] ? ' checked' : '') + '> ' + esc(p[1]) + '</label>';
      }).join('') + '</div><p class="muted small">كل مستخدم يستطيع دائما تعديل أو حذف التحديثات التي كتبها هو، ويبقى النص القديم محفوظا.</p></div>' +
      '<label class="check" style="margin-bottom:14px"><input type="checkbox" name="active"' + (u.active ? ' checked' : '') + '> الحساب نشط ويستطيع الدخول</label>' +
      '<div class="form-foot"><button class="btn primary">' + (isNew ? 'إضافة المستخدم' : 'حفظ') + '</button><button type="button" class="btn" data-close>إلغاء</button></div></form>';
    openModal(isNew ? 'مستخدم جديد' : 'تعديل المستخدم', html);
    var f = $('#user-form');
    function sync() { $('#perms-box').hidden = f.role.value === 'admin'; }
    f.role.addEventListener('change', sync); sync();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      busy($('button', f), true);
      call('saveUser', { user: {
        id: u.id || '', name: f.name.value, username: f.username.value, password: f.password.value, role: f.role.value,
        active: f.active.checked, perms: $$('input[name=perms]:checked', f).map(function (x) { return x.value; })
      } }).then(function (res) {
        lastUsers = res;
        setUsers(res.users.map(function (x) { return { id: x.id, name: x.name, active: x.active }; }));
        saveCache();
        closeModal(); toast(isNew ? 'تمت إضافة المستخدم' : 'تم الحفظ');
        renderAdmin(res);
      }).catch(function (er) { busy($('button', f), false); toast(er.message, true); });
    });
  }

  /* ---------- التصدير ---------- */
  function csv(rows) {
    return '\ufeff' + rows.map(function (r) {
      return r.map(function (v) {
        v = String(v == null ? '' : v);
        if (/^[=+\-@]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\r\n');
  }
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportCsv() {
    call('exportAll').then(function (r) {
      var names = {};
      r.clients.forEach(function (c) { names[c.id] = c; });
      var day = API.today();
      download('العملاء-' + day + '.csv', csv([['رقم الملف', 'اسم العميل', 'نوع الشغل', 'الحالة', 'المسؤولون', 'الخطوة القادمة', 'موعدها', 'التليفون', 'رقم التسجيل الضريبي', 'آخر تحديث', 'مؤرشف']].concat(
        r.clients.map(function (c) {
          return [c.fileNo, c.name, c.workType, c.status, c.assignees.map(uname).join('، '), c.nextStep, fmtDay(c.dueDate), c.phone, c.taxId, fmtTime(c.lastUpdateAt), c.archived ? 'نعم' : ''];
        }))));
      setTimeout(function () {
        download('سجل-التحديثات-' + day + '.csv', csv([['رقم الملف', 'اسم العميل', 'تاريخ الحدث', 'ما حدث', 'الحالة', 'الخطوة القادمة', 'موعدها', 'كتبه', 'وقت التسجيل']].concat(
          r.updates.map(function (u) {
            var c = names[u.clientId] || {};
            return [c.fileNo, c.name, fmtDay(u.eventDate), u.text, u.status, u.nextStep, fmtDay(u.dueDate), uname(u.userId), fmtTime(u.createdAt)];
          }))));
      }, 400);
    }).catch(function (e) { toast(e.message, true); });
  }

  /* ---------- تطبيق الموبايل ---------- */
  var installEvent = null;
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isMobile = isIOS || /android/i.test(navigator.userAgent);

  function showInstallButtons() {
    $$('[data-install]').forEach(function (b) { b.hidden = standalone || !(installEvent || isMobile); });
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvent = e;
    showInstallButtons();
  });
  window.addEventListener('appinstalled', function () {
    standalone = true; installEvent = null; showInstallButtons();
    toast('تم تثبيت التطبيق على الموبايل');
  });

  function installApp() {
    $('#me-menu').hidden = true;
    if (installEvent) {
      installEvent.prompt();
      installEvent.userChoice.then(function () { installEvent = null; showInstallButtons(); });
      return;
    }
    var steps = isIOS
      ? '<ol class="steps"><li>افتح الصفحة دي من متصفح <b>Safari</b>.</li><li>اضغط زر المشاركة (المربع اللي طالع منه سهم) تحت الشاشة.</li><li>اختار <b>إضافة إلى الشاشة الرئيسية</b> (Add to Home Screen).</li><li>اضغط <b>إضافة</b>، وهتلاقي أيقونة «أوامر الشغل» على الشاشة.</li></ol>'
      : '<ol class="steps"><li>افتح الصفحة دي من متصفح <b>Chrome</b>.</li><li>اضغط القائمة (التلات نقط فوق).</li><li>اختار <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>.</li><li>اضغط <b>تثبيت</b>، وهتلاقي أيقونة «أوامر الشغل» مع باقي التطبيقات.</li></ol>';
    openModal('تثبيت التطبيق على الموبايل', steps + '<div class="form-foot"><button type="button" class="btn primary" data-close>تمام</button></div>');
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-install]')) installApp();
  });

  $('#tab-me').addEventListener('click', function () {
    if (!S.me) return;
    openModal('حسابي',
      '<p style="margin-top:0"><b>' + esc(S.me.name) + '</b><br><span class="muted small" dir="ltr">' + esc(S.me.username) + '</span></p>' +
      '<div class="sheet-list">' +
      (standalone ? '' : '<button type="button" class="btn block" data-install>تثبيت التطبيق على الموبايل</button>') +
      '<button type="button" class="btn block" id="me-pw">تغيير كلمة المرور</button>' +
      '<button type="button" class="btn block danger" id="me-out">تسجيل الخروج</button></div>');
    $('#me-pw').addEventListener('click', function () { closeModal(); $('#btn-password').click(); });
    $('#me-out').addEventListener('click', function () { closeModal(); $('#btn-logout').click(); });
  });
  $('#fab-new').addEventListener('click', function () { clientForm(null); });

  showInstallButtons();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* المتصفح لا يدعمه */ }); });
  }

  /* ---------- تشغيل ---------- */
  if (API.hasToken()) start(); else showLogin();
})();
