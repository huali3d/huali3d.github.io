'use strict';
const $ = (s, node = document) => node.querySelector(s);
const $$ = (s, node = document) => Array.from(node.querySelectorAll(s));
const root = document.documentElement;
const theme = $('#theme');
function themeLabel() {
  const dark = root.dataset.theme === 'dark';
  theme.setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式');
  $('meta[name="theme-color"]').content = dark ? '#101116' : '#f5f9ff';
}
themeLabel();
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('dw-theme', root.dataset.theme); } catch {}
  themeLabel();
});
const menu = $('.hamburger');
function toggleMenu(open) {
  $('#nav').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});
const navLinks = $$('#nav a');
function markLocation() {
  const end = window.scrollY + window.innerHeight >= root.scrollHeight - 4;
  const active = end || $('#about').getBoundingClientRect().top <= 110 ? '#about'
    : $('#showcase').getBoundingClientRect().top <= 110 ? '#showcase' : $('#works').getBoundingClientRect().top <= 110 ? '#works' : '#home';
  navLinks.forEach(link => {
    if (link.hash === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', markLocation, {passive:true});
window.addEventListener('resize', markLocation);
markLocation();

if (window.dailyTop?.items?.length === 9) {
  const topList = window.dailyTop;
  const nodes = topList.items.map(([title,category,url,count,profiles,cover],index)=>{
    const card = $('.work').cloneNode(true);
    card.dataset.group=category;
    card.dataset.id=String(index+1);
    card.href=url;
    $('img',card).src=cover;
    $('img',card).alt=title;
    $('.badge',card).textContent='#0'+(index+1);
    $('h3',card).textContent=title;
    $('.caption p',card).textContent=category+' · '+count+' 次下载';
    $('p[hidden]',card).textContent='MakerWorld 个人下载榜第 '+(index+1)+' 名，共有 '+profiles+' 个打印配置。前往作品页查看模型细节和打印参数。';
    return card;
  });
  $('.grid').replaceChildren(...nodes);
  $('.rank').textContent='MakerWorld 下载榜 · '+topList.date+' 更新';
}
const cards = $$('.work');
const filters = $$('.filter button');
const visibleCards = () => cards.filter(el => !el.hidden);
filters.forEach(button => button.addEventListener('click', () => {
  filters.forEach(b => b.setAttribute('aria-pressed', b === button));
  cards.forEach(card => card.hidden = button !== filters[0] && card.dataset.group !== button.textContent);
  $('#result').textContent = '当前显示 ' + visibleCards().length + ' 件作品';
  markLocation();
}));

// Six strips of six angles share a cache across the hero and the detail view.
const strips = new Map();
const wrap = n => (n % 36 + 36) % 36;
function loadStrip(i) {
  if (!strips.has(i)) {
    const image = new Image();
    const done = new Promise((resolve,reject) => {
      image.onload = () => resolve(image);
      image.onerror = () => {strips.delete(i); reject(new Error('无法加载旋转视图'));};
    });
    strips.set(i, done);
    image.src = 'turn-' + i + '.webp';
  }
  return strips.get(i);
}
function viewer(stage) {
  const view = $('.viewer',stage);
  const poster = $('.poster',stage);
  const canvas = $('canvas',stage);
  const ctx = canvas.getContext('2d');
  const play = $('.spin',stage);
  const label = $('span',play);
  let frame = 0, timer = null, pointer = null, startX, startFrame, dragged = false;
  function warmUp() { [0,5].forEach(i => loadStrip(i).catch(()=>{})); }
  async function draw(n) {
    const wanted = frame = wrap(n);
    try {
      if (wanted === 0) {
        poster.hidden = false;
        canvas.hidden = true;
      } else {
        const strip = await loadStrip(Math.floor(wanted / 6));
        if (wanted !== frame) return;
        ctx.clearRect(0,0,768,768);
        ctx.drawImage(strip,(wanted % 6)*768,0,768,768,0,0,768,768);
        canvas.hidden = false;
        poster.hidden = true;
      }
      view.setAttribute('aria-valuenow', frame*10);
      view.setAttribute('aria-valuetext', frame*10 + ' 度');
    } catch {
      stop();
      draw(0);
      label.textContent = '点击重试';
    }
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    play.setAttribute('aria-pressed', 'false');
    play.setAttribute('aria-label','自动旋转拉斐尔模型');
    label.textContent = '拖动旋转';
  }
  play.addEventListener('click', () => {
    if (timer) { stop(); return; }
    play.setAttribute('aria-pressed','true');
    play.setAttribute('aria-label','暂停旋转');
    label.textContent = '暂停旋转';
    function tick() {
      draw(frame + 1);
      if (frame % 6 === 1) loadStrip((Math.floor(frame/6)+1)%6).catch(()=>{});
    }
    timer = setInterval(tick, 115);
    tick();
  });
  view.addEventListener('pointerenter',warmUp);
  play.addEventListener('pointerenter',warmUp);
  view.addEventListener('pointerdown',e => {
    if (e.button !== 0 || !e.isPrimary) return;
    stop();
    warmUp();
    pointer = e.pointerId;
    startX = e.clientX;
    startFrame = frame;
    dragged = false;
    view.setPointerCapture(pointer);
  });
  view.addEventListener('pointermove',e => {
    if (e.pointerId !== pointer) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx)<5) return;
    dragged = true;
    const next = wrap(startFrame + Math.round(36*dx/view.clientWidth));
    if (next !== frame) draw(next);
  });
  view.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (!dragged) draw(frame + 1);
  });
  view.addEventListener('lostpointercapture', () => { pointer = null; });
  view.addEventListener('keydown',e => {
    const keys = {ArrowRight:frame+1,ArrowLeft:frame-1,ArrowUp:frame+1,ArrowDown:frame-1,Home:0,End:35};
    if (!(e.key in keys)) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    draw(keys[e.key]);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); }).observe(view);
  return stop;
}
const dialog = $('dialog');
const photo = $('.media',dialog);
const still = $('img',photo);
const rotating = $('.stage').cloneNode(true);
photo.append(rotating);
const stopHero = viewer($('.showcase .stage'));
const stopDetail = viewer(rotating);
const pager = $$('.pager button');
let selected;
function detail(card) {
  stopDetail();
  selected = card;
  const group = visibleCards();
  photo.className = $('.media',card).className + ' ' + card.classList[1];
  const interactive = card.dataset.id === 'raphael';
  rotating.hidden = !interactive;
  still.hidden = interactive;
  still.src = $('img',card).src;
  still.alt = $('img',card).alt;
  $('#work-title').textContent = $('h3',card).textContent;
  $('.series').textContent = $('.caption p',card).textContent;
  $('.description').textContent = $('p[hidden]',card).textContent;
  $('.visit').href = card.href;
  $('.pager span').textContent = (group.indexOf(card) + 1) + ' / ' + group.length;
  dialog.scrollTop = 0;
}
function step(delta) {
  const group = visibleCards();
  detail(group[(group.indexOf(selected) + delta + group.length) % group.length]);
}
cards.forEach(card => card.addEventListener('click',e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal) return;
  e.preventDefault();
  stopHero();
  detail(card);
  dialog.showModal();
}));
$('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close',stopDetail);
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
pager.forEach((button,i) => button.addEventListener('click', () => step(i ? 1 : -1)));
dialog.addEventListener('keydown',e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  }
});
