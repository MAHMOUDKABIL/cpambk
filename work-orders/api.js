/* الاتصال بالخادم، أو بوضع التجربة المحلي إذا لم يُضبط رابط الخادم */
(function () {
  var API = ((window.WO_CONFIG || {}).API || '').trim();
  var DEMO = !API;
  var TOKEN_KEY = 'wo_token';
  var demoCore = null;

  function demoStoreKey() { return 'wo_demo_v1'; }

  function makeDemo() {
    var data;
    try { data = JSON.parse(localStorage.getItem(demoStoreKey()) || 'null'); } catch (e) { data = null; }
    if (!data) data = seed();
    function save() { localStorage.setItem(demoStoreKey(), JSON.stringify(data)); }
    var sessions = {};
    try { sessions = JSON.parse(localStorage.getItem('wo_demo_sessions') || '{}'); } catch (e) { sessions = {}; }
    function saveSessions() { localStorage.setItem('wo_demo_sessions', JSON.stringify(sessions)); }
    var store = {
      all: function (t) { return JSON.parse(JSON.stringify(data[t] || [])); },
      insert: function (t, o) { (data[t] = data[t] || []).push(JSON.parse(JSON.stringify(o))); save(); },
      update: function (t, id, patch) {
        (data[t] || []).forEach(function (r) { if (r.id === id) for (var k in patch) r[k] = patch[k]; });
        save();
      },
      withLock: function (fn) { return fn(); }
    };
    var deps = {
      hash: demoHash,
      newId: rid,
      newToken: function () { return rid() + rid(); },
      now: function () { return new Date().toISOString(); },
      today: todayCairo,
      session: {
        get: function (t) { return sessions[t] || null; },
        put: function (t, u) { sessions[t] = u; saveSessions(); },
        del: function (t) { delete sessions[t]; saveSessions(); }
      },
      attempts: { get: function () { return 0; }, put: function () {}, del: function () {} },
      bootstrapPassword: function () { return ''; }
    };
    return createWoCore(store, deps);
  }

  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  // تشفير بسيط لوضع التجربة فقط (البيانات في متصفحك). الخادم الحقيقي يستخدم SHA-256 متكرر.
  function demoHash(p, salt) {
    var s = salt + '|' + p, h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'demo' + (h >>> 0).toString(16);
  }

  function todayCairo() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }

  function daysAgo(n) {
    var d = new Date(Date.now() - n * 86400000);
    return { iso: d.toISOString(), day: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d) };
  }

  function seed() {
    var a = 'u_admin', b = 'u_ahmed', c = 'u_sara';
    function user(id, username, name, role, perms, pass) {
      var salt = rid();
      return { id: id, username: username, name: name, role: role, perms: JSON.stringify(perms), active: '1',
        passHash: demoHash(pass, salt), salt: salt, createdAt: daysAgo(40).iso, updatedAt: daysAgo(40).iso, lastLoginAt: '' };
    }
    var data = {
      users: [
        user(a, 'admin', 'مدير النظام', 'admin', [], '12345678'),
        user(b, 'ahmed', 'أحمد محمد', 'user', ['view_all', 'add_client', 'add_update', 'export'], '12345678'),
        user(c, 'sara', 'سارة علي', 'user', ['add_update'], '12345678')
      ],
      clients: [], updates: [], accounts: []
    };
    var samples = [
      { name: 'شركة النيل للمقاولات', fileNo: '101', workType: 'مراجعة قوائم مالية', status: 'جاري العمل', assignees: b, next: 'استلام كشوف البنك من العميل', due: 2,
        ups: [[20, a, 'تم فتح ملف العميل (مراجعة قوائم مالية)', 'جديد'], [12, b, 'استلمنا ميزان المراجعة ودفاتر سنة 2025 وبدأنا المراجعة', 'جاري العمل'], [3, b, 'طلبنا كشوف حسابات البنك عن ديسمبر، العميل وعد يرسلها الأسبوع القادم', 'في انتظار العميل']] },
      { name: 'مؤسسة الحارس للتوريدات', fileNo: '102', workType: 'إقرار ضريبي سنوي', status: 'في انتظار العميل', assignees: c, next: 'توقيع العميل على الإقرار', due: -1,
        ups: [[30, a, 'تم فتح ملف العميل (إقرار ضريبي سنوي)', 'جديد'], [25, c, 'تم تجهيز الإقرار ومراجعته، في انتظار حضور العميل للتوقيع', 'في انتظار العميل']] },
      { name: 'محمد عبد الله حسن', fileNo: '103', workType: 'نزاع ضريبي', status: 'في انتظار جهة حكومية', assignees: a + ',' + b, next: 'حضور جلسة اللجنة الداخلية', due: 9,
        ups: [[15, a, 'تم فتح ملف العميل (نزاع ضريبي)', 'جديد'], [10, a, 'تقديم طلب إحالة للجنة الداخلية بمأمورية الإسماعيلية', 'في انتظار جهة حكومية']] },
      { name: 'شركة القناة للاستيراد', fileNo: '104', workType: 'بطاقة استيرادية', status: 'مكتمل', assignees: b, next: '', due: null,
        ups: [[45, a, 'تم فتح ملف العميل (بطاقة استيرادية)', 'جديد'], [40, b, 'تقديم أوراق البطاقة الاستيرادية', 'جاري العمل'], [33, b, 'تم استلام البطاقة وتسليمها للعميل', 'مكتمل']] }
    ];
    samples.forEach(function (s) {
      var id = rid();
      var last = null;
      s.ups.forEach(function (u) {
        var t = daysAgo(u[0]);
        last = { id: rid(), clientId: id, userId: u[1], eventDate: t.day, text: u[2], status: u[3], nextStep: '', dueDate: '',
          createdAt: t.iso, editedAt: '', editedBy: '', history: '', deleted: '', deletedAt: '', deletedBy: '' };
        data.updates.push(last);
      });
      last.nextStep = s.next;
      last.dueDate = s.due == null ? '' : daysAgo(-s.due).day;
      data.clients.push({ id: id, fileNo: s.fileNo, name: s.name, taxId: '', phone: '', workType: s.workType, status: s.status,
        assignees: s.assignees, nextStep: s.next, dueDate: last.dueDate, notes: '', archived: '', createdBy: a,
        createdAt: data.updates[data.updates.length - s.ups.length].createdAt, updatedAt: last.createdAt,
        lastUpdateAt: last.createdAt, lastUpdateBy: last.userId, lastUpdateText: last.text });
    });
    // مبالغ تجريبية في حسابات أول عميل (تظهر لمدير النظام فقط)
    var c0 = data.clients[0].id;
    [[18, 'in', 15000, 'دفعة مقدمة من أتعاب مراجعة 2025'], [9, 'out', 750, 'رسوم استخراج مستندات من المأمورية'], [2, 'in', 5000, 'دفعة ثانية من الأتعاب']]
      .forEach(function (e) {
        var t = daysAgo(e[0]);
        data.accounts.push({ id: rid(), clientId: c0, type: e[1], amount: String(e[2]), entryDate: t.day, description: e[3],
          createdBy: a, createdAt: t.iso, deleted: '', deletedAt: '', deletedBy: '' });
      });
    return data;
  }

  function call(action, payload) {
    var body = payload ? JSON.parse(JSON.stringify(payload)) : {};
    body.action = action;
    body.token = localStorage.getItem(TOKEN_KEY) || '';
    if (DEMO) {
      if (!demoCore) demoCore = makeDemo();
      return new Promise(function (resolve) { setTimeout(function () { resolve(demoCore.handle(body)); }, 120); });
    }
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'network', message: 'تعذر الاتصال بالخادم. تأكد من الإنترنت وحاول مرة أخرى' }; });
  }

  window.WO_API = {
    demo: DEMO,
    call: call,
    setToken: function (t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); },
    hasToken: function () { return !!localStorage.getItem(TOKEN_KEY); },
    resetDemo: function () { localStorage.removeItem(demoStoreKey()); localStorage.removeItem('wo_demo_sessions'); localStorage.removeItem(TOKEN_KEY); },
    today: todayCairo
  };
})();
