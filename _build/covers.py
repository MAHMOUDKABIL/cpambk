# -*- coding: utf-8 -*-
"""يولد صور أغلفة المقالات بهوية المكتب (كحلي، ذهبي، كريمي) عبر متصفح Playwright."""
import sys, os, html
sys.path.insert(0, os.path.dirname(__file__))
import articles_a, articles_b, articles_c  # noqa
from playwright.sync_api import sync_playwright
A = articles_a.A
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'img', 'articles')
os.makedirs(OUT, exist_ok=True)
LOGO_DARK = open(os.path.join(ROOT, 'logo.svg'), encoding='utf-8').read()
LOGO_LIGHT = open(os.path.join(ROOT, 'logo-light.svg'), encoding='utf-8').read()

G = '#C9A45C'
ICONS = {
 'ضريبة الدخل': '<rect x="14" y="6" width="36" height="52" rx="2"/><path d="M22 18h20M22 26h20M22 34h12"/><circle cx="27" cy="44" r="3"/><circle cx="39" cy="52" r="3"/><path d="M40 42L26 54"/>',
 'القيمة المضافة': '<path d="M14 8h36v50l-6-4-6 4-6-4-6 4-6-4-6 4z"/><path d="M32 20v16M24 28h16"/><path d="M22 44h20"/>',
 'الإجراءات والمنازعات': '<path d="M32 8v48M20 56h24M14 18h36"/><path d="M14 18l-8 18h16zM50 18l-8 18h16z"/><circle cx="32" cy="10" r="2"/>',
 'النظام المبسط': '<path d="M10 54h44"/><rect x="14" y="40" width="7" height="14"/><rect x="25" y="32" width="7" height="22"/><rect x="36" y="24" width="7" height="30"/><path d="M12 30L30 16l8 6 16-12"/><path d="M48 10h6v6"/>',
 'الفاتورة الإلكترونية': '<rect x="12" y="6" width="40" height="52" rx="2"/><path d="M20 16h24M20 23h16"/><rect x="20" y="32" width="12" height="12"/><path d="M36 32v12M40 32v12M44 32v12M20 50h24"/>',
 'تأسيس الشركات': '<path d="M10 56h44M14 56V20l18-12 18 12v36"/><path d="M22 28h6v6h-6zM36 28h6v6h-6zM22 40h6v6h-6zM36 40h6v6h-6z"/><path d="M29 56V48h6v8"/>',
 'المراجعة والمحاسبة': '<rect x="10" y="10" width="30" height="40" rx="2"/><path d="M17 20h16M17 27h16M17 34h10"/><circle cx="40" cy="40" r="10"/><path d="M47 47l9 9"/><path d="M35 40l4 4 6-7"/>',
 'دراسات الجدوى': '<path d="M10 8v46h46"/><path d="M16 44l10-12 9 7 15-19"/><path d="M44 20h6v6"/><circle cx="26" cy="32" r="2"/><circle cx="35" cy="39" r="2"/>',
 'الاستيراد': '<path d="M8 40h48l-6 12H14z"/><rect x="16" y="26" width="10" height="14"/><rect x="27" y="26" width="10" height="14"/><rect x="38" y="20" width="10" height="20"/><path d="M8 58c6-3 10 3 16 0s10 3 16 0 10 3 16 0"/>',
 'ضرائب ورسوم أخرى': '<circle cx="32" cy="22" r="12"/><path d="M26 34l-4 14h20l-4-14"/><rect x="14" y="48" width="36" height="8" rx="1"/><path d="M27 22h10M32 17v10"/>',
}
THEME = {  # خلفية داكنة أو فاتحة لكل تصنيف
 'ضريبة الدخل': 'dark', 'القيمة المضافة': 'light', 'الإجراءات والمنازعات': 'dark', 'النظام المبسط': 'light',
 'الفاتورة الإلكترونية': 'dark', 'تأسيس الشركات': 'light', 'المراجعة والمحاسبة': 'dark', 'دراسات الجدوى': 'light',
 'الاستيراد': 'dark', 'ضرائب ورسوم أخرى': 'light',
}

def page(a):
    dark = THEME[a['cat']] == 'dark'
    bg, fg, sub = ('#0E1B2C', '#F5F0E5', '#B9B5AB') if dark else ('#F5F0E5', '#0E1B2C', '#5E6672')
    pat = 'rgba(201,164,92,.10)' if dark else 'rgba(14,27,44,.06)'
    logo = LOGO_LIGHT if dark else LOGO_DARK
    t = html.escape(a['title'])
    return f'''<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1200px;height:675px;background:{bg};font-family:'Alexandria','Readex Pro',sans-serif;overflow:hidden;position:relative}}
.pat{{position:absolute;inset:0}}
.frame{{position:absolute;inset:28px;border:1.5px solid {G};opacity:.55}}
.ico{{position:absolute;left:96px;top:50%;transform:translateY(-50%);width:300px;height:300px;border-radius:50%;border:1.5px solid {G};display:flex;align-items:center;justify-content:center}}
.ico::before{{content:'';position:absolute;inset:16px;border-radius:50%;border:1px dashed {G};opacity:.45}}
.ico svg{{width:150px;height:150px;fill:none;stroke:{G};stroke-width:2;stroke-linecap:round;stroke-linejoin:round}}
.txt{{position:absolute;right:96px;top:50%;transform:translateY(-50%);width:600px}}
.cat{{display:flex;align-items:center;gap:14px;color:{G};font-size:24px;font-weight:600;margin-bottom:22px}}
.cat::before{{content:'';width:40px;height:2px;background:{G}}}
h1{{color:{fg};font-size:50px;line-height:1.45;font-weight:600}}
.brand{{position:absolute;right:96px;bottom:62px;display:flex;align-items:center;gap:14px;color:{sub};font-family:'Readex Pro';font-size:20px}}
.brand svg{{height:54px;width:auto}}
.dia{{position:absolute;width:10px;height:10px;background:{G};transform:rotate(45deg)}}
</style></head><body>
<svg class="pat" width="1200" height="675"><defs><pattern id="p" width="56" height="56" patternUnits="userSpaceOnUse"><path d="M28 4l6 18 18 6-18 6-6 18-6-18-18-6 18-6z" fill="none" stroke="{pat}" stroke-width="1.2"/></pattern>
<linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="white"/><stop offset=".55" stop-color="white" stop-opacity="0"/></linearGradient><mask id="m"><rect width="1200" height="675" fill="url(#fade)"/></mask></defs>
<rect width="1200" height="675" fill="url(#p)" mask="url(#m)"/></svg>
<div class="frame"></div>
<span class="dia" style="left:23px;top:333px"></span><span class="dia" style="right:23px;top:333px"></span>
<div class="ico"><svg viewBox="0 0 64 64">{ICONS[a['cat']]}</svg></div>
<div class="txt"><div class="cat">{html.escape(a['cat'])}</div><h1>{t}</h1></div>
<div class="brand">{logo.replace('<svg ','<svg aria-hidden="true" ',1)}<span>مكتب محمود الباز قابيل</span></div>
</body></html>'''

if __name__ == '__main__':
    only = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1200, 'height': 675})
        pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
        for a in A:
            if only and a['slug'] not in only: continue
            pg.set_content(page(a)); pg.wait_for_timeout(60)
            path = os.path.join(OUT, a['slug'] + '.jpg')
            pg.screenshot(path=path, type='jpeg', quality=82)
        b.close()
    print('covers:', len(os.listdir(OUT)))
