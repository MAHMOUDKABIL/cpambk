/** @OnlyCurrentDoc */
/* متابعة أوامر الشغل · ملف الخادم (Google Apps Script)
   هذا الملف مولد من core.js و src/gas-adapter.js عن طريق build.sh
   الصقه كاملا في محرر Apps Script. التفاصيل في SETUP.md */

/* ==========================================================
   متابعة أوامر الشغل · منطق البرنامج المشترك
   نفس الملف يعمل على خادم Google Apps Script وفي وضع التجربة بالمتصفح.
   ========================================================== */

var WO_PERMS = [
  ['view_all', 'يرى كل العملاء (بدونها يرى العملاء المسؤول عنهم أو الذين أضافهم فقط)'],
  ['add_client', 'يضيف عميل جديد'],
  ['edit_client', 'يعدل بيانات العملاء'],
  ['archive_client', 'يؤرشف العملاء ويعيدهم'],
  ['add_update', 'يكتب تحديثات على ملفات العملاء'],
  ['edit_any_update', 'يعدل ويحذف تحديثات المستخدمين الآخرين'],
  ['export', 'يطبع سجل العميل ويصدر البيانات إلى Excel']
];

var WO_STATUSES = ['جديد', 'جاري العمل', 'في انتظار العميل', 'في انتظار جهة حكومية', 'متوقف', 'مكتمل'];

var WO_WORK_TYPES = ['مراجعة قوائم مالية', 'إقرار ضريبي سنوي', 'قيمة مضافة', 'كسب عمل ومرتبات', 'نزاع ضريبي', 'فحص ضريبي', 'تأسيس شركة', 'بطاقة استيرادية', 'سجل تجاري وبطاقة ضريبية', 'دراسة جدوى', 'استشارة'];

var WO_TABLES = {
  users: ['id', 'username', 'name', 'role', 'perms', 'active', 'passHash', 'salt', 'createdAt', 'updatedAt', 'lastLoginAt'],
  clients: ['id', 'fileNo', 'name', 'taxId', 'phone', 'workType', 'status', 'assignees', 'nextStep', 'dueDate', 'notes', 'archived', 'createdBy', 'createdAt', 'updatedAt', 'lastUpdateAt', 'lastUpdateBy', 'lastUpdateText'],
  updates: ['id', 'clientId', 'userId', 'eventDate', 'text', 'status', 'nextStep', 'dueDate', 'createdAt', 'editedAt', 'editedBy', 'history', 'deleted', 'deletedAt', 'deletedBy'],
  accounts: ['id', 'clientId', 'type', 'amount', 'entryDate', 'description', 'createdBy', 'createdAt', 'deleted', 'deletedAt', 'deletedBy']
};

var WO_LABELS = {
  users: ['المعرف', 'اسم الدخول', 'الاسم', 'النوع', 'الصلاحيات', 'نشط', 'كلمة المرور (مشفرة)', 'ملح التشفير', 'تاريخ الإضافة', 'آخر تعديل', 'آخر دخول'],
  clients: ['المعرف', 'رقم الملف', 'اسم العميل', 'رقم التسجيل الضريبي', 'التليفون', 'نوع الشغل', 'الحالة', 'المسؤولون', 'الخطوة القادمة', 'موعد الخطوة', 'ملاحظات', 'مؤرشف', 'أضافه', 'تاريخ الإضافة', 'آخر تعديل', 'آخر تحديث', 'آخر تحديث بواسطة', 'نص آخر تحديث'],
  updates: ['المعرف', 'معرف العميل', 'المستخدم', 'تاريخ الحدث', 'ما حدث', 'الحالة بعد التحديث', 'الخطوة القادمة', 'موعد الخطوة', 'وقت التسجيل', 'وقت التعديل', 'عدله', 'النسخ السابقة', 'محذوف', 'وقت الحذف', 'حذفه'],
  accounts: ['المعرف', 'معرف العميل', 'النوع (وارد/منصرف)', 'المبلغ', 'التاريخ', 'الوصف', 'سجله', 'وقت التسجيل', 'محذوف', 'وقت الحذف', 'حذفه']
};

var WO_READ_ACTIONS = { load: 1, client: 1, recent: 1, me: 1, users: 1, exportAll: 1 };

function createWoCore(store, deps) {

  function fail(code, message) {
    var e = new Error(message || code);
    e.code = code;
    throw e;
  }

  function str(v, max) {
    v = v == null ? '' : String(v).trim();
    if (max && v.length > max) v = v.slice(0, max);
    return v;
  }

  function isDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v); }

  function parsePerms(u) {
    var list = [];
    try { list = JSON.parse(u.perms || '[]'); } catch (e) { list = []; }
    var p = {};
    for (var i = 0; i < WO_PERMS.length; i++) {
      var k = WO_PERMS[i][0];
      p[k] = u.role === 'admin' || list.indexOf(k) >= 0;
    }
    p.admin = u.role === 'admin';
    return p;
  }

  function publicUser(u, full) {
    var o = { id: u.id, name: u.name, active: u.active === '1' };
    if (full) {
      o.username = u.username;
      o.role = u.role;
      o.perms = parsePerms(u);
      o.createdAt = u.createdAt;
      o.lastLoginAt = u.lastLoginAt;
    }
    return o;
  }

  function findBy(table, key, value) {
    var rows = store.all(table);
    for (var i = 0; i < rows.length; i++) if (rows[i][key] === value) return rows[i];
    return null;
  }

  function splitIds(s) { return s ? String(s).split(',').filter(function (x) { return x; }) : []; }

  function publicClient(c) {
    return {
      id: c.id, fileNo: c.fileNo, name: c.name, taxId: c.taxId, phone: c.phone, workType: c.workType,
      status: c.status, assignees: splitIds(c.assignees), nextStep: c.nextStep, dueDate: c.dueDate,
      notes: c.notes, archived: c.archived === '1', createdBy: c.createdBy, createdAt: c.createdAt,
      updatedAt: c.updatedAt, lastUpdateAt: c.lastUpdateAt, lastUpdateBy: c.lastUpdateBy, lastUpdateText: c.lastUpdateText
    };
  }

  function publicUpdate(u, me) {
    var history = [];
    if (u.history) { try { history = JSON.parse(u.history); } catch (e) { history = []; } }
    var mine = u.userId === me.id;
    return {
      id: u.id, clientId: u.clientId, userId: u.userId, eventDate: u.eventDate, text: u.text,
      status: u.status, nextStep: u.nextStep, dueDate: u.dueDate, createdAt: u.createdAt,
      editedAt: u.editedAt, editedBy: u.editedBy, history: history, deleted: u.deleted === '1',
      deletedAt: u.deletedAt, deletedBy: u.deletedBy,
      canEdit: u.deleted !== '1' && (mine || me.perms.edit_any_update)
    };
  }

  function canSee(me, c) {
    if (me.perms.view_all) return true;
    if (c.createdBy === me.id) return true;
    return splitIds(c.assignees).indexOf(me.id) >= 0;
  }

  function need(me, perm) {
    if (!me.perms[perm]) fail('forbidden', 'ليست لديك صلاحية لهذه العملية');
  }

  function getClientFor(me, id) {
    var c = findBy('clients', 'id', str(id));
    if (!c || !canSee(me, c)) fail('not_found', 'العميل غير موجود');
    return c;
  }

  function validPassword(p) {
    if (!p || String(p).length < 8) fail('weak_password', 'كلمة المرور يجب ألا تقل عن 8 حروف');
    return String(p);
  }

  /* ---------- الدخول ---------- */

  function login(req) {
    var username = str(req.username, 40).toLowerCase();
    var password = req.password == null ? '' : String(req.password);
    if (!username || !password) fail('bad_login', 'اكتب اسم المستخدم وكلمة المرور');

    var attempts = Number(deps.attempts.get(username) || 0);
    if (attempts >= 5) fail('locked', 'محاولات خاطئة كثيرة. انتظر 15 دقيقة ثم حاول مرة أخرى');

    var users = store.all('users');
    var user = null;

    if (users.length === 0) {
      // أول تشغيل: حساب الأدمن يُنشأ بكلمة المرور التي ضبطها صاحب البرنامج في إعدادات السكربت
      var first = deps.bootstrapPassword();
      if (!first) fail('setup', 'البرنامج لم يُجهز بعد. اضبط ADMIN_PASS في إعدادات السكربت كما في ملف SETUP');
      if (username === 'admin' && password === first && first.length >= 8) {
        var salt0 = deps.newId();
        user = {
          id: deps.newId(), username: 'admin', name: 'مدير النظام', role: 'admin', perms: '[]', active: '1',
          passHash: deps.hash(password, salt0), salt: salt0, createdAt: deps.now(), updatedAt: deps.now(), lastLoginAt: ''
        };
        store.insert('users', user);
      }
    } else {
      var u = findBy('users', 'username', username);
      if (u && u.active === '1' && deps.hash(password, u.salt) === u.passHash) user = u;
    }

    if (!user) {
      deps.attempts.put(username, String(attempts + 1));
      fail('bad_login', 'اسم المستخدم أو كلمة المرور غير صحيحة');
    }

    deps.attempts.del(username);
    var token = deps.newToken();
    deps.session.put(token, user.id);
    store.update('users', user.id, { lastLoginAt: deps.now() });
    return { token: token, me: meInfo(user) };
  }

  function meInfo(u) {
    return { id: u.id, name: u.name, username: u.username, role: u.role, perms: parsePerms(u) };
  }

  function auth(token) {
    token = str(token, 200);
    if (!token) return null;
    var uid = deps.session.get(token);
    if (!uid) return null;
    var u = findBy('users', 'id', uid);
    if (!u || u.active !== '1') return null;
    deps.session.put(token, uid); // تمديد الجلسة مع كل استخدام
    var me = meInfo(u);
    me._row = u;
    return me;
  }

  /* ---------- القراءة ---------- */

  function load(me) {
    var clients = store.all('clients').filter(function (c) { return canSee(me, c); }).map(publicClient);
    var users = store.all('users').map(function (u) { return publicUser(u, false); });
    return {
      me: strip(me), users: users, clients: clients,
      statuses: WO_STATUSES, workTypes: WO_WORK_TYPES, permList: WO_PERMS
    };
  }

  function strip(me) {
    return { id: me.id, name: me.name, username: me.username, role: me.role, perms: me.perms };
  }

  function sortUpdates(list) {
    return list.sort(function (a, b) {
      if (a.eventDate !== b.eventDate) return a.eventDate < b.eventDate ? 1 : -1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
  }

  function clientDetail(me, req) {
    var c = getClientFor(me, req.id);
    var ups = store.all('updates').filter(function (u) {
      return u.clientId === c.id && (u.deleted !== '1' || me.perms.admin);
    });
    var out = { client: publicClient(c), updates: sortUpdates(ups).map(function (u) { return publicUpdate(u, me); }) };
    // حسابات العميل (وارد ومنصرف ورصيد) لا تخرج من الخادم إلا لمدير النظام
    if (me.perms.admin) out.ledger = ledgerFor(c.id);
    return out;
  }

  /* ---------- حسابات العميل (لمدير النظام فقط) ---------- */
  function money(n) { return Math.round(n * 100) / 100; }
  function ledgerFor(clientId) {
    var totalIn = 0, totalOut = 0;
    var entries = store.all('accounts').filter(function (a) { return a.clientId === clientId && a.deleted !== '1'; });
    entries.sort(function (a, b) {
      if (a.entryDate !== b.entryDate) return a.entryDate < b.entryDate ? 1 : -1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
    var list = entries.map(function (a) {
      var amt = Number(a.amount) || 0;
      if (a.type === 'in') totalIn += amt; else totalOut += amt;
      return { id: a.id, type: a.type === 'in' ? 'in' : 'out', amount: money(amt), entryDate: a.entryDate,
        description: a.description, createdBy: a.createdBy, createdAt: a.createdAt };
    });
    totalIn = money(totalIn); totalOut = money(totalOut);
    return { entries: list, totalIn: totalIn, totalOut: totalOut, balance: money(totalIn - totalOut) };
  }
  function addEntry(me, req) {
    need(me, 'admin');
    var c = getClientFor(me, req.clientId);
    var type = req.type === 'in' ? 'in' : req.type === 'out' ? 'out' : '';
    if (!type) fail('invalid', 'اختار وارد أو منصرف');
    var amount = Number(String(req.amount == null ? '' : req.amount).replace(/,/g, '').trim());
    if (!isFinite(amount) || amount <= 0) fail('invalid', 'اكتب المبلغ بالأرقام وأكبر من صفر');
    if (amount > 1e12) fail('invalid', 'المبلغ كبير جدا');
    var description = str(req.description, 500);
    if (!description) fail('invalid', 'اكتب وصف المبلغ');
    var entryDate = isDate(str(req.entryDate)) ? str(req.entryDate) : deps.today();
    store.insert('accounts', {
      id: deps.newId(), clientId: c.id, type: type, amount: String(money(amount)), entryDate: entryDate,
      description: description, createdBy: me.id, createdAt: deps.now(), deleted: '', deletedAt: '', deletedBy: ''
    });
    return clientDetail(me, { id: c.id });
  }
  function deleteEntry(me, req) {
    need(me, 'admin');
    var a = findBy('accounts', 'id', str(req.id));
    if (!a || a.deleted === '1') fail('not_found', 'المبلغ غير موجود');
    getClientFor(me, a.clientId);
    store.update('accounts', a.id, { deleted: '1', deletedAt: deps.now(), deletedBy: me.id });
    return clientDetail(me, { id: a.clientId });
  }

  function recent(me, req) {
    var limit = Math.min(Number(req.limit) || 100, 500);
    var seen = {};
    store.all('clients').forEach(function (c) { if (canSee(me, c)) seen[c.id] = c.name; });
    var ups = store.all('updates').filter(function (u) { return u.deleted !== '1' && seen[u.clientId] !== undefined; });
    ups.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    return {
      updates: ups.slice(0, limit).map(function (u) {
        var o = publicUpdate(u, me);
        o.clientName = seen[u.clientId];
        return o;
      })
    };
  }

  function exportAll(me) {
    need(me, 'export');
    var seen = {};
    var clients = store.all('clients').filter(function (c) { if (canSee(me, c)) { seen[c.id] = 1; return true; } return false; });
    var ups = store.all('updates').filter(function (u) { return u.deleted !== '1' && seen[u.clientId]; });
    return { clients: clients.map(publicClient), updates: sortUpdates(ups).map(function (u) { return publicUpdate(u, me); }) };
  }

  /* ---------- العملاء ---------- */

  function cleanAssignees(list) {
    var ids = {};
    store.all('users').forEach(function (u) { ids[u.id] = 1; });
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (x) {
      x = str(x, 40);
      if (ids[x] && out.indexOf(x) < 0) out.push(x);
    });
    return out.join(',');
  }

  function saveClient(me, req) {
    var d = req.client || {};
    var data = {
      fileNo: str(d.fileNo, 40),
      name: str(d.name, 200),
      taxId: str(d.taxId, 40),
      phone: str(d.phone, 60),
      workType: str(d.workType, 100),
      assignees: cleanAssignees(d.assignees),
      notes: str(d.notes, 3000)
    };
    if (!data.name) fail('invalid', 'اكتب اسم العميل');
    var status = str(d.status, 60);
    if (WO_STATUSES.indexOf(status) < 0) status = WO_STATUSES[0];
    data.status = status;
    data.updatedAt = deps.now();

    if (d.id) {
      need(me, 'edit_client');
      var c = getClientFor(me, d.id);
      store.update('clients', c.id, data);
      return { client: publicClient(findBy('clients', 'id', c.id)) };
    }

    need(me, 'add_client');
    var now = deps.now();
    var id = deps.newId();
    var firstText = 'تم فتح ملف العميل' + (data.workType ? ' (' + data.workType + ')' : '');
    var row = {
      id: id, nextStep: str(d.nextStep, 500), dueDate: isDate(str(d.dueDate)) ? str(d.dueDate) : '',
      archived: '', createdBy: me.id, createdAt: now, lastUpdateAt: now, lastUpdateBy: me.id, lastUpdateText: firstText
    };
    for (var k in data) row[k] = data[k];
    store.insert('clients', row);
    store.insert('updates', {
      id: deps.newId(), clientId: id, userId: me.id, eventDate: deps.today(), text: firstText,
      status: status, nextStep: row.nextStep, dueDate: row.dueDate, createdAt: now,
      editedAt: '', editedBy: '', history: '', deleted: '', deletedAt: '', deletedBy: ''
    });
    return { client: publicClient(findBy('clients', 'id', id)) };
  }

  function archiveClient(me, req) {
    need(me, 'archive_client');
    var c = getClientFor(me, req.id);
    store.update('clients', c.id, { archived: req.archived ? '1' : '', updatedAt: deps.now() });
    return { client: publicClient(findBy('clients', 'id', c.id)) };
  }

  /* ---------- التحديثات ---------- */

  function refreshSummary(clientId) {
    var ups = sortUpdates(store.all('updates').filter(function (u) { return u.clientId === clientId && u.deleted !== '1'; }));
    var last = null;
    ups.forEach(function (u) { if (!last || u.createdAt > last.createdAt) last = u; });
    store.update('clients', clientId, last ? {
      lastUpdateAt: last.editedAt && last.editedAt > last.createdAt ? last.editedAt : last.createdAt,
      lastUpdateBy: last.userId, lastUpdateText: last.text.slice(0, 300)
    } : { lastUpdateAt: '', lastUpdateBy: '', lastUpdateText: '' });
  }

  function addUpdate(me, req) {
    need(me, 'add_update');
    var c = getClientFor(me, req.clientId);
    var text = str(req.text, 5000);
    if (!text) fail('invalid', 'اكتب ما حدث في الملف');
    var eventDate = isDate(str(req.eventDate)) ? str(req.eventDate) : deps.today();
    var status = str(req.status, 60);
    if (WO_STATUSES.indexOf(status) < 0) status = c.status;
    var nextStep = str(req.nextStep, 500);
    var dueDate = isDate(str(req.dueDate)) ? str(req.dueDate) : '';
    var now = deps.now();
    store.insert('updates', {
      id: deps.newId(), clientId: c.id, userId: me.id, eventDate: eventDate, text: text,
      status: status, nextStep: nextStep, dueDate: dueDate, createdAt: now,
      editedAt: '', editedBy: '', history: '', deleted: '', deletedAt: '', deletedBy: ''
    });
    store.update('clients', c.id, {
      status: status, nextStep: nextStep, dueDate: dueDate, updatedAt: now,
      lastUpdateAt: now, lastUpdateBy: me.id, lastUpdateText: text.slice(0, 300)
    });
    return clientDetail(me, { id: c.id });
  }

  function getUpdateFor(me, id) {
    var u = findBy('updates', 'id', str(id));
    if (!u || u.deleted === '1') fail('not_found', 'التحديث غير موجود');
    getClientFor(me, u.clientId);
    if (u.userId !== me.id && !me.perms.edit_any_update) fail('forbidden', 'لا يمكنك تعديل تحديث كتبه مستخدم آخر');
    return u;
  }

  function editUpdate(me, req) {
    var u = getUpdateFor(me, req.id);
    var text = str(req.text, 5000);
    if (!text) fail('invalid', 'اكتب ما حدث في الملف');
    var eventDate = isDate(str(req.eventDate)) ? str(req.eventDate) : u.eventDate;
    var history = [];
    if (u.history) { try { history = JSON.parse(u.history); } catch (e) { history = []; } }
    history.push({ text: u.text, eventDate: u.eventDate, at: u.editedAt || u.createdAt, by: u.editedBy || u.userId });
    store.update('updates', u.id, {
      text: text, eventDate: eventDate, editedAt: deps.now(), editedBy: me.id, history: JSON.stringify(history)
    });
    refreshSummary(u.clientId);
    return clientDetail(me, { id: u.clientId });
  }

  function deleteUpdate(me, req) {
    var u = getUpdateFor(me, req.id);
    store.update('updates', u.id, { deleted: '1', deletedAt: deps.now(), deletedBy: me.id });
    refreshSummary(u.clientId);
    return clientDetail(me, { id: u.clientId });
  }

  /* ---------- الحساب والمستخدمون ---------- */

  function changePassword(me, req) {
    var u = me._row;
    if (deps.hash(String(req.oldPassword || ''), u.salt) !== u.passHash) fail('bad_login', 'كلمة المرور الحالية غير صحيحة');
    var p = validPassword(req.newPassword);
    var salt = deps.newId();
    store.update('users', u.id, { passHash: deps.hash(p, salt), salt: salt, updatedAt: deps.now() });
    return {};
  }

  function listUsers(me) {
    need(me, 'admin');
    return { users: store.all('users').map(function (u) { return publicUser(u, true); }), permList: WO_PERMS };
  }

  function activeAdmins(exceptId) {
    return store.all('users').filter(function (u) { return u.role === 'admin' && u.active === '1' && u.id !== exceptId; }).length;
  }

  function saveUser(me, req) {
    need(me, 'admin');
    var d = req.user || {};
    var username = str(d.username, 30).toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) fail('invalid', 'اسم الدخول بالإنجليزي فقط (حروف وأرقام) من 3 إلى 30 حرفا');
    var name = str(d.name, 100);
    if (!name) fail('invalid', 'اكتب اسم المستخدم');
    var role = d.role === 'admin' ? 'admin' : 'user';
    var perms = [];
    (Array.isArray(d.perms) ? d.perms : []).forEach(function (p) {
      for (var i = 0; i < WO_PERMS.length; i++) if (WO_PERMS[i][0] === p && perms.indexOf(p) < 0) perms.push(p);
    });
    var active = d.active ? '1' : '';
    var other = findBy('users', 'username', username);
    var now = deps.now();

    if (d.id) {
      var u = findBy('users', 'id', str(d.id));
      if (!u) fail('not_found', 'المستخدم غير موجود');
      if (other && other.id !== u.id) fail('invalid', 'اسم الدخول مستخدم من قبل');
      if (u.role === 'admin' && u.active === '1' && (role !== 'admin' || !active) && activeAdmins(u.id) === 0) {
        fail('invalid', 'لازم يبقى في البرنامج مدير نشط واحد على الأقل');
      }
      var patch = { username: username, name: name, role: role, perms: JSON.stringify(perms), active: active, updatedAt: now };
      if (d.password) {
        var salt = deps.newId();
        patch.passHash = deps.hash(validPassword(d.password), salt);
        patch.salt = salt;
      }
      store.update('users', u.id, patch);
      return listUsers(me);
    }

    if (other) fail('invalid', 'اسم الدخول مستخدم من قبل');
    var salt2 = deps.newId();
    store.insert('users', {
      id: deps.newId(), username: username, name: name, role: role, perms: JSON.stringify(perms), active: active,
      passHash: deps.hash(validPassword(d.password), salt2), salt: salt2, createdAt: now, updatedAt: now, lastLoginAt: ''
    });
    return listUsers(me);
  }

  /* ---------- التوجيه ---------- */

  var routes = {
    me: function (me) { return { me: strip(me) }; },
    load: load,
    client: clientDetail,
    recent: recent,
    exportAll: exportAll,
    saveClient: saveClient,
    archiveClient: archiveClient,
    addUpdate: addUpdate,
    editUpdate: editUpdate,
    deleteUpdate: deleteUpdate,
    addEntry: addEntry,
    deleteEntry: deleteEntry,
    changePassword: changePassword,
    users: listUsers,
    saveUser: saveUser,
    logout: function (me, req) { deps.session.del(str(req.token, 200)); return {}; }
  };

  function handle(req) {
    try {
      req = req || {};
      var action = String(req.action || '');
      var result;
      if (action === 'login') {
        result = store.withLock(function () { return login(req); });
      } else {
        if (!routes[action]) fail('bad_request', 'طلب غير معروف');
        var run = function () {
          var me = auth(req.token);
          if (!me) fail('auth', 'انتهت الجلسة. سجل الدخول مرة أخرى');
          return routes[action](me, req);
        };
        result = WO_READ_ACTIONS[action] ? run() : store.withLock(run);
      }
      result = result || {};
      result.ok = true;
      return result;
    } catch (e) {
      return { ok: false, error: e && e.code ? e.code : 'server', message: e && e.code ? e.message : 'حدث خطأ في الخادم، حاول مرة أخرى' };
    }
  }

  return { handle: handle };
}

/* ==========================================================
   ربط البرنامج بـ Google Sheets (يعمل داخل Google Apps Script)
   ========================================================== */

var WO_SHEET_NAMES = { users: 'المستخدمين', clients: 'العملاء', updates: 'التحديثات', accounts: 'الحسابات' };
var WO_SESSION_SECONDS = 6 * 60 * 60;

function woSheet(table) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(WO_SHEET_NAMES[table]);
  if (!sh) {
    sh = ss.insertSheet(WO_SHEET_NAMES[table]);
    var labels = WO_LABELS[table];
    sh.getRange(1, 1, 1, labels.length).setValues([labels]).setFontWeight('bold').setBackground('#0E1B2C').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
  }
  return sh;
}

function woCell(v) {
  if (v instanceof Date) return v.toISOString();
  v = v == null ? '' : String(v);
  return v.charAt(0) === "'" ? v.slice(1) : v;
}

function woStore() {
  var cache = {};

  function rows(table) {
    if (cache[table]) return cache[table];
    var sh = woSheet(table);
    var cols = WO_TABLES[table];
    var last = sh.getLastRow();
    var out = [];
    if (last > 1) {
      var values = sh.getRange(2, 1, last - 1, cols.length).getValues();
      for (var r = 0; r < values.length; r++) {
        if (!values[r][0]) continue;
        var o = { _row: r + 2 };
        for (var c = 0; c < cols.length; c++) o[cols[c]] = woCell(values[r][c]);
        out.push(o);
      }
    }
    cache[table] = out;
    return out;
  }

  // كل قيمة تُكتب كنص (بعلامة ' في أولها) حتى لا تتحول الأرقام أو الصيغ
  function toRow(table, obj) {
    return WO_TABLES[table].map(function (k) {
      var v = obj[k] == null ? '' : String(obj[k]);
      return v === '' ? '' : "'" + v;
    });
  }

  return {
    all: function (table) {
      return rows(table).map(function (o) {
        var copy = {};
        for (var k in o) if (k !== '_row') copy[k] = o[k];
        return copy;
      });
    },
    insert: function (table, obj) {
      var sh = woSheet(table);
      sh.appendRow(toRow(table, obj));
      // نضيف الصف للنسخة المقروءة بدل ما نقرا الورقة كلها تاني
      if (cache[table]) {
        var o = { _row: sh.getLastRow() };
        WO_TABLES[table].forEach(function (k) { o[k] = obj[k] == null ? '' : String(obj[k]); });
        cache[table].push(o);
      }
    },
    update: function (table, id, patch) {
      var list = rows(table);
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) {
          var merged = {};
          for (var k in list[i]) merged[k] = list[i][k];
          for (var p in patch) merged[p] = patch[p];
          woSheet(table).getRange(list[i]._row, 1, 1, WO_TABLES[table].length).setValues([toRow(table, merged)]);
          for (var q in patch) list[i][q] = patch[q] == null ? '' : String(patch[q]);
          return;
        }
      }
    },
    withLock: function (fn) {
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { return fn(); } finally { lock.releaseLock(); }
    }
  };
}

function woDeps() {
  var cacheSvc = CacheService.getScriptCache();
  function b64(bytes) { return Utilities.base64Encode(bytes); }
  return {
    hash: function (password, salt) {
      var h = salt + '|' + password;
      for (var i = 0; i < 400; i++) h = b64(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + salt, Utilities.Charset.UTF_8));
      return h;
    },
    newId: function () { return Utilities.getUuid().replace(/-/g, '').slice(0, 16); },
    newToken: function () { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); },
    now: function () { return new Date().toISOString(); },
    today: function () { return Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd'); },
    session: {
      get: function (t) { return cacheSvc.get('s_' + t); },
      put: function (t, uid) { cacheSvc.put('s_' + t, uid, WO_SESSION_SECONDS); },
      del: function (t) { cacheSvc.remove('s_' + t); }
    },
    attempts: {
      get: function (u) { return cacheSvc.get('a_' + u); },
      put: function (u, n) { cacheSvc.put('a_' + u, n, 15 * 60); },
      del: function (u) { cacheSvc.remove('a_' + u); }
    },
    bootstrapPassword: function () { return PropertiesService.getScriptProperties().getProperty('ADMIN_PASS') || ''; }
  };
}

function woJson(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return woJson({ ok: true, service: 'work-orders' });
}

function doPost(e) {
  var req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return woJson({ ok: false, error: 'bad_request', message: 'طلب غير صالح' }); }
  return woJson(createWoCore(woStore(), woDeps()).handle(req));
}

/* شغل هذه الدالة مرة واحدة من المحرر لإنشاء الأوراق الثلاث قبل أول استخدام */
function setupSheets() {
  Object.keys(WO_SHEET_NAMES).forEach(woSheet);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('الورقة1') || ss.getSheetByName('ورقة1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
}
