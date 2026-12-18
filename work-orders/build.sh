#!/bin/sh
# يجمع منطق البرنامج (core.js) وربط Google Sheets (src/gas-adapter.js) في ملف واحد
# apps-script/Code.gs يُلصق في محرر Apps Script. شغله بعد أي تعديل على الملفين.
cd "$(dirname "$0")"
{
  echo "/** @OnlyCurrentDoc */"
  echo "/* متابعة أوامر الشغل · ملف الخادم (Google Apps Script)"
  echo "   هذا الملف مولد من core.js و src/gas-adapter.js عن طريق build.sh"
  echo "   الصقه كاملا في محرر Apps Script. التفاصيل في SETUP.md */"
  echo
  cat core.js
  echo
  cat src/gas-adapter.js
} > apps-script/Code.gs
