# ملفات البناء

الصفحات العامة تُولَّد من `build.py` بهيدر وفوتر موحدين، و`style.css` يُجمع من ثلاثة ملفات:

```bash
cat _build/core.css _build/extra.css _build/tail.css > style.css
python3 _build/build.py .
```

المجلد يبدأ بشرطة سفلية فلا ينشره GitHub Pages.
