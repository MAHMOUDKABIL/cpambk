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
