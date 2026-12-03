# -*- coding: utf-8 -*-
"""يبني صفحات الموقع الثابتة بهيدر وفوتر موحدين. يُشغَّل من داخل مجلد المستودع."""
import re, sys, os, html, urllib.parse

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
os.chdir(ROOT)

PHONE1, PHONE2 = '01100811408', '01067777481'
WA = 'https://wa.me/201067777481'
EMAIL = 'mahmoudbazkabil@gmail.com'
BOOK_WA = '201034005030'

# ---------- أيقونات خطية بسيطة ----------
ICON = {
 'arrow': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
 'up': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
 'wa': '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.24-8.23 4.54 0 8.23 3.69 8.23 8.23 0 4.55-3.69 8.24-8.23 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.06 0 1.22.89 2.39 1.01 2.56.12.16 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29z"/></svg>',
}
ARROW = ICON['arrow']

NAV = [
 ('index.html', 'الرئيسية'),
 ('services.html', 'الخدمات'),
 ('book.html', 'موسوعة الضرائب'),
 ('articles.html', 'المقالات'),
 ('tools.html', 'الأدوات'),
 ('about.html', 'عن المكتب'),
 ('contact.html', 'التواصل'),
]

SERVICES = [
 ('audit', 'مراجعة الحسابات', 'مراجعة قانونية للقوائم المالية وفق معايير المراجعة المصرية، وإصدار تقرير مراقب الحسابات.'),
 ('tax', 'الضرائب والمنازعات الضريبية', 'الإقرارات، والفحص، والطعن على الربط أمام اللجان الداخلية ولجان الطعن والقضاء.'),
 ('reports', 'اعتماد القوائم المالية', 'إعداد القوائم المالية والإفصاحات واعتمادها لتقديمها إلى البنوك والجهات الرسمية.'),
 ('setup', 'تأسيس الشركات', 'اختيار الشكل القانوني، وإعداد العقود، واستخراج السجل التجاري والبطاقة الضريبية.'),
 ('feasibility', 'دراسات الجدوى', 'دراسات سوقية وفنية ومالية بمؤشرات تقييم واضحة، صالحة للتقديم إلى جهات التمويل.'),
 ('import', 'حلول الاستيراد', 'القيد في سجل المستوردين، والبطاقة الاستيرادية، وحساب التكلفة الكاملة للشحنة.'),
 ('books', 'إمساك الدفاتر', 'قيد العمليات وترحيلها، والمطابقات البنكية، وتقارير شهرية للإدارة.'),
 ('consult', 'الاستشارات الضريبية والمحاسبية', 'رأي مهني مكتوب في المعالجات الضريبية للعقود والعمليات وقبل الفحص.'),
]

def head(title, desc, extra=''):
    return f'''<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>{title}</title>
<meta name="description" content="{desc}"/>
<meta name="author" content="محمود الباز قابيل"/>
<meta name="theme-color" content="#0E1B2C"/>
<link rel="icon" type="image/svg+xml" href="logo.svg"/>
<link rel="icon" type="image/png" href="icon-64.png" sizes="64x64"/>
<link rel="apple-touch-icon" href="icon-192.png"/>
<link rel="manifest" href="manifest.webmanifest.json"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link rel="stylesheet" href="style.css?v=20261205a"/>
<script>if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("js-draw");</script>
{extra}</head>
<body>
'''

def topbar():
    return f'''<div class="topbar">
  <div class="container">
    <div class="tb-group tb-loc">
      <span>الإسماعيلية · الشرقية</span>
      <span class="sep hide-s"></span>
      <span class="hide-s">السبت إلى الخميس، 9 ص إلى 5 م</span>
    </div>
    <div class="tb-group">
      <a href="tel:+20{PHONE1[1:]}" class="num">{PHONE1}</a>
      <span class="sep hide-s"></span>
      <a href="{WA}" target="_blank" rel="noopener" class="num hide-s">{PHONE2}</a>
      <span class="sep"></span>
      <span class="tb-auth"><a href="admin.html">تسجيل الدخول</a><button type="button" data-open-register>تسجيل جديد</button></span>
    </div>
  </div>
</div>
'''

def header(active):
    links = '\n      '.join(f'<a href="{h}"{" class=\"active\"" if h == active else ""}>{t}</a>' for h, t in NAV)
    return topbar() + f'''<header class="site-header" id="siteHeader">
  <div class="container nav-inner">
    <a href="index.html" class="brand" aria-label="مكتب محمود الباز قابيل، الصفحة الرئيسية">
      <img class="brand-logo" src="logo.svg" alt="" width="25" height="62"/>
      <span class="brand-text"><strong>محمود الباز قابيل</strong><span>محاسب ومراجع قانوني · خبير ضرائب</span></span>
    </a>
    <nav class="nav-links" id="navLinks" aria-label="القائمة الرئيسية">
      {links}
      <a href="contact.html" class="nav-cta">طلب استشارة</a>
    </nav>
    <button class="nav-toggle" id="navToggle" aria-label="فتح القائمة" aria-expanded="false"><span></span><span></span><span></span></button>
  </div>
</header>
'''

def contact_band(title='للتواصل مع المكتب', text='اتصل بنا أو أرسل رسالة على واتساب، وسنحدد معك موعدًا في أحد الفرعين أو نتابع معك عن بعد.'):
    return f'''<section class="contact-band">
  <div class="container cb-grid">
    <div>
      <h2>{title}</h2>
      <p>{text}</p>
      <div class="cb-actions">
        <a href="tel:+20{PHONE1[1:]}" class="btn btn-gold">اتصال <span class="num">{PHONE1}</span></a>
        <a href="{WA}" target="_blank" rel="noopener" class="btn btn-line">{ICON['wa']} واتساب</a>
      </div>
    </div>
    <div class="office">
      <h4>فرع الإسماعيلية</h4>
      <p>107 شارع التحرير، الإسماعيلية أول<br>بجوار البنك العقاري</p>
    </div>
    <div class="office">
      <h4>فرع الشرقية</h4>
      <p>الصالحية القديمة، دوران عطالله، فاقوس<br>أعلى البنك الريفي</p>
    </div>
  </div>
</section>
'''

def footer():
    svc = ''.join(f'<li><a href="service.html?s={i}">{t}</a></li>' for i, t, _ in SERVICES[:6])
    return f'''<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <div class="footer-brand"><img src="logo-light.svg" alt="" width="34" height="84"/><div><b>محمود الباز قابيل</b><span>محاسب ومراجع قانوني · خبير ضرائب</span></div></div>
        <p>مقيد بسجل المحاسبين والمراجعين بوزارة المالية برقم <span class="num">44887</span>.</p>
      </div>
      <div>
        <h4>الخدمات</h4>
        <ul>{svc}</ul>
      </div>
      <div>
        <h4>المكتب</h4>
        <ul>
          <li><a href="about.html">عن المكتب</a></li>
          <li><a href="book.html">موسوعة الضرائب المصرية</a></li>
          <li><a href="articles.html">المقالات</a></li>
          <li><a href="tools.html">الأدوات المهنية</a></li>
          <li><a href="contact.html">التواصل</a></li>
        </ul>
      </div>
      <div>
        <h4>التواصل</h4>
        <ul>
          <li><a href="tel:+20{PHONE1[1:]}" class="num">{PHONE1}</a></li>
          <li><a href="{WA}" target="_blank" rel="noopener" class="num">{PHONE2}</a></li>
          <li><a href="mailto:{EMAIL}">{EMAIL}</a></li>
          <li><a href="https://www.linkedin.com/in/mahmoud-kabil/" target="_blank" rel="noopener">لينكدإن</a> · <a href="https://www.facebook.com/profile.php?id=61590778595481" target="_blank" rel="noopener">فيسبوك</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 مكتب محمود الباز قابيل. جميع الحقوق محفوظة.</span>
      <span class="tb-auth"><a href="admin.html">تسجيل الدخول</a> · <button type="button" data-open-register style="color:inherit">تسجيل جديد</button></span>
    </div>
  </div>
</footer>
'''

LOGIN_MODAL = '''<div class="modal-overlay" id="registerModal" aria-hidden="true">
  <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="regTitle">
    <button class="modal-close" data-close-register aria-label="إغلاق">&times;</button>
    <h3 id="regTitle">تسجيل جديد</h3>
    <p>سجّل بياناتك ليتواصل معك المكتب، ولتصلك تحديثات الضرائب والإصدارات الجديدة.</p>
    <form id="registerForm" autocomplete="off">
      <div class="form-group"><label for="rg-name">الاسم</label><input id="rg-name" name="name" type="text" required></div>
      <div class="form-row">
        <div class="form-group"><label for="rg-phone">رقم الهاتف</label><input id="rg-phone" name="phone" type="tel" required dir="ltr" pattern="[0-9+ ]{8,15}"></div>
        <div class="form-group"><label for="rg-email">البريد الإلكتروني</label><input id="rg-email" name="email" type="email" dir="ltr"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label for="rg-job">الصفة</label><select id="rg-job" name="job"><option>صاحب عمل أو شركة</option><option>محاسب</option><option>محامٍ</option><option>طالب أو حديث تخرج</option><option>أخرى</option></select></div>
        <div class="form-group"><label for="rg-gov">المحافظة</label><input id="rg-gov" name="gov" type="text"></div>
      </div>
      <div class="form-group"><label for="rg-note">ما الذي تحتاجه؟ <span class="muted">(اختياري)</span></label><textarea id="rg-note" name="note" style="min-height:80px"></textarea></div>
      <div class="form-error" id="rgError"></div>
      <button class="btn btn-primary full-btn" type="submit">تسجيل</button>
      <p class="form-note">تُستخدم بياناتك للتواصل معك فقط، ولا تُشارك مع أي جهة.</p>
    </form>
    <div class="ok"><b>تم التسجيل</b><p class="muted">شكرًا لك، سيتواصل معك المكتب.</p></div>
  </div>
</div>
'''

def tail(scripts=('config.js', 'main.js', 'extras.js')):
    s = ''.join(f'<script src="{x}?v=20261205a"></script>\n' for x in scripts)
    return f'''<button class="to-top" id="toTop" aria-label="العودة لأعلى الصفحة">{ICON['up']}</button>
<a href="{WA}" class="wa-float" target="_blank" rel="noopener" aria-label="مراسلة المكتب على واتساب">{ICON['wa']}<span>واتساب</span></a>
{LOGIN_MODAL}{s}</body>
</html>
'''

def page_hero(crumb, h1, p, extra_crumbs=''):
    return f'''<section class="page-hero">
  <div class="container">
    <nav class="crumbs" aria-label="مسار الصفحة"><a href="index.html">الرئيسية</a>{extra_crumbs}<span class="cur">{crumb}</span></nav>
    <h1>{h1}</h1>
    <p>{p}</p>
  </div>
</section>
'''

def practice_list(items, featured=False):
    rows = ''.join(f'''<a href="service.html?s={i}" class="reveal">
      <span class="idx">{n:02d}</span>
      <div><h3>{t}</h3><p>{d}</p></div>
      <span class="go">{ARROW}</span>
    </a>''' for n, (i, t, d) in enumerate(items, 1))
    return f'<div class="practice{" featured" if featured else ""}">{rows}</div>'

STEPS = [
 ('الجلسة الأولى', 'نراجع المستندات المتاحة ونحدد المطلوب بدقة، سواء كان مراجعة أو إقرارًا أو ملف نزاع.'),
 ('عرض مكتوب', 'نرسل نطاق العمل والمستندات المطلوبة والجدول الزمني والأتعاب قبل البدء.'),
 ('التنفيذ', 'ننجز العمل ونتابعه لدى مصلحة الضرائب واللجان والجهات المختصة حتى نهايته.'),
 ('التسليم والمتابعة', 'نسلم التقرير أو القرار مع مذكرة بما تم، ونتابع المواعيد القادمة.'),
]
def steps(items=STEPS):
    return '<ol class="steps">' + ''.join(f'<li class="reveal"><span class="n">{n:02d}</span><h3>{a}</h3><p>{b}</p></li>' for n, (a, b) in enumerate(items, 1)) + '</ol>'

def faq(items):
    return '<div class="faq-wrap">' + ''.join(f'''<div class="faq-item"><button class="faq-q" aria-expanded="false"><span>{q}</span><span class="fi"></span></button><div class="faq-a"><div>{a}</div></div></div>''' for q, a in items) + '</div>'

def write(name, body):
    open(name, 'w', encoding='utf-8').write(body)
    print('wrote', name)

LOGO_SVG = open('logo-light.svg', encoding='utf-8').read().replace('<svg ', '<svg class="logo-draw" role="img" aria-label="شعار محمود الباز قابيل" ', 1)

# =====================================================================
# الصفحة الرئيسية
# =====================================================================
index = head('محمود الباز قابيل | محاسب ومراجع قانوني وخبير ضرائب',
             'مكتب محمود الباز قابيل، محاسب ومراجع قانوني وخبير ضرائب بالإسماعيلية والشرقية: مراجعة الحسابات، المنازعات الضريبية، اعتماد القوائم المالية، تأسيس الشركات ودراسات الجدوى.') + header('index.html') + f'''
<main>
<section class="hero">
  <div class="hero-text">
    <span class="eyebrow">مكتب محاسبة ومراجعة قانونية</span>
    <h1 class="h-display">المراجعة القانونية <em>والمنازعات الضريبية</em></h1>
    <p class="lead">مكتب محمود الباز قابيل، محاسب ومراجع قانوني وخبير ضرائب. نراجع القوائم المالية ونعتمدها، ونتولى ملفات الفحص والطعن أمام اللجان الداخلية ولجان الطعن، إلى جانب تأسيس الشركات والإقرارات ودراسات الجدوى.</p>
    <div class="hero-actions">
      <a href="contact.html" class="btn btn-primary">طلب استشارة</a>
      <a href="services.html" class="btn btn-line">خدمات المكتب</a>
    </div>
    <div class="hero-facts">
      <div><b>قيد رقم <span class="num">44887</span></b><span>سجل المحاسبين والمراجعين</span></div>
      <div><b>فرعان</b><span>الإسماعيلية والشرقية</span></div>
      <div><b>منذ <span class="num">2015</span></b><span>في مهنة المحاسبة والمراجعة</span></div>
    </div>
  </div>
  <figure class="hero-panel">
    {LOGO_SVG}
    <figcaption>MAHMOUD ELBAZ KABIL · CPA &amp; LEGAL AUDITOR</figcaption>
  </figure>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">مجالات العمل</span><h2 class="h-section">ثماني خدمات، تخصصنا الرئيسي فيها المراجعة والمنازعات الضريبية</h2></div>
      <p class="lead">كل خدمة لها صفحة توضح نطاق العمل والمستندات المطلوبة وخطوات التنفيذ.</p>
    </div>
    {practice_list(SERVICES, featured=True)}
  </div>
</section>

<section class="section book-band">
  <div class="container book-feature">
    <a href="book.html" class="book-cover tilt" aria-label="تفاصيل كتاب موسوعة الضرائب المصرية">
      <img src="book-cover-sm.jpg" alt="غلاف كتاب موسوعة الضرائب المصرية" width="560" height="793" loading="lazy"/>
    </a>
    <div class="book-copy reveal">
      <span class="eyebrow">صدر حديثًا · الطبعة الأولى <span class="num">2026</span></span>
      <h2 class="h-section">موسوعة الضرائب المصرية</h2>
      <p class="book-sub">دراسة موضوعية في ضوء التشريعات والأحكام والتعليمات حتى نوفمبر <span class="num">2026</span></p>
      <p class="muted">تجمع في كل موضوع النص القانوني واللائحة والتعليمات وأحكام القضاء وقرارات لجان الطعن، مع أمثلة محلولة وصيغ جاهزة للتطبيق. مرتبة حسب الموضوع لا حسب القانون.</p>
      <ul class="book-facts">
        <li><b class="num">464</b><span>صفحة</span></li>
        <li><b class="num">16</b><span>بابًا</span></li>
        <li><b class="num">7</b><span>ملاحق وفهارس</span></li>
        <li><b>دار العلوم</b><span>للنشر والتوزيع</span></li>
      </ul>
      <div class="hero-actions">
        <a href="book.html#order" class="btn btn-primary">اطلب نسختك</a>
        <a href="book.html" class="btn btn-line">تفاصيل الكتاب ومحتوياته</a>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container split about-home">
    <div>
    <div>
      <span class="eyebrow">عن المكتب</span>
      <h2 class="h-section">ممارسة مهنية تقوم على المراجعة القانونية والمنازعات الضريبية</h2>
      <div class="prose" style="margin-top:22px">
        <p>بدأ محمود الباز قابيل العمل في المهنة سنة <span class="num">2015</span> في مكاتب المحاسبة والمراجعة، ثم أسس مكتبه الخاص بفرعيه في الإسماعيلية والشرقية.</p>
        <p>يتولى المكتب <strong>المراجعة القانونية للقوائم المالية</strong> و<strong>المنازعات الضريبية</strong> مع المصلحة أمام اللجان الداخلية ولجان الطعن، ويخدم عملاءه في الإسماعيلية والشرقية ومنطقة القناة.</p>
      </div>
      <a href="about.html" class="link-arrow">المزيد عن المكتب {ARROW}</a>
    </div>
          <ul class="cred">
      <li><span>الصفة</span><b>محاسب ومراجع قانوني، خبير ضرائب</b></li>
      <li><span>القيد</span><b>سجل المحاسبين والمراجعين بوزارة المالية، رقم <span class="num">44887</span></b></li>
      <li><span>الدراسة</span><b>دراسات عليا في المحاسبة والمراجعة، كلية التجارة، جامعة قناة السويس</b></li>
      <li><span>العضويات</span><b>جمعية الضرائب المصرية، الجمعية المصرية للمالية العامة والضرائب، جمعية التشريع الضريبي</b></li>
      <li><span>المؤلفات</span><b><a href="book.html">موسوعة الضرائب المصرية</a>، دار العلوم، <span class="num">2026</span></b></li>
    </ul>
    </div>
    <figure class="cards-pair home-cards" aria-label="بطاقة المكتب">
      <img class="cp-back" src="img/card-back.png" alt="" width="700" height="400" loading="lazy">
      <img class="cp-front" src="img/card-front.png" alt="بطاقة محمود الباز قابيل بوجهيها" width="700" height="400" loading="lazy">
    </figure>
  </div>
</section>

<section class="section bg-ink">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">طريقة العمل</span><h2 class="h-section">من الجلسة الأولى حتى التسليم</h2></div>
      <p class="lead">نطاق العمل والأتعاب يُتفق عليهما كتابةً قبل البدء.</p>
    </div>
    {steps()}
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">المقالات</span><h2 class="h-section">أحدث ما نُشر</h2></div>
      <a href="articles.html" class="link-arrow" style="justify-self:end">كل المقالات {ARROW}</a>
    </div>
    <div class="articles-grid" id="homeArticles"></div>
  </div>
</section>

<section class="section bg-paper">
  <div class="container split list-wide">
    <div>
      <span class="eyebrow">أسئلة متكررة</span>
      <h2 class="h-section">قبل أن تتواصل معنا</h2>
    </div>
    {faq([
      ('ما المستندات المطلوبة لتأسيس شركة؟', 'تختلف حسب الشكل القانوني، وتشمل عادة صور بطاقات الشركاء، وعقد إيجار أو تمليك للمقر، وتحديد النشاط ورأس المال. نرسل لك القائمة الكاملة بعد تحديد نوع الشركة.'),
      ('وصلني نموذج ربط من مصلحة الضرائب، ماذا أفعل؟', 'ميعاد الطعن محدد بالقانون ويبدأ من تاريخ الإخطار، فلا تؤجل. أرسل لنا صورة النموذج وتاريخ استلامه، ونحدد معك الموقف والمستندات المطلوبة للطعن.'),
      ('هل تعملون مع عملاء خارج الإسماعيلية والشرقية؟', 'نعم. كثير من الأعمال يمكن إنجازها عن بعد عبر الهاتف وواتساب والبريد الإلكتروني، مع زيارة المكتب عند الحاجة.'),
      ('كيف تُحدَّد الأتعاب؟', 'حسب حجم النشاط وطبيعة الخدمة. بعد الجلسة الأولى نرسل عرضًا مكتوبًا بالنطاق والأتعاب، ولا يبدأ العمل إلا بعد موافقتك.'),
    ])}
  </div>
</section>
</main>
''' + contact_band() + footer() + tail()
write('index.html', index)

# =====================================================================
# الخدمات
# =====================================================================
services = head('الخدمات | مكتب محمود الباز قابيل', 'خدمات مكتب محمود الباز قابيل: مراجعة الحسابات، الضرائب والمنازعات الضريبية، اعتماد القوائم المالية، تأسيس الشركات، دراسات الجدوى، حلول الاستيراد، إمساك الدفاتر والاستشارات.') + header('services.html') + '<main>' + page_hero('الخدمات', 'خدمات المكتب', 'ثماني خدمات في المحاسبة والمراجعة والضرائب. اختر الخدمة لتعرف نطاق العمل والمستندات المطلوبة وخطوات التنفيذ.') + f'''
<section class="section">
  <div class="container">
    {practice_list(SERVICES, featured=True)}
  </div>
</section>
<section class="section bg-paper">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">طريقة العمل</span><h2 class="h-section">أربع مراحل في كل خدمة</h2></div></div>
    {steps()}
  </div>
</section>
</main>
''' + contact_band() + footer() + tail()
write('services.html', services)

# =====================================================================
# صفحة الخدمة (تُملأ من extras.js)
# =====================================================================
service = head('تفاصيل الخدمة | مكتب محمود الباز قابيل', 'تفاصيل خدمات مكتب محمود الباز قابيل.') + header('services.html') + '<main>' + page_hero('تفاصيل الخدمة', '<span id="svcTitle">تفاصيل الخدمة</span>', '<span id="svcIntro"></span>', '<a href="services.html">الخدمات</a>') + '''
<div id="serviceMount"></div>
</main>
''' + contact_band() + footer() + tail()
write('service.html', service)

# =====================================================================
# عن المكتب
# =====================================================================
about = head('عن المكتب | محمود الباز قابيل', 'محمود الباز قابيل، محاسب ومراجع قانوني وخبير ضرائب، مقيد بسجل المحاسبين والمراجعين برقم 44887، بفرعين في الإسماعيلية والشرقية.') + header('about.html') + '<main>' + page_hero('عن المكتب', 'محمود الباز قابيل', 'محاسب ومراجع قانوني وخبير ضرائب، مقيد بسجل المحاسبين والمراجعين بوزارة المالية.') + f'''
<section class="section">
  <div class="container split wide-start">
    <div class="prose reveal">
      <span class="eyebrow">المكتب</span>
      <p>بدأ محمود الباز قابيل العمل في المهنة سنة <span class="num">2015</span> في مكاتب المحاسبة والمراجعة، ثم أسس مكتبه الخاص بفرعيه في الإسماعيلية والشرقية، ويخدم عملاءه في الإسماعيلية والشرقية ومنطقة القناة.</p>
      <p>تقوم ممارسته المهنية على <strong>المراجعة القانونية للقوائم المالية</strong>، وعلى <strong>المنازعات الضريبية</strong> مع المصلحة أمام اللجان الداخلية ولجان الطعن. ويقدم المكتب إلى جانب ذلك خدمات تأسيس الشركات، والإقرارات الضريبية، واعتماد القوائم المالية، ودراسات الجدوى المالية والاقتصادية.</p>
      <p>له اهتمام خاص بربط النظم الحديثة بالمراجعة الإلكترونية، وبتحليل مجتمع الفواتير الإلكترونية كاملًا لاكتشاف المخاطر، وهو ما بُنيت عليه <a href="tools.html" style="border-bottom:1px solid var(--gold)">أداة فحص الفواتير</a> المتاحة على الموقع.</p>
      <p>صدر له كتاب <a href="book.html" style="border-bottom:1px solid var(--gold)">موسوعة الضرائب المصرية</a> عن دار العلوم للنشر والتوزيع، الطبعة الأولى <span class="num">2026</span>.</p>
    </div>
    <div><ul class="cred reveal">
      <li><span>الصفة</span><b>محاسب ومراجع قانوني، خبير ضرائب</b></li>
      <li><span>القيد</span><b>سجل المحاسبين والمراجعين، رقم <span class="num">44887</span></b></li>
      <li><span>الدراسة</span><b>دراسات عليا في المحاسبة والمراجعة، كلية التجارة، جامعة قناة السويس</b></li>
      <li><span>العضويات</span><b>جمعية الضرائب المصرية<br>الجمعية المصرية للمالية العامة والضرائب<br>جمعية التشريع الضريبي</b></li>
      <li><span>الشركات</span><b>مؤسس وشريك في الحارس جروب لإدارة المشروعات، وفي انترسوفت للحلول المتكاملة ودعم ريادة الأعمال</b></li>
      <li><span>الفروع</span><b>الإسماعيلية · الشرقية</b></li>
    </ul>
    <figure class="cards-pair" aria-label="بطاقة المكتب">
      <img class="cp-back" src="img/card-back.png" alt="" width="700" height="400" loading="lazy">
      <img class="cp-front" src="img/card-front.png" alt="بطاقة محمود الباز قابيل بوجهيها" width="700" height="400" loading="lazy">
    </figure></div>
  </div>
</section>
<section class="section bg-paper">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">مجالات العمل</span><h2 class="h-section">خدمات المكتب</h2></div><a href="services.html" class="link-arrow" style="justify-self:end">كل الخدمات {ARROW}</a></div>
    {practice_list(SERVICES[:4], featured=True)}
  </div>
</section>
<section class="section">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">مبادئ العمل</span><h2 class="h-section">ما نلتزم به مع كل عميل</h2></div></div>
    <ol class="steps">
      <li class="reveal"><span class="n">01</span><h3>الاستقلال</h3><p>رأي مهني محايد في المراجعة، لا يتأثر بطلب العميل أو بنتيجة يرغب فيها.</p></li>
      <li class="reveal"><span class="n">02</span><h3>السرية</h3><p>بيانات العميل ومستنداته لا تُستخدم إلا في العمل المتفق عليه.</p></li>
      <li class="reveal"><span class="n">03</span><h3>الوضوح</h3><p>نطاق العمل والأتعاب والمواعيد مكتوبة ومتفق عليها قبل البدء.</p></li>
      <li class="reveal"><span class="n">04</span><h3>الالتزام بالمواعيد</h3><p>مواعيد الإقرارات والطعون محددة بالقانون، ونعمل على أساسها.</p></li>
    </ol>
  </div>
</section>
</main>
''' + contact_band() + footer() + tail()
write('about.html', about)

# =====================================================================
# التواصل
# =====================================================================
opts = ''.join(f'<option>{t}</option>' for _, t, _ in SERVICES)
contact = head('التواصل | مكتب محمود الباز قابيل', 'عناوين فرعي الإسماعيلية والشرقية وأرقام التواصل مع مكتب محمود الباز قابيل.') + header('contact.html') + '<main>' + page_hero('التواصل', 'التواصل مع المكتب', 'يمكنك الاتصال أو المراسلة على واتساب، أو ترك رسالتك في النموذج وسنرد عليك.') + f'''
<section class="section">
  <div class="container contact-grid">
    <div class="reveal">
      <ul class="info-list">
        <li><span>فرع الإسماعيلية</span><b>107 شارع التحرير، الإسماعيلية أول، بجوار البنك العقاري</b></li>
        <li><span>فرع الشرقية</span><b>الصالحية القديمة، دوران عطالله، فاقوس، أعلى البنك الريفي</b></li>
        <li><span>الهاتف</span><a href="tel:+20{PHONE1[1:]}" class="num">{PHONE1}</a></li>
        <li><span>واتساب</span><a href="{WA}" target="_blank" rel="noopener" class="num">{PHONE2}</a></li>
        <li><span>البريد</span><a href="mailto:{EMAIL}">{EMAIL}</a></li>
        <li><span>مواعيد العمل</span><b>السبت إلى الخميس، 9 ص إلى 5 م</b></li>
      </ul>
    </div>
    <div class="form-card reveal">
      <h2>رسالة إلى المكتب</h2>
      <p>تُرسَل رسالتك عبر واتساب إلى رقم المكتب.</p>
      <form id="contactForm">
        <div class="form-row">
          <div class="form-group"><label for="cf-name">الاسم</label><input id="cf-name" type="text" name="name" required autocomplete="name"></div>
          <div class="form-group"><label for="cf-phone">رقم الهاتف</label><input id="cf-phone" type="tel" name="phone" required dir="ltr" autocomplete="tel"></div>
        </div>
        <div class="form-group"><label for="cf-svc">الخدمة</label><select id="cf-svc" name="service"><option>استفسار عام</option>{opts}</select></div>
        <div class="form-group"><label for="cf-msg">الرسالة</label><textarea id="cf-msg" name="msg" required></textarea></div>
        <button type="submit" class="btn btn-primary full-btn">إرسال عبر واتساب</button>
      </form>
    </div>
  </div>
  <div class="container"><div class="map-wrap"><iframe src="https://maps.google.com/maps?q=107%20%D8%B4%D8%A7%D8%B1%D8%B9%20%D8%A7%D9%84%D8%AA%D8%AD%D8%B1%D9%8A%D8%B1%20%D8%A7%D9%84%D8%A5%D8%B3%D9%85%D8%A7%D8%B9%D9%8A%D9%84%D9%8A%D8%A9&amp;z=15&amp;output=embed" loading="lazy" title="موقع فرع الإسماعيلية على الخريطة"></iframe></div></div>
</section>
</main>
''' + footer() + tail()
write('contact.html', contact)

# =====================================================================
# المقالات
# =====================================================================
articles = head('المقالات | مكتب محمود الباز قابيل', 'مقالات في الضرائب المصرية والفاتورة الإلكترونية وتأسيس الشركات ودراسات الجدوى.') + header('articles.html') + '<main>' + page_hero('المقالات', 'المقالات', 'شروح عملية في ضريبة الدخل والقيمة المضافة والإجراءات والمنازعات والفاتورة الإلكترونية وتأسيس الشركات والمراجعة، مع مراجع كل موضوع.') + '''
<section class="section">
  <div class="container">
    <div class="articles-toolbar">
      <div class="search-box"><input type="search" id="articleSearch" placeholder="ابحث في المقالات" aria-label="ابحث في المقالات"></div>
      <div class="cat-filters" id="catFilters"></div>
    </div>
    <div class="articles-grid" id="articlesGrid"></div>
    <div class="center-wrap"><button type="button" class="btn btn-line" id="moreArticles" hidden>عرض مقالات أخرى</button></div>
  </div>
</section>
</main>
''' + contact_band() + footer() + tail()
write('articles.html', articles)

# =====================================================================
# الأدوات
# =====================================================================
TOOLS = [
 ('invoice-audit.html', 'فحص الفواتير الإلكترونية', 'ترفع ملف Excel بالفواتير، فتُحلَّل بخوارزميات التعلم الآلي غير الموجَّه لاكتشاف الفواتير الشاذة، ثم تحصل على تقرير قابل للطباعة. تتم المعالجة داخل متصفحك ولا تُرفع البيانات إلى أي خادم.', ['Isolation Forest', 'Autoencoders', 'تصدير Excel و PDF'], 'فتح الأداة'),
 ('gs1.html', 'أكواد GS1 العربية', 'أداة لتوليد وفهم أكواد GS1 والباركود وفق المعايير الدولية، لاستخدامها في تكويد الأصناف بمنظومة الفاتورة الإلكترونية.', ['توليد الأكواد', 'شرح بنية الكود', 'التكويد الضريبي'], 'فتح الأداة'),
 ('audit-sim.html', 'محاكي المراجعة', 'تطبيق تعليمي يمر بمراحل عملية المراجعة وفق معايير المراجعة المصرية، بأسئلة وتطبيقات وتقييم في النهاية. مناسب للطلاب وحديثي التخرج.', ['ست مراحل', 'أسئلة تطبيقية', 'تقييم فوري'], 'بدء المحاكاة'),
]
rows = ''.join(f'''<div class="tool-row reveal">
      <span class="idx">{n:02d}</span>
      <div><h3>{t}</h3><p>{d}</p><div class="specs">{"".join(f"<span>{x}</span>" for x in sp)}</div></div>
      <a href="{h}" class="btn btn-line">{b}</a>
    </div>''' for n, (h, t, d, sp, b) in enumerate(TOOLS, 1))
tools = head('الأدوات المهنية | مكتب محمود الباز قابيل', 'أدوات مجانية من مكتب محمود الباز قابيل: فحص الفواتير الإلكترونية، أكواد GS1، ومحاكي المراجعة.') + header('tools.html') + '<main>' + page_hero('الأدوات', 'الأدوات المهنية', 'ثلاث أدوات مجانية طورها المكتب للمحاسبين والمراجعين والطلاب.') + f'''
<section class="section">
  <div class="container"><div class="tools-list">{rows}</div></div>
</section>
</main>
''' + contact_band('تحتاج مساعدة في قراءة النتائج؟', 'إذا أظهر الفحص فواتير تحتاج تفسيرًا، يمكننا مراجعتها معك.') + footer() + tail()
write('tools.html', tools)

# =====================================================================
# صفحة الكتاب
# =====================================================================
CHAPTERS = [
 ('تمهيدي', 'الأحكام العامة ومصادر القاعدة الضريبية', 19, 'مصادر التشريع وتدرجها · الفتوى الضريبية وحجيتها · حالات المثل والسوابق · سريان القانون من حيث الزمان · الرقابة الدستورية · تطور قانون الضريبة على الدخل'),
 ('1', 'الضريبة على دخل الأشخاص الطبيعيين', 49, 'المرتبات وما في حكمها · النشاط التجاري والصناعي · المهن الحرة وغير التجارية · الثروة العقارية · التصرفات العقارية'),
 ('2', 'الضريبة على أرباح الأشخاص الاعتبارية', 77, 'نطاق الخضوع · التكاليف واجبة الخصم · الخسائر والمعالجات المحاسبية الضريبية · الإعفاءات والحوافز'),
 ('3', 'الضريبة على عوائد رأس المال', 101, 'الأرباح الرأسمالية · توزيعات الأرباح · السندات وأذون الخزانة وصناديق الاستثمار · الجزاء المالي بالمادة 87 مكرر'),
 ('4', 'الأنظمة الخاصة وقوانين التسوية', 121, 'الخصم والتحصيل تحت حساب الضريبة · المبالغ المدفوعة لغير المقيمين · النظام المبسط · المادة الثالثة من القانون 30 لسنة 2023 · القانون 5 لسنة 2025'),
 ('5', 'الضريبة على القيمة المضافة', 143, 'الإطار العام · التسجيل والتوقف · الواقعة المنشئة والوعاء · الإعفاءات · الخصم والرد · التصدير والسعر الصفري · ضريبة الجدول'),
 ('6', 'الضرائب والرسوم الأخرى', 175, 'الضريبة على العقارات المبنية · ضريبة الدمغة · رسم تنمية الموارد المالية للدولة · المساهمة التكافلية للتأمين الصحي الشامل'),
 ('7', 'الإجراءات الضريبية الموحدة', 203, 'رقم التسجيل الموحد · الدفاتر والفاتورة والإيصال الإلكتروني · الإقرار وتعديله · الفحص والربط · سرية المعلومات · حزمتا التيسيرات'),
 ('8', 'المنازعات الضريبية', 229, 'الطعن على الربط واللجان الداخلية · لجان الطعن الضريبي · الطعن القضائي · إنهاء المنازعات بالتراضي'),
 ('9', 'التحصيل والحجز والتقادم', 247, 'الأداء ومقابل التأخير · الحجز الإداري والتنفيذي · ضمانات التحصيل · التقادم وانقطاعه · رد الضريبة والمقاصة'),
 ('10', 'التهرب والعقوبات والتسوية', 265, 'المخالفات وغراماتها · التهرب الضريبي · التصالح في الجرائم الضريبية · المسؤولية المهنية للمحاسب والوكيل · قوانين التسوية والتجاوز'),
 ('11', 'قواعد القانون المدني والإداري ذات الأثر الضريبي', 283, 'التصرفات والعقود · الظروف الطارئة والقوة القاهرة · الإثبات · التقادم المسقط في القانون المدني · مبادئ إجرائية عامة'),
 ('12', 'أسس المحاسبة الضريبية للأنشطة', 297, 'الإطار العام للمحاسبة التقديرية · نسب صافي الربح للأنشطة التجارية والصناعية والحرفية والخدمات والمقاولات · أنشطة لها أسس خاصة'),
 ('13', 'معايير المحاسبة المصرية والقوانين الضريبية', 329, 'الأصول الثابتة والإهلاك · المخصصات والديون · الإيراد والمخزون والعقود · التأجير والعملات الأجنبية والضريبة المؤجلة · جدول التسويات'),
 ('14', 'المعاملات الدولية والاقتصاد الرقمي وحوافز الاستثمار', 347, 'التسعير التحويلي · الحد الأدنى العالمي للضريبة · الاقتصاد الرقمي والأنشطة الإلكترونية · حوافز قانون الاستثمار والمناطق الحرة'),
 ('15', 'مبادئ لجان الطعن الضريبي', 369, 'الإثبات وعبؤه · الربط والإخطار والطعن · الاختصاص وحجية القرارات · الإيرادات والتكاليف · غير المقيمين · الإعفاءات · الدمغة ورسم التنمية'),
]
APPX = [
 ('المسائل التطبيقية', 393, 'مسائل محلولة في الضريبة على الدخل والتصرفات العقارية والقيمة المضافة والإجراءات والتحصيل، ومسائل من واقع آراء المصلحة وقرارات اللجان.'),
 ('الدليل المهني', 411, 'مسؤولية المحاسب، وجدول المواعيد القانونية، وقائمة مراجعة صحيفة الطعن، ومقارنة بين طرق التسوية.'),
 ('الصيغ العملية في المنازعات الضريبية', 419, 'صحيفة الطعن على نموذج الربط، ومذكرات الدفاع أمام اللجنة الداخلية ولجنة الطعن، وصحيفة الطعن أمام القضاء الإداري، والدفع بالتقادم، وطلبات إنهاء المنازعة ورفع الحجز والتقسيط والرأي المسبق.'),
 ('فهرس التشريعات', 429, 'القوانين، ثم القرارات واللوائح والكتب الدورية التي رجع إليها الكتاب.'),
 ('فهرس المبادئ القضائية والإدارية', 439, 'الأحكام القضائية، والفتاوى وقرارات لجان الطعن، وآراء المصلحة وكتبها الدورية.'),
 ('مسرد المصطلحات', 451, 'تعريف مختصر للمصطلحات الضريبية والمحاسبية المستخدمة في الكتاب.'),
 ('الفهرس التحليلي للموضوعات', 455, 'فهرس هجائي يحيلك إلى كل صفحة ورد فيها الموضوع، من الباب التمهيدي حتى الباب الخامس عشر.'),
]
AUD = [
 ('المحاسبون', 'إعداد الإقرارات، وتحديد التكاليف واجبة الخصم، وتسوية الفروق بين الربح المحاسبي والوعاء الضريبي، والتعامل مع الفاتورة الإلكترونية.'),
 ('المراجعون', 'ربط معايير المحاسبة المصرية بالقوانين الضريبية، وفحص المعالجات في الإهلاك والمخصصات والمخزون والضريبة المؤجلة قبل التوقيع على القوائم.'),
 ('المحامون', 'مواعيد الطعن وإجراءاته، والدفوع أمام اللجان والقضاء، وقواعد الإثبات والتقادم، مع صيغ جاهزة لصحف الطعن ومذكرات الدفاع.'),
 ('العاملون بالمصلحة والإدارات المالية', 'مرجع منظم للنصوص والتعليمات والكتب الدورية في الفحص والربط والتحصيل، بترتيب يسهل الوصول إلى المسألة.'),
 ('الباحثون والدارسون', 'عرض للقاعدة الضريبية من مصادرها وتطورها التشريعي وموقف القضاء منها، مع فهارس للتشريعات والمبادئ والمصطلحات.'),
]
QS = [
 ('متى يبدأ ميعاد الطعن على نموذج الربط، وما الفرق بين اللجنة الداخلية ولجنة الطعن؟', 'الباب الثامن: المنازعات الضريبية'),
 ('كيف تعالج الفروق بين الربح المحاسبي والضريبي في الإهلاك والمخصصات والضريبة المؤجلة؟', 'الباب الثالث عشر: معايير المحاسبة والقوانين الضريبية'),
 ('ما شروط خصم ضريبة المدخلات وردها، ومتى يطبق السعر الصفري على التصدير؟', 'الباب الخامس: الضريبة على القيمة المضافة'),
 ('من يخضع للنظام المبسط للمشروعات المتوسطة والصغيرة ومتناهية الصغر، وما الذي يتغير في معاملته؟', 'الباب الرابع: الأنظمة الخاصة وقوانين التسوية'),
 ('كيف يحسب مقابل التأخير، ومتى تتقادم الضريبة وما الذي يقطع التقادم؟', 'الباب التاسع: التحصيل والحجز والتقادم'),
 ('ما التزامات الممول في الفاتورة والإيصال الإلكتروني، وما الغرامة عند المخالفة؟', 'البابان السابع والعاشر'),
 ('كيف تفرض الضريبة على التصرفات العقارية وإيرادات الثروة العقارية؟', 'الباب الأول: دخل الأشخاص الطبيعيين'),
 ('ما قواعد التسعير التحويلي، وما أثر الحد الأدنى العالمي للضريبة على الشركات في مصر؟', 'الباب الرابع عشر: المعاملات الدولية والاقتصاد الرقمي'),
]
FEAT = [
 ('ترتيب حسب الموضوع', 'تجد أحكام المسألة كاملة في مكانها، بدل أن تتنقل بين قانون الدخل وقانون القيمة المضافة وقانون الإجراءات واللوائح.'),
 ('تحديث حتى نوفمبر 2026', 'يشمل القانون 5 لسنة 2025 بشأن تسوية أوضاع بعض الممولين، وحزمتي التيسيرات الضريبية، والتحول الرقمي في الإجراءات.'),
 ('النص ومعه تطبيقه', 'كل قاعدة يتبعها ما صدر بشأنها من تعليمات وفتاوى، وما استقرت عليه لجان الطعن والمحاكم.'),
 ('أمثلة محلولة في كل باب', 'تطبيقات رقمية توضح أثر القاعدة على الضريبة المستحقة، إلى جانب ملحق كامل للمسائل التطبيقية.'),
 ('صيغ جاهزة للاستخدام', 'نماذج لصحف الطعن ومذكرات الدفاع والطلبات المقدمة للمصلحة، تعدلها حسب حالتك.'),
 ('وصول سريع للمعلومة', 'فهرس للتشريعات، وآخر للمبادئ القضائية والإدارية، ومسرد للمصطلحات، وفهرس تحليلي هجائي.'),
]
chap_html = ''.join(f'''<li class="chap">
        <span class="chap-n">{"باب تمهيدي" if n == "تمهيدي" else "الباب " + n}</span>
        <div><h3>{t}</h3><p>{d}</p></div>
        <span class="chap-p">ص <span class="num">{p}</span></span>
      </li>''' for n, t, p, d in CHAPTERS)
appx_html = ''.join(f'''<li class="chap">
        <span class="chap-n">ملحق <span class="num">{i}</span></span>
        <div><h3>{t}</h3><p>{d}</p></div>
        <span class="chap-p">ص <span class="num">{p}</span></span>
      </li>''' for i, (t, p, d) in enumerate(APPX, 1))
aud_html = ''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in AUD)
qs_html = ''.join(f'<li><p>{q}</p><span>{a}</span></li>' for q, a in QS)
feat_html = ''.join(f'<li class="reveal"><span class="n">{n:02d}</span><h3>{a}</h3><p>{b}</p></li>' for n, (a, b) in enumerate(FEAT, 1))

book_ld = '''<meta property="og:type" content="book"/>
<meta property="og:locale" content="ar_EG"/>
<meta property="og:title" content="موسوعة الضرائب المصرية | محمود الباز قابيل"/>
<meta property="og:description" content="دراسة موضوعية في ضوء التشريعات والأحكام والتعليمات حتى نوفمبر 2026، في 464 صفحة. دار العلوم للنشر والتوزيع."/>
<meta property="og:image" content="https://mahmoudkabil.github.io/cpambk/book-cover.jpg"/>
<meta name="twitter:card" content="summary_large_image"/>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Book","name":"موسوعة الضرائب المصرية","alternativeHeadline":"دراسة موضوعية في ضوء التشريعات والأحكام والتعليمات حتى نوفمبر 2026","author":{"@type":"Person","name":"محمود الباز قابيل","jobTitle":"محاسب ومراجع قانوني"},"publisher":{"@type":"Organization","name":"دار العلوم للنشر والتوزيع"},"isbn":"978-977-380-916-4","numberOfPages":464,"bookEdition":"الطبعة الأولى","datePublished":"2026","inLanguage":"ar","bookFormat":"https://schema.org/Paperback","image":"https://mahmoudkabil.github.io/cpambk/book-cover.jpg"}</script>
'''

book = head('موسوعة الضرائب المصرية | محمود الباز قابيل', 'موسوعة الضرائب المصرية لمحمود الباز قابيل، محاسب ومراجع قانوني. دراسة موضوعية في ضوء التشريعات والأحكام والتعليمات حتى نوفمبر 2026، في 464 صفحة. دار العلوم للنشر والتوزيع.', book_ld) + header('book.html') + f'''<main>
<section class="book-hero">
  <div class="container book-feature">
    <figure class="book-cover big tilt"><img src="book-cover.jpg" alt="غلاف كتاب موسوعة الضرائب المصرية" width="989" height="1400"/></figure>
    <div class="book-copy">
      <nav class="crumbs" aria-label="مسار الصفحة"><a href="index.html">الرئيسية</a><span class="cur">موسوعة الضرائب المصرية</span></nav>
      <span class="eyebrow">صدر حديثًا · الطبعة الأولى <span class="num">2026</span></span>
      <h1 class="h-display">موسوعة الضرائب المصرية</h1>
      <p class="book-sub">دراسة موضوعية في ضوء التشريعات والأحكام والتعليمات حتى نوفمبر <span class="num">2026</span></p>
      <p class="muted">تجمع لك في كل موضوع النص القانوني واللائحة والتعليمات وأحكام القضاء وقرارات لجان الطعن، مع أمثلة محلولة وصيغ جاهزة للتطبيق.</p>
      <ul class="book-facts">
        <li><b class="num">464</b><span>صفحة</span></li>
        <li><b class="num">16</b><span>بابًا، من التمهيدي حتى مبادئ لجان الطعن</span></li>
        <li><b class="num">7</b><span>ملاحق وفهارس</span></li>
        <li><b>نوفمبر <span class="num">2026</span></b><span>آخر ما شمله التحديث</span></li>
      </ul>
      <div class="hero-actions">
        <a href="#order" class="btn btn-primary">اطلب نسختك</a>
        <a href="https://wa.me/{BOOK_WA}?text=%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%AD%D8%AC%D8%B2%20%D9%86%D8%B3%D8%AE%D8%A9%20%D9%85%D9%86%20%D9%83%D8%AA%D8%A7%D8%A8%20%D9%85%D9%88%D8%B3%D9%88%D8%B9%D8%A9%20%D8%A7%D9%84%D8%B6%D8%B1%D8%A7%D8%A6%D8%A8%20%D8%A7%D9%84%D9%85%D8%B5%D8%B1%D9%8A%D8%A9" target="_blank" rel="noopener" class="btn btn-line">{ICON['wa']} واتساب <span class="num">01034005030</span></a>
      </div>
      <p class="small-note">نسخة مطبوعة فقط · دار العلوم للنشر والتوزيع</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">فكرة الكتاب</span>
      <h2 class="h-section">الموضوع أولًا، ثم مصادره</h2>
    </div>
    <div class="prose reveal">
      <p>أحكام المسألة الضريبية الواحدة لا تجدها عادة في مكان واحد. مقابل التأخير مثلًا تحكمه نصوص في قانون الإجراءات الضريبية الموحد، وتفسره تعليمات المصلحة، وتطبقه لجان الطعن والمحاكم بطرق قد تختلف. ومن يبحث عن حكم التصرف العقاري يحتاج إلى قانون الضريبة على الدخل ولائحته والكتب الدورية وأحكام القضاء معًا.</p>
      <p>لهذا رُتبت الموسوعة <strong>حسب الموضوع لا حسب القانون</strong>. في كل باب تقرأ القاعدة من مصدرها، ثم ما استقرت عليه التعليمات والفتاوى، ثم موقف لجان الطعن والقضاء، ثم أمثلة تطبيقية توضح أثرها في الحساب الفعلي للضريبة.</p>
    </div>
  </div>
</section>

<section class="section bg-paper">
  <div class="container split list-wide">
    <div>
      <span class="eyebrow">لمن هذا الكتاب</span>
      <h2 class="h-section">لكل من يتعامل مع الضريبة في عمله</h2>
    </div>
    <ul class="aud-list reveal">{aud_html}</ul>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">من واقع العمل</span><h2 class="h-section">أسئلة يومية تجد إجابتها في الموسوعة</h2></div>
      <p class="lead">أمثلة قليلة من مئات المسائل التي يتناولها الكتاب، ومع كل سؤال الباب الذي يجيب عنه.</p>
    </div>
    <ul class="q-grid reveal">{qs_html}</ul>
  </div>
</section>

<section class="section bg-cream" id="contents">
  <div class="container">
    <div class="sec-head">
      <div><span class="eyebrow">محتويات الكتاب</span><h2 class="h-section">ستة عشر بابًا تغطي المنظومة الضريبية</h2></div>
      <p class="lead">يبدأ كل باب بتمهيد، وينتهي بأمثلة تطبيقية وخلاصة وقائمة بمراجع الجزء. وبجوار كل باب رقم الصفحة التي يبدأ منها.</p>
    </div>
    <ol class="toc">{chap_html}</ol>
    <div class="sec-head" style="margin-top:88px">
      <div><span class="eyebrow">الملاحق السبعة</span><h2 class="h-section">ما تحتاجه على المكتب وأنت تعمل</h2></div>
      <p class="lead">مسائل محلولة، ونماذج طعون ومذكرات، وجدول بالمواعيد القانونية، وفهارس تصل بها إلى النص أو الحكم في دقيقة.</p>
    </div>
    <ol class="toc">{appx_html}</ol>
  </div>
</section>

<section class="section bg-ink">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">ما يميز الموسوعة</span><h2 class="h-section">بين النص والتطبيق</h2></div></div>
    <ol class="steps three">{feat_html}</ol>
  </div>
</section>

<section class="section">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">المؤلف</span>
      <h2 class="h-section">محمود الباز قابيل</h2>
      <p class="muted" style="margin-bottom:20px">محاسب ومراجع قانوني</p>
      <div class="prose">
        <p>محاسب ومراجع قانوني وخبير ضرائب، مقيد بسجل المحاسبين والمراجعين بوزارة المالية. بدأ العمل في المهنة سنة <span class="num">2015</span> في مكاتب المحاسبة والمراجعة، ثم أسس مكتبه الخاص بفرعيه في الإسماعيلية والشرقية.</p>
        <p>تقوم ممارسته المهنية على المراجعة القانونية للقوائم المالية، وعلى المنازعات الضريبية مع المصلحة أمام اللجان الداخلية ولجان الطعن. دراسات عليا في المحاسبة والمراجعة، كلية التجارة، جامعة قناة السويس.</p>
        <p>وهو خبير في دراسات الجدوى المالية والاقتصادية، ومؤسس وشريك في الحارس جروب لإدارة المشروعات وفي انترسوفت للحلول المتكاملة ودعم ريادة الأعمال.</p>
      </div>
      <a href="about.html" class="link-arrow">عن المكتب {ARROW}</a>
    </div>
    <div class="reveal">
      <span class="eyebrow">البطاقة الفنية</span>
      <ul class="cred">
        <li><span>العنوان</span><b>موسوعة الضرائب المصرية</b></li>
        <li><span>المؤلف</span><b>محمود الباز قابيل</b></li>
        <li><span>الناشر</span><b>دار العلوم للنشر والتوزيع</b></li>
        <li><span>الطبعة</span><b>الأولى، <span class="num">2026</span></b></li>
        <li><span>عدد الصفحات</span><b><span class="num">464</span> صفحة</b></li>
        <li><span>رقم الإيداع</span><b><span class="num">2026/31757</span></b></li>
        <li><span>الترقيم الدولي</span><b><span class="num">978-977-380-916-4</span></b></li>
        <li><span>الإتاحة</span><b>نسخة مطبوعة فقط</b></li>
      </ul>
    </div>
  </div>
</section>

<section class="section bg-paper" id="order">
  <div class="container split wide-start">
    <div class="reveal">
      <span class="eyebrow">طلب نسخة</span>
      <h2 class="h-section">احجز نسختك من الكتاب</h2>
      <p class="muted" style="margin:14px 0 26px">النسخة مطبوعة فقط. املأ البيانات وسيُفتح واتساب برسالة الطلب جاهزة إلى رقم الحجز <span class="num">01034005030</span>، وستصلك تفاصيل السعر وطريقة الاستلام.</p>
      {faq([
        ('هل توجد نسخة إلكترونية أو PDF؟', 'لا. الكتاب متاح مطبوعًا فقط، ويُطلب مباشرة عبر واتساب على الرقم 01034005030.'),
        ('إلى أي تاريخ وصل تحديث المادة العلمية؟', 'حتى نوفمبر 2026، بما يشمل التشريعات والأحكام والتعليمات الصادرة حتى هذا التاريخ.'),
        ('هل يتناول الكتاب قوانين التسوية الأخيرة؟', 'نعم. الباب الرابع يتناول المادة الثالثة من القانون 30 لسنة 2023 والقانون 5 لسنة 2025، والباب العاشر يتناول قوانين التسوية والتجاوز.'),
        ('هل يفيد الكتاب غير المحاسبين؟', 'نعم. جزء كبير منه في الإجراءات والطعون والتحصيل والتقادم، وهي مسائل يشترك فيها المحامي مع المحاسب، والصيغ العملية موجهة للاثنين.'),
      ])}
    </div>
    <div class="form-card reveal">
      <h2>بيانات الطلب</h2>
      <p>تُرسل إلى رقم الحجز عبر واتساب.</p>
      <form id="bookOrderForm" data-wa="{BOOK_WA}">
        <div class="form-row">
          <div class="form-group"><label for="bo-name">الاسم</label><input id="bo-name" name="name" type="text" required autocomplete="name"></div>
          <div class="form-group"><label for="bo-phone">رقم الهاتف</label><input id="bo-phone" name="phone" type="tel" required dir="ltr" autocomplete="tel"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label for="bo-gov">المحافظة</label><input id="bo-gov" name="gov" type="text" required></div>
          <div class="form-group"><label for="bo-qty">عدد النسخ</label><input id="bo-qty" name="qty" type="number" min="1" value="1" required dir="ltr"></div>
        </div>
        <div class="form-group"><label>نوع الغلاف</label>
          <div class="choice-row">
            <label class="choice"><input type="radio" name="cover" value="غلاف عادي" checked> غلاف عادي</label>
            <label class="choice"><input type="radio" name="cover" value="مجلد"> مجلد</label>
          </div>
        </div>
        <div class="form-group"><label for="bo-note">ملاحظات <span class="muted">(اختياري)</span></label><textarea id="bo-note" name="note" style="min-height:90px"></textarea></div>
        <button type="submit" class="btn btn-primary full-btn">{ICON['wa']} إرسال الطلب عبر واتساب</button>
      </form>
    </div>
  </div>
</section>
</main>
''' + footer() + tail()
write('book.html', book)

# =====================================================================
# صفحات الأدوات: استبدال الهيدر والفوتر مع الإبقاء على التطبيق
# =====================================================================
TOOL_META = {
 'invoice-audit.html': ('فحص الفواتير الإلكترونية', 'تحليل ملف الفواتير بخوارزميات التعلم الآلي غير الموجَّه لاكتشاف الفواتير الشاذة. تتم المعالجة داخل متصفحك.'),
 'audit-sim.html': ('محاكي المراجعة', 'تطبيق تعليمي يمر بمراحل عملية المراجعة وفق معايير المراجعة المصرية.'),
 'gs1.html': ('أكواد GS1 العربية', 'توليد وفهم أكواد GS1 والباركود لاستخدامها في تكويد الأصناف بمنظومة الفاتورة الإلكترونية.'),
}
for fn, (t, d) in TOOL_META.items():
    s = open(fn, encoding='utf-8').read()
    if '<!--chrome:start-->' in s:
        a = s.index('<!--chrome:start-->'); b = s.index('<!--chrome:end-->') + len('<!--chrome:end-->')
        s = s[:a] + s[b:]
        a = s.index('<!--foot:start-->'); b = s.index('<!--foot:end-->') + len('<!--foot:end-->')
        s = s[:a] + s[b:]
        ins_top = s.index('<body>') + len('<body>')
    else:
        body_i = s.index('<body>') + len('<body>')
        hero_end = s.index('</section>', s.index('class="page-hero"')) + len('</section>')
        s = s[:body_i] + s[hero_end:]
        ins_top = body_i
        f0 = s.index('<footer class="site-footer">')
        # الفوتر وما بعده حتى أول سكربت main.js
        f1 = s.index('<script src="main.js')
        # احتفظ بنافذة الدخول إن وُجدت ضمن المنطقة المحذوفة؟ نعيد إدراجها من القالب
        s = s[:f0] + s[f1:]
    chrome = '\n<!--chrome:start-->\n' + header('tools.html') + page_hero(t, t, d, '<a href="tools.html">الأدوات</a>') + '<!--chrome:end-->\n'
    s = s[:ins_top] + chrome + s[ins_top:]
    m = s.index('<script src="main.js')
    foot = '<!--foot:start-->\n' + footer() + f'<button class="to-top" id="toTop" aria-label="العودة لأعلى الصفحة">{ICON["up"]}</button>\n' + LOGIN_MODAL + '<script src="config.js?v=20261205a"></script>\n<!--foot:end-->\n'
    s = s[:m] + foot + s[m:]
    # خط الهوية بدل Somar
    s = s.replace("'Somar Sans',", "'Readex Pro',")
    open(fn, 'w', encoding='utf-8').write(s)
    print('wrapped', fn)

# =====================================================================
# المقالات الثابتة: صفحات مستقلة في مجلد maqalat وملف بيانات للقوائم
# =====================================================================
import json, sys as _sys
_sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
import articles_a, articles_b, articles_c  # noqa
ARTS = sorted(articles_a.A, key=lambda a: a['date'], reverse=True)
SITE = 'https://mahmoudkabil.github.io/cpambk/'
MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']
def ar_date(d):
    y, m, dd = d.split('-'); return f'{int(dd)} {MONTHS[int(m)-1]} {y}'
import importlib, glob as _glob
LONG = {}
for _f in sorted(_glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'long_*.py'))):
    LONG.update(importlib.import_module(os.path.basename(_f)[:-3]).LONG)
def words(a):
    if a['slug'] in LONG:
        return len(re.sub(r'[#|>\-*]', ' ', LONG[a['slug']]).split())
    return sum(len((x[1] if isinstance(x[1], str) else ' '.join(x[1])).split()) for x in a['body'])
def minutes(a): return max(2, round(words(a) / 160 + 0.5))
def min_label(n): return 'دقيقتان' if n == 2 else (f'{n} دقائق' if n <= 10 else f'{n} دقيقة')
def inl(t):
    t = html.escape(t.strip())
    return re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
def long_html(src):
    blocks = [b.strip('\n') for b in re.split(r'\n\s*\n', src.strip())]
    out, toc, n = [], [], 0
    for b in blocks:
        lines = [l.rstrip() for l in b.split('\n') if l.strip()]
        f = lines[0]
        if f.startswith('## '):
            n += 1; t = f[3:].strip(); toc.append((n, t))
            out.append(f'<h2 id="s{n}">{inl(t)}</h2>')
            rest = '\n'.join(lines[1:])
            if rest: out.append(long_html(rest)[0])
        elif f.startswith('### '):
            out.append(f'<h3>{inl(f[4:])}</h3>')
            rest = '\n'.join(lines[1:])
            if rest: out.append(long_html(rest)[0])
        elif f.startswith('|'):
            rows = [[c.strip() for c in l.strip().strip('|').split('|')] for l in lines if not re.match(r'^\|[\s:\-|]+\|?$', l.strip())]
            th = ''.join(f'<th>{inl(c)}</th>' for c in rows[0])
            tb = ''.join('<tr>' + ''.join(f'<td>{inl(c)}</td>' for c in r) + '</tr>' for r in rows[1:])
            out.append(f'<div class="tbl"><table><thead><tr>{th}</tr></thead><tbody>{tb}</tbody></table></div>')
        elif f.startswith('- '):
            out.append('<ul>' + ''.join(f'<li>{inl(l[2:])}</li>' for l in lines) + '</ul>')
        elif re.match(r'^\d+\. ', f):
            out.append('<ol class="steps-ol">' + ''.join(f'<li>{inl(re.sub(r"^\d+\. ", "", l))}</li>' for l in lines) + '</ol>')
        elif f.startswith('> '):
            body = ' '.join(l[2:] if l.startswith('> ') else l for l in lines)
            if '::' in body.split(' ')[0] or body.startswith('مثال') or True:
                head, _, rest = body.partition(':')
                if len(head) < 30 and rest: out.append(f'<aside class="callout"><b>{inl(head)}</b><p>{inl(rest)}</p></aside>')
                else: out.append(f'<aside class="callout"><p>{inl(body)}</p></aside>')
        else:
            out.append(f'<p>{inl(" ".join(lines))}</p>')
    return '\n'.join(out), toc
def body_html(a):
    if a['slug'] in LONG:
        h, toc = long_html(LONG[a['slug']])
        t = ''.join(f'<li><a href="maqalat/{a["slug"]}.html#s{i}">{inl(x)}</a></li>' for i, x in toc)
        return f'<nav class="toc" aria-label="محتويات المقال"><b>في هذا المقال</b><ol>{t}</ol></nav>\n' + h
    out = []
    for t, c in a['body']:
        if t == 'p': out.append(f'<p>{html.escape(c)}</p>')
        elif t == 'h': out.append(f'<h2>{html.escape(c)}</h2>')
        elif t == 'ul': out.append('<ul>' + ''.join(f'<li>{html.escape(x)}</li>' for x in c) + '</ul>')
    return '\n'.join(out)

os.makedirs('maqalat', exist_ok=True)
data = []
for a in ARTS:
    url = f'maqalat/{a["slug"]}.html'
    img = f'img/articles/{a["slug"]}.jpg'
    data.append(dict(id=a['slug'], url=url, image=img, title=a['title'], category=a['cat'], date=a['date'], excerpt=a['excerpt'], minutes=minutes(a), status='published'))
open('articles-data.js', 'w', encoding='utf-8').write('/* مقالات الموقع الثابتة: تُولد من _build/articles_*.py */\nwindow.ARTICLES_DATA = ' + json.dumps(data, ensure_ascii=False, indent=0) + ';\n')

for i, a in enumerate(ARTS):
    same = [x for x in ARTS if x['cat'] == a['cat'] and x is not a][:3]
    if len(same) < 3: same += [x for x in ARTS if x is not a and x not in same][:3 - len(same)]
    rel = ''.join(f'''<a class="rel-card" href="maqalat/{x['slug']}.html"><img src="img/articles/{x['slug']}.jpg" alt="" width="1200" height="675" loading="lazy"><span class="tag">{html.escape(x['cat'])}</span><h3>{html.escape(x['title'])}</h3></a>''' for x in same)
    url = SITE + f'maqalat/{a["slug"]}.html'
    ld = json.dumps({"@context": "https://schema.org", "@type": "Article", "headline": a['title'], "description": a['excerpt'], "image": SITE + f'img/articles/{a["slug"]}.jpg', "datePublished": a['date'], "inLanguage": "ar", "author": {"@type": "Person", "name": "محمود الباز قابيل", "jobTitle": "محاسب ومراجع قانوني"}, "publisher": {"@type": "Organization", "name": "مكتب محمود الباز قابيل"}}, ensure_ascii=False)
    extra = f'''<meta property="og:type" content="article"/>
<meta property="og:title" content="{html.escape(a['title'])}"/>
<meta property="og:description" content="{html.escape(a['excerpt'])}"/>
<meta property="og:image" content="{SITE}img/articles/{a['slug']}.jpg"/>
<meta property="og:url" content="{url}"/>
<meta name="twitter:card" content="summary_large_image"/>
<link rel="canonical" href="{url}"/>
<script type="application/ld+json">{ld}</script>
'''
    page = head(f'{a["title"]} | مكتب محمود الباز قابيل', a['excerpt'], extra).replace('<meta charset="UTF-8"/>', '<meta charset="UTF-8"/>\n<base href="../"/>', 1) + header('articles.html') + f'''<main>
<article class="post">
  <header class="post-head">
    <div class="container post-narrow">
      <nav class="crumbs" aria-label="مسار الصفحة"><a href="index.html">الرئيسية</a><a href="articles.html">المقالات</a><span class="cur">{html.escape(a['cat'])}</span></nav>
      <span class="eyebrow">{html.escape(a['cat'])}</span>
      <h1>{html.escape(a['title'])}</h1>
      <p class="post-lead">{html.escape(a['excerpt'])}</p>
      <div class="post-meta"><span>محمود الباز قابيل</span><span class="dot"></span><time datetime="{a['date']}">{ar_date(a['date'])}</time><span class="dot"></span><span>قراءة {min_label(minutes(a))}</span></div>
    </div>
  </header>
  <figure class="container post-cover"><img src="img/articles/{a['slug']}.jpg" alt="" width="1200" height="675"></figure>
  <div class="container post-narrow post-body">
    {body_html(a)}
    <aside class="post-refs"><h2>المراجع</h2><ul>{''.join(f'<li>{html.escape(r)}</li>' for r in a['refs'])}</ul>
    <p class="post-note">هذا المقال للتوعية العامة، ولا يغني عن الرجوع إلى النصوص والتعليمات السارية أو عن استشارة مهنية في الحالة المحددة.</p></aside>
    <div class="post-share"><span>شارك المقال</span><a href="https://wa.me/?text={urllib.parse.quote(a['title'] + ' ' + url)}" target="_blank" rel="noopener">واتساب</a><a href="https://www.linkedin.com/sharing/share-offsite/?url={urllib.parse.quote(url)}" target="_blank" rel="noopener">لينكدإن</a><a href="https://www.facebook.com/sharer/sharer.php?u={urllib.parse.quote(url)}" target="_blank" rel="noopener">فيسبوك</a></div>
  </div>
</article>
<section class="section bg-paper">
  <div class="container">
    <div class="sec-head"><div><span class="eyebrow">اقرأ أيضًا</span><h2 class="h-section">مقالات مرتبطة</h2></div><a href="articles.html" class="link-arrow" style="justify-self:end">كل المقالات {ARROW}</a></div>
    <div class="rel-grid">{rel}</div>
  </div>
</section>
</main>
''' + contact_band('لديك سؤال في هذا الموضوع؟', 'أرسل لنا تفاصيل حالتك، ونحدد معك الإجراء المناسب والمستندات المطلوبة.') + footer() + tail(('config.js', 'articles-data.js', 'main.js', 'extras.js'))
    open(f'maqalat/{a["slug"]}.html', 'w', encoding='utf-8').write(page)
print('articles:', len(ARTS))

# صفحات القوائم تحتاج ملف البيانات قبل main.js
for fn in ('index.html', 'articles.html'):
    s = open(fn, encoding='utf-8').read()
    if 'articles-data.js' not in s:
        s = s.replace('<script src="main.js', f'<script src="articles-data.js?v=20261205a"></script>\n<script src="main.js', 1)
        open(fn, 'w', encoding='utf-8').write(s)

# خريطة الموقع
pages = ['', 'services.html', 'book.html', 'articles.html', 'tools.html', 'about.html', 'contact.html'] + [f'maqalat/{a["slug"]}.html' for a in ARTS]
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{p}</loc></url>\n' for p in pages) + '</urlset>\n'
open('sitemap.xml', 'w', encoding='utf-8').write(sm)
open('robots.txt', 'w', encoding='utf-8').write(f'User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: {SITE}sitemap.xml\n')
