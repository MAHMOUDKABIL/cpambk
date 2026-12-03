/* مكتب محمود الباز قابيل · السلوك العام للموقع */
(function(){
'use strict';

const CFG = window.SITE_CONFIG || {};
const API = (CFG.API || '').trim();
const ART_KEY = 'corp_articles';

const DEFAULT_ARTICLES = [];
const STATIC_ARTICLES = window.ARTICLES_DATA || [];

function esc(s){ const d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
function fmtDate(iso){
  try{ return new Date(iso).toLocaleDateString('ar-EG-u-nu-latn',{year:'numeric',month:'long',day:'numeric'}); }
  catch(e){ return iso; }
}
function published(list){
  return list.filter(a => a.status === 'published').sort((a,b) => new Date(b.date) - new Date(a.date));
}
function localArticles(){
  let stored = [];
  try{ stored = JSON.parse(localStorage.getItem(ART_KEY) || '[]'); }catch(e){ stored = []; }
  return stored.length ? stored : DEFAULT_ARTICLES;
}
/* المقالات: الثابتة في articles-data.js، مضافًا إليها ما يُنشر من لوحة الإدارة */
async function getArticles(){
  let extra = [];
  if(API){
    try{
      const r = await fetch(API + '?action=articles', {cache:'no-store'});
      const j = await r.json();
      if(j && j.ok && Array.isArray(j.articles)) extra = j.articles;
    }catch(e){}
  } else extra = localArticles();
  const ids = new Set(STATIC_ARTICLES.map(a => a.id));
  return published(STATIC_ARTICLES.concat(extra.filter(a => !ids.has(a.id))));
}

function articleCard(a){
  const href = a.url ? esc(a.url) : `articles.html#${esc(a.id)}`;
  const thumb = a.image ? `<a href="${href}" class="article-thumb" tabindex="-1" aria-hidden="true"><img src="${esc(a.image)}" alt="" loading="lazy" width="1200" height="675"></a>` : '';
  const more = a.url ? `<a class="article-more" href="${href}">قراءة المقال</a>` : `<button class="article-more" data-open="${esc(a.id)}">قراءة المقال</button>`;
  return `<article class="article-card reveal">
    ${thumb}
    <div class="article-meta"><span class="tag">${esc(a.category)}</span><span class="dot"></span><time datetime="${esc(a.date)}">${fmtDate(a.date)}</time>${a.minutes ? `<span class="dot"></span><span>${a.minutes == 2 ? 'دقيقتان' : a.minutes + ' دقائق'}</span>` : ''}</div>
    <h3><a href="${href}">${esc(a.title)}</a></h3>
    <p class="article-ex">${esc(a.excerpt)}</p>
    ${more}
  </article>`;
}

let ARTICLES = [];
function openArticle(id){
  const a = ARTICLES.find(x => String(x.id) === String(id));
  if(!a) return;
  let modal = document.getElementById('articleModal');
  if(!modal){
    modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'articleModal';
    modal.innerHTML = `<div class="modal-box article-modal-box" role="dialog" aria-modal="true"><button class="modal-close" id="amClose" aria-label="إغلاق">&times;</button><div id="amBody"></div></div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if(e.target === modal || e.target.closest('#amClose')) closeModal(modal); });
  }
  modal.querySelector('#amBody').innerHTML = `
    <span class="am-tag">${esc(a.category)}</span>
    <div class="am-date">${fmtDate(a.date)}</div>
    <h2>${esc(a.title)}</h2>
    ${a.image ? `<img src="${esc(a.image)}" alt="" style="margin-bottom:22px">` : ''}
    <div class="am-content">${String(a.content || '').split('\n').map(p => p.trim() ? `<p>${esc(p)}</p>` : '').join('')}</div>`;
  openModal(modal);
}
function bindOpenButtons(scope){
  (scope || document).querySelectorAll('[data-open]').forEach(btn => {
    btn.addEventListener('click', () => openArticle(btn.dataset.open));
  });
}

const homeGrid = document.getElementById('homeArticles');
const fullGrid = document.getElementById('articlesGrid');
if(homeGrid || fullGrid){
  getArticles().then(list => {
    ARTICLES = list;
    if(homeGrid){
      homeGrid.innerHTML = list.slice(0,3).map(articleCard).join('');
      observeReveals(homeGrid); bindOpenButtons(homeGrid);
    }
    if(fullGrid){
      let activeCat = 'الكل', term = '', limit = 12;
      const moreBtn = document.getElementById('moreArticles');
      if(moreBtn) moreBtn.addEventListener('click', () => { limit += 12; render(); });
      const render = () => {
        let l = list;
        if(activeCat !== 'الكل') l = l.filter(a => a.category === activeCat);
        if(term) l = l.filter(a => (a.title + ' ' + a.excerpt).includes(term));
        const shown = l.slice(0, limit);
        fullGrid.innerHTML = l.length ? shown.map(articleCard).join('') : `<div class="no-results"><b>لا توجد مقالات مطابقة</b><span>جرّب كلمة بحث أخرى أو تصنيفًا مختلفًا.</span></div>`;
        if(moreBtn){ moreBtn.hidden = l.length <= limit; moreBtn.textContent = `عرض مقالات أخرى (${l.length - shown.length})`; }
        observeReveals(fullGrid); bindOpenButtons(fullGrid);
      };
      const cats = document.getElementById('catFilters');
      if(cats){
        cats.innerHTML = ['الكل', ...new Set(list.map(a => a.category))].map(c => `<button class="cat-btn${c==='الكل'?' active':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
        cats.addEventListener('click', e => {
          const b = e.target.closest('.cat-btn'); if(!b) return;
          activeCat = b.dataset.cat; limit = 12;
          cats.querySelectorAll('.cat-btn').forEach(x => x.classList.toggle('active', x === b));
          render();
        });
      }
      const search = document.getElementById('articleSearch');
      if(search) search.addEventListener('input', () => { term = search.value.trim(); limit = 12; render(); });
      render();
      const hashId = location.hash.replace('#','');
      if(hashId){ const st = list.find(x => String(x.id) === hashId && x.url); if(st) location.href = st.url; else setTimeout(() => openArticle(hashId), 300); }
    }
  });
}

/* ---------- النوافذ ---------- */
function openModal(m){ m.classList.add('show'); m.setAttribute('aria-hidden','false'); document.body.style.overflow = 'hidden'; }
function closeModal(m){ m.classList.remove('show'); m.setAttribute('aria-hidden','true'); document.body.style.overflow = ''; }
document.addEventListener('keydown', e => {
  if(e.key === 'Escape') document.querySelectorAll('.modal-overlay.show').forEach(closeModal);
});

/* ---------- التسجيل الجديد ---------- */
const reg = document.getElementById('registerModal');
if(reg){
  const box = reg.querySelector('.modal-box');
  document.querySelectorAll('[data-open-register]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); box.classList.remove('done'); openModal(reg);
    setTimeout(() => { const f = reg.querySelector('input'); if(f) f.focus(); }, 80);
  }));
  reg.addEventListener('click', e => { if(e.target === reg || e.target.closest('[data-close-register]')) closeModal(reg); });
  const form = document.getElementById('registerForm');
  const err = document.getElementById('rgError');
  if(location.hash === '#register'){ setTimeout(() => { box.classList.remove('done'); openModal(reg); }, 300); }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    err.textContent = '';
    const data = Object.fromEntries(new FormData(form).entries());
    const btn = form.querySelector('button[type=submit]');
    if(!API){
      err.textContent = 'التسجيل غير متاح حاليًا. يمكنك التواصل معنا على واتساب ' + '01067777481' + '.';
      return;
    }
    btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
    try{
      const r = await fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({action:'register', ...data, page: location.pathname.split('/').pop() || 'index.html'})});
      const j = await r.json();
      if(!j.ok) throw new Error(j.error || 'failed');
      form.reset(); box.classList.add('done');
    }catch(ex){
      err.textContent = 'تعذر إرسال البيانات الآن. حاول مرة أخرى أو راسلنا على واتساب.';
    }finally{
      btn.disabled = false; btn.textContent = 'تسجيل';
    }
  });
}

/* ---------- الهيدر والقائمة ---------- */
const header = document.getElementById('siteHeader');
const toTop = document.getElementById('toTop');
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if(header) header.classList.toggle('scrolled', y > 30);
  if(toTop) toTop.classList.toggle('show', y > 700);
}, {passive:true});
if(toTop) toTop.addEventListener('click', () => window.scrollTo({top:0, behavior:'smooth'}));

const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
if(navToggle && navLinks){
  const setOpen = v => { navToggle.classList.toggle('open', v); navLinks.classList.toggle('open', v); navToggle.setAttribute('aria-expanded', v); };
  navToggle.addEventListener('click', () => setOpen(!navLinks.classList.contains('open')));
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
}

/* ---------- ظهور العناصر ---------- */
function observeReveals(scope){
  const els = (scope || document).querySelectorAll('.reveal:not(.in),.reveal-l:not(.in),.reveal-r:not(.in)');
  if(!('IntersectionObserver' in window)){ els.forEach(el => el.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if(en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); } });
  }, {threshold:.08, rootMargin:'0px 0px -40px 0px'});
  els.forEach(el => io.observe(el));
}
window.__observeReveals = observeReveals;
observeReveals();


/* ---------- طبقة التجربة ---------- */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* الشعار يُخط: يُرسم محيطه بالذهبي ثم يمتلئ */
const logo = document.querySelector('.logo-draw');
if(logo && document.documentElement.classList.contains('js-draw')){
  const paths = [...logo.querySelectorAll('path')];
  paths.forEach((p, i) => {
    let len = 0; try{ len = p.getTotalLength(); }catch(e){ len = 4000; }
    p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
    p.style.transition = `stroke-dashoffset ${i ? 1.6 : 2.4}s cubic-bezier(.65,0,.35,1) ${i ? 1.0 : .2}s, fill-opacity 1.2s ease 2.5s, stroke-opacity 1.2s ease 2.7s`;
  });
  const start = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    paths.forEach(p => p.style.strokeDashoffset = 0);
    logo.classList.add('drawn');
  }));
  if('IntersectionObserver' in window){
    const lo = new IntersectionObserver(es => { if(es.some(e => e.isIntersecting)){ lo.disconnect(); start(); } }, {threshold:.35});
    lo.observe(logo);
  } else start();
}
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-ready')));

/* الصور بإطار يظهر مرة واحدة */
const frames = document.querySelectorAll('.frame-in');
if(frames.length && 'IntersectionObserver' in window && !reduceMotion){
  const fio = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); fio.unobserve(e.target); } }), {threshold:.2});
  frames.forEach(f => fio.observe(f));
} else frames.forEach(f => f.classList.add('in'));

/* غلاف الكتاب يميل مع الماوس */
if(finePointer && !reduceMotion){
  document.querySelectorAll('.tilt').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add('tilting');
      el.style.transform = `perspective(900px) rotateY(${(px - .5) * 14}deg) rotateX(${(.5 - py) * 10}deg) translateY(-4px)`;
      el.style.setProperty('--gx', (px * 100) + '%'); el.style.setProperty('--gy', (py * 100) + '%');
    });
    el.addEventListener('pointerleave', () => { el.classList.remove('tilting'); el.style.transform = ''; });
  });
}

/* ---------- الأسئلة ---------- */
function bindFaq(scope){
  (scope || document).querySelectorAll('.faq-item').forEach(item => {
    const btn = item.querySelector('.faq-q'), ans = item.querySelector('.faq-a');
    if(!btn || !ans || btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      const wrap = item.parentElement, isOpen = item.classList.contains('open');
      wrap.querySelectorAll('.faq-item').forEach(el => {
        el.classList.remove('open'); const a = el.querySelector('.faq-a'); if(a) a.style.maxHeight = '0';
        const q = el.querySelector('.faq-q'); if(q) q.setAttribute('aria-expanded','false');
      });
      if(!isOpen){ item.classList.add('open'); ans.style.maxHeight = ans.scrollHeight + 'px'; btn.setAttribute('aria-expanded','true'); }
    });
  });
}
window.__bindFaq = bindFaq;
bindFaq();

/* ---------- نماذج واتساب ---------- */
function waOpen(num, text){ window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); }

const contactForm = document.getElementById('contactForm');
if(contactForm){
  contactForm.addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(contactForm).entries());
    waOpen('201067777481', `السلام عليكم،\nالاسم: ${f.name}\nالهاتف: ${f.phone}\nالخدمة: ${f.service}\n\n${f.msg}`);
    contactForm.reset();
  });
}

const orderForm = document.getElementById('bookOrderForm');
if(orderForm){
  orderForm.addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(orderForm).entries());
    let t = `السلام عليكم، أريد حجز نسخة من كتاب «موسوعة الضرائب المصرية».\nالاسم: ${f.name}\nالهاتف: ${f.phone}\nالمحافظة: ${f.gov}\nنوع الغلاف: ${f.cover}\nعدد النسخ: ${f.qty}`;
    if(f.note && f.note.trim()) t += `\nملاحظات: ${f.note.trim()}`;
    waOpen(orderForm.dataset.wa || '201034005030', t);
  });
}

})();
