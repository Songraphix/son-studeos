// The page works without this file. It adds the gliding nav pill, the glass bar that docks, the product tilt, soft entrances, questions that open on hover and the phone buy bar.
const calm = matchMedia('(prefers-reduced-motion: reduce)'), mouse = matchMedia('(hover: hover) and (pointer: fine)');

// One pill glides between the nav links and rests on the current page.
const nav = document.querySelector('.top nav');
if (nav) {
  const pill = document.createElement('span'), home = nav.querySelector('[aria-current]');
  pill.className = 'pill jump';
  nav.prepend(pill);
  nav.classList.add('has-pill');
  const go = a => {
    const seen = pill.classList.contains('on');
    if (!a?.offsetWidth) a = null; // Home only shows on phones
    pill.classList.toggle('on', !!a);
    if (!a) return;
    pill.classList.toggle('jump', !seen); // appears in place, then glides
    pill.style.width = `${a.offsetWidth}px`;
    pill.style.translate = `${a.offsetLeft}px 0`;
  };
  go(home);
  if (mouse.matches) {
    nav.addEventListener('pointerover', e => { const a = e.target.closest('a'); if (a) go(a); });
    nav.addEventListener('pointerleave', () => go(home));
  }
  nav.addEventListener('click', e => { const a = e.target.closest('a'); if (a) go(a); }); // answers the tap at once
  const bar = nav.parentElement;
  const settle = () => {
    pill.classList.remove('on');
    go(home);
    bar.style.setProperty('--dock', `${nav.offsetWidth + 48 + 14 + 8 + 10 - 7}px`); // the dock is exactly as wide as what it holds
  };
  settle();
  new ResizeObserver(() => { if (pill.classList.contains('on')) { const a = home; if (a?.offsetWidth && !nav.matches(':hover')) go(a); } }).observe(nav);
  addEventListener('pageshow', e => { if (e.persisted) settle(); });
  addEventListener('resize', settle);
  document.fonts?.ready.then(settle);
}

// Desktop: past the first few lines the glass bar becomes the dock. Phone: the dock tucks its names away on the way down.
const head = document.querySelector('.top');
if (head) {
  let was = scrollY, run = 0;
  const look = () => {
    const y = Math.max(0, scrollY), step = y - was;
    was = y;
    head.classList.toggle('is-over', y > (head.classList.contains('is-over') ? 30 : 70));
    run = Math.sign(step) === Math.sign(run) ? run + step : step;
    if (y < 60 || run < -24) head.classList.remove('is-down');
    else if (run > 40) head.classList.add('is-down');
  };
  addEventListener('scroll', look, { passive: true });
  look();
}

// Products lean toward the pointer on a spring, and settle back when it leaves.
if (mouse.matches) for (const card of document.querySelectorAll('.win, .tile, .p-art')) {
  const el = card.querySelector('.lean');
  if (!el) continue;
  const s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  let frame = 0, last = 0;
  const step = now => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    for (const k of ['x', 'y']) { // critically damped: no wobble
      s['v' + k] += ((s['t' + k] - s[k]) * 90 - s['v' + k] * 19) * dt;
      s[k] += s['v' + k] * dt;
    }
    const still = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.vx) + Math.abs(s.vy) < .02;
    if (still) { s.x = s.tx; s.y = s.ty; s.vx = s.vy = 0; }
    el.style.transform = s.x || s.y ? `perspective(1100px) rotateX(${s.y.toFixed(3)}deg) rotateY(${s.x.toFixed(3)}deg)` : '';
    frame = still ? 0 : requestAnimationFrame(step);
  };
  const aim = (x, y) => { s.tx = x; s.ty = y; if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  card.addEventListener('pointermove', e => {
    if (calm.matches) return;
    const b = card.getBoundingClientRect();
    aim(((e.clientX - b.left) / b.width - .5) * 14, (.5 - (e.clientY - b.top) / b.height) * 10);
  }, { passive: true });
  card.addEventListener('pointerleave', () => aim(0, 0));
}

// Chapter lists become a deck: one card at a time while the section holds still. Plain scrolling moves it, and so do the dots and the button.
const starSvg = '<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><use href="#star"/></svg>';
for (const deck of document.querySelectorAll('[data-deck]')) {
  const rows = [...deck.querySelectorAll('li')], groups = [...deck.querySelectorAll('.part')], n = rows.length;
  if (n < 4 || !rows.every(r => r.querySelector('.hook'))) continue;
  const names = rows.map(r => r.querySelector('h3, h4').textContent), offer = document.getElementById('get');
  const tones = deck.closest('.pop') ? ['t-pop', 't-royal', 't-sky', 't-pop', 't-midnight'] : deck.closest('.world') ? ['t-royal', 't-midnight', 't-sky'] : ['t-royal', 't-ember', 't-sky', 't-midnight'];
  deck.style.setProperty('--n', n);
  deck.classList.toggle('many', n > 9);
  rows.forEach((r, i) => {
    r.style.setProperty('--i', i);
    r.querySelector('.hook').insertAdjacentHTML('beforebegin', `<div class="deck-no" aria-hidden="true">${starSvg}<b>${i + 1}</b></div>`);
  });
  const ctl = document.createElement('div');
  ctl.className = 'deck-ctl';
  ctl.innerHTML = `<p class="deck-count"></p><nav aria-label="Chapters">${rows.map((r, i) => `<button type="button"${groups.length && i && r.closest('.part') !== rows[i - 1].closest('.part') ? ' class="gap"' : ''}>${starSvg}</button>`).join('')}</nav><p class="deck-up" aria-hidden="true"></p><button class="btn deck-next" type="button"><span></span><svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="deck-all" type="button"></button>`;
  deck.firstElementChild.append(ctl);
  const dots = [...ctl.querySelectorAll('nav button')], next = ctl.querySelector('.deck-next'), all = ctl.querySelector('.deck-all'), count = ctl.querySelector('.deck-count'), up = ctl.querySelector('.deck-up');
  dots.forEach((d, i) => d.setAttribute('aria-label', `${i + 1}. ${names[i]}`));
  let at = -1, list = false;
  const stepSize = () => (deck.offsetHeight - deck.firstElementChild.offsetHeight) / n;
  const go = i => i >= n ? offer?.scrollIntoView() : scrollTo({ top: deck.getBoundingClientRect().top + scrollY + (i + .5) * stepSize() });
  const show = i => {
    if (i === at) return;
    rows.forEach((r, k) => r.classList.toggle('left', k === at && k < i));
    at = i;
    rows.forEach((r, k) => { for (const [c, on] of [['past', k < i], ['now', k === i], ['next', k === i + 1], ['later', k === i + 2]]) r.classList.toggle(c, on); });
    groups.forEach(g => g.classList.toggle('now', g.contains(rows[i])));
    dots.forEach((d, k) => { d.classList.toggle('past', k < i); k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'); });
    count.textContent = `${i + 1} of ${n}${i ? '' : '. Scroll or press Next.'}`;
    const after = names[i + 1]?.split(':')[0];
    next.firstElementChild.textContent = after ? 'Next' : 'See what you get';
    after ? next.setAttribute('aria-label', `Next: ${after}`) : next.removeAttribute('aria-label');
    next.classList.toggle('go', !after);
    up.innerHTML = after ? 'Up next<b></b>' : '';
    if (after) up.lastElementChild.textContent = after;
    next.hidden = i === n - 1 && !offer;
  };
  const look = () => {
    if (!deck.classList.contains('on')) return;
    const b = deck.getBoundingClientRect();
    deck.classList.toggle('live', b.top < innerHeight * .4 && b.bottom > innerHeight * .75);
    show(Math.max(0, Math.min(n - 1, Math.floor(-b.top / stepSize()))));
  };
  const fit = () => {
    let on = !list && innerHeight >= 560;
    deck.classList.toggle('on', on);
    if (on && rows.some(r => r.scrollHeight > r.clientHeight + 1)) deck.classList.toggle('on', on = false); // text too tall for a card, such as a very small screen or enlarged text
    if (!on) deck.classList.remove('live');
    rows.forEach((r, i) => r.classList.toggle(tones[i % tones.length], on));
    all.textContent = on ? `Show all ${n}` : 'Show one at a time';
    all.hidden = !on && !list;
    look();
  };
  fit();
  addEventListener('scroll', look, { passive: true });
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  next.addEventListener('click', () => go(at + 1));
  rows.forEach((r, i) => r.addEventListener('click', () => { if (deck.classList.contains('on') && i === at && !String(getSelection())) go(i + 1); }));
  all.addEventListener('click', () => { list = !list; fit(); scrollTo({ top: deck.getBoundingClientRect().top + scrollY, behavior: 'instant' }); });
}

// What you get becomes a carousel: arrows, small copies to jump to, a swipe, or plain scrolling while the ticket holds still.
for (const kit of document.querySelectorAll('[data-kit]')) {
  const rows = [...kit.querySelectorAll('.kit-list li')], n = rows.length, listEl = kit.querySelector('.kit-list');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ctl = document.createElement('div');
  ctl.className = 'kit-ctl';
  ctl.innerHTML = `<button class="kit-go back" type="button" aria-label="Back">${arrow}</button><div class="kit-dots" role="group" aria-label="What you get">${rows.map(() => '<button type="button"></button>').join('')}</div><p class="kit-count" aria-live="polite"></p><button class="kit-go" type="button" aria-label="Next">${arrow}</button>`;
  listEl.after(ctl);
  // On a phone .kit-run is as long as the items need, and .kit-view holds still inside it.
  const run = document.createElement('div'), view = document.createElement('div');
  run.className = 'kit-run'; view.className = 'kit-view';
  listEl.before(run); view.append(listEl, ctl);
  run.append(view);
  const [back, next] = ctl.querySelectorAll('.kit-go'), dots = [...ctl.querySelectorAll('.kit-dots button')], count = ctl.querySelector('.kit-count');
  const cover = document.querySelector('.p-hero .book-front img, .kit-list .leaf-book img, .kit-list .mock img');
  dots.forEach((d, i) => {
    d.className = rows[i].className;
    d.setAttribute('aria-label', `${i + 1}. ${rows[i].querySelector('h3').textContent}`);
    const pic = rows[i].querySelector('.leaf-page > *, .slim .book-front > *') || rows[i].querySelector('.book-front > *') || cover;
    if (pic) { const c = pic.cloneNode(true); c.removeAttribute('loading'); c.setAttribute('alt', ''); d.append(c); }
  });
  let at = -1, pinned = false, serial = false;
  kit.style.setProperty('--n', n);
  const show = i => {
    if (i === at) return;
    at = i;
    rows.forEach((r, k) => { r.classList.toggle('now', k === i); r.classList.toggle('done', k < i); });
    dots.forEach((d, k) => { d.classList.toggle('done', k < i); k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'); });
    count.textContent = `${i + 1} of ${n}`;
    back.disabled = i === 0; next.disabled = i === n - 1;
  };
  const room = () => (kit.offsetHeight - innerHeight) / n;
  const stub = kit.querySelector('.ticket-stub'), last = () => serial ? n : n - 1; // on a phone the price is the stop after the last item
  const place = i => serial && i === n ? Math.max(place(n - 1) + 4, stub.getBoundingClientRect().bottom + scrollY - innerHeight + 88) : serial ? run.getBoundingClientRect().top + scrollY + i * (run.offsetHeight - view.offsetHeight) / (n - 1) : kit.getBoundingClientRect().top + scrollY + (i + .5) * room();
  const go = i => { if (i < 0 || i > last()) return; serial || pinned ? scrollTo({ top: place(i), behavior: calm.matches ? 'instant' : 'smooth' }) : show(i); };
  const look = () => {
    const b = kit.getBoundingClientRect();
    kit.classList.toggle('live', b.top < innerHeight * .5 && b.bottom > innerHeight * .6);
    if (serial) {
      show(Math.max(0, Math.min(n - 1, Math.round((scrollY - place(0)) / (place(1) - place(0))))));
    }
    if (pinned) show(Math.max(0, Math.min(n - 1, Math.floor(-b.top / room()))));
  };
  const stage = kit.querySelector('.kit-stage'), fit = () => {
    kit.classList.remove('pin');
    kit.classList.toggle('serial', innerWidth <= 760);
    serial = innerWidth <= 760 && innerHeight >= 500 && view.scrollHeight <= view.clientHeight + 1;
    kit.classList.toggle('serial', serial);
    kit.classList.add('pin');
    pinned = innerWidth > 760 && innerHeight >= 560 && stage.scrollHeight <= stage.clientHeight + 1 && stage.firstElementChild.getBoundingClientRect().top >= stage.getBoundingClientRect().top;
    kit.classList.toggle('pin', pinned); // a phone, where the photo needs the height, or too little room: the arrows still work, the page just scrolls past
    look();
  };
  kit.classList.add('on');
  show(0);
  fit();
  addEventListener('scroll', look, { passive: true });
  // One swipe or one turn of the wheel moves one item, so nothing is skipped. Before the first and after the last, the page scrolls as normal.
  const root = document.documentElement;
  let busy = 0, touch = null, flick = 0, was = scrollY;
  const goal = down => { // where this swipe should land, or null when the page should just scroll
    if (!serial && !pinned) return null;
    const y = scrollY, a = place(0), z = place(last());
    if (y < a - 3 || y > z + 3 || (down ? y >= z - 3 : y <= a + 3)) return null;
    for (let k = 0; k <= last(); k++) { const i = down ? k : last() - k, t = place(i); if (down ? t > y + 3 : t < y - 3) return i; }
    return null;
  };
  const move = down => { const now = performance.now(); if (now < busy) return; const i = goal(down); if (i === null) return; busy = now + 650; go(i); };
  addEventListener('touchstart', e => { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, held: null, done: false } : null; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!touch || e.touches.length > 1) return;
    const dx = e.touches[0].clientX - touch.x, dy = e.touches[0].clientY - touch.y;
    flick = performance.now();
    if (touch.held === null && (dx || dy)) touch.held = Math.abs(dy) >= Math.abs(dx) && (performance.now() < busy || goal(dy < 0) !== null);
    if (!touch.held) return;
    if (e.cancelable) e.preventDefault();
    if (!touch.done && Math.abs(dy) > 28) { touch.done = true; move(dy < 0); }
  }, { passive: false });
  addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY || (!serial && !pinned)) return;
    const down = e.deltaY > 0, a = place(0);
    if (down && scrollY < a - 3 && scrollY + e.deltaY >= a) { e.preventDefault(); busy = performance.now() + 650; scrollTo({ top: a, behavior: 'instant' }); return; }
    if (performance.now() < busy && scrollY >= a - 3 && scrollY <= place(last()) + 3) return e.preventDefault();
    if (goal(down) === null) return;
    e.preventDefault();
    if (Math.abs(e.deltaY) > 3) move(down);
  }, { passive: false });
  // a fast flick from further up stops at the first item
  addEventListener('scroll', () => {
    const y = scrollY, a = serial || pinned ? place(0) : Infinity;
    if (was < a - 3 && y > a + 3 && performance.now() - flick < 2500) {
      root.style.overflow = 'hidden'; scrollTo({ top: a, behavior: 'instant' }); busy = performance.now() + 500;
      setTimeout(() => { root.style.overflow = ''; }, 160);
      was = a; return;
    }
    was = y;
  }, { passive: true });
  let w = innerWidth, h = innerHeight;
  addEventListener('resize', () => { if (innerWidth !== w || Math.abs(innerHeight - h) > 120) { w = innerWidth; h = innerHeight; fit(); } });
  document.fonts?.ready.then(fit);
  back.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  let x0 = null;
  listEl.addEventListener('pointerdown', e => { x0 = e.pointerType === 'mouse' ? null : e.clientX; });
  listEl.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) go(at + (e.clientX < x0 ? 1 : -1)); x0 = null; });
}

// Blocks and headings that start below the first screen rise in once, a beat apart when they arrive together.
if (!calm.matches && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => {
    let n = 0;
    for (const e of es) {
      const el = e.target;
      if (!e.isIntersecting && e.boundingClientRect.bottom >= 0) continue; // still below. Anything jumped over just shows.
      el.style.setProperty('--late', `${Math.min(n++, 5) * 70}ms`);
      el.classList.remove('wait');
      io.unobserve(el);
      setTimeout(() => el.classList.remove('rise'), 1500);
    }
  }, { rootMargin: innerWidth <= 760 ? '0px 0px 14% 0px' : '0px 0px -6% 0px' });
  const below = [...document.querySelectorAll('main h2, .tile, .pick li, .path, .rungs li, .part, .shots, .change > div, .ticket, .inside li, .fit li, .faq details')]
    .filter(el => el.getBoundingClientRect().top >= innerHeight && !(el.closest('.deck.on') && !el.matches('h2')));
  for (const el of below) {
    if (el.matches('h2')) {
      if (el.closest('.path, .change, .ticket')) continue; // its block already moves
      if (el.querySelector('.w')) { el.classList.add('wait'); io.observe(el); continue; } // already split by the build
      if (el.children.length) continue;
      const list = el.textContent.split(' ');
      el.replaceChildren(...list.flatMap((t, i) => {
        const w = document.createElement('span');
        w.className = 'w'; w.textContent = t; w.style.setProperty('--i', i);
        return i ? [' ', w] : [w];
      }));
      el.classList.add('wait');
    } else el.classList.add('rise', 'wait');
    io.observe(el);
  }
}

// With a mouse, the question under the pointer opens and the last one closes. Every answer gets the same
// height, so one closes exactly as much as the next opens and the question stays under the pointer.
const asks = [...document.querySelectorAll('.faq details')];
if (asks.length) {
  const list = asks[0].parentElement;
  const measure = () => {
    const was = asks.map(d => d.open);
    for (const d of asks) { d.classList.add('still'); d.open = true; }
    let tall = asks.map(d => d.querySelector('p').offsetHeight);
    const most = Math.max(...tall);
    if (mouse.matches) tall = tall.map(() => most);
    asks.forEach((d, i) => { d.style.setProperty('--h', `${tall[i]}px`); d.open = false; });
    if (mouse.matches) { list.style.minHeight = ''; list.style.minHeight = `${list.offsetHeight + most}px`; } // room kept, so the page never moves
    asks.forEach((d, i) => { d.open = was[i]; });
    requestAnimationFrame(() => requestAnimationFrame(() => asks.forEach(d => d.classList.remove('still'))));
  };
  measure();
  document.fonts?.ready.then(measure);
  let wide = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; measure(); } });
  if (mouse.matches) {
    let on = null, timer = 0, opened = 0;
    const show = d => {
      if (d === on) return;
      on = d;
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const o of asks) o.open = o === d;
        if (d) opened = performance.now();
      }, d ? 70 : 160);
    };
    list.addEventListener('pointermove', e => {
      if (e.movementX || e.movementY) show(e.target.closest('details')); // a page scrolling under a still pointer does not count
    });
    list.addEventListener('pointerleave', () => show(null));
    list.addEventListener('click', e => {
      const d = e.target.closest('summary')?.parentElement;
      if (!d || !e.detail) return; // keyboard
      if (d !== on || !d.open) { on = d; clearTimeout(timer); return; }
      if (performance.now() - opened < 900) e.preventDefault(); // it just opened by itself, so this click meant open
    });
  }
}
const bar = document.querySelector('[data-sticky]'), act = document.querySelector('[data-buy]');
if (bar && act) {
  const ticket = document.querySelector(innerWidth <= 760 ? '.ticket-stub' : '.offer');
  const seen = new Set();
  const io = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
    const show = seen.size === 0 && scrollY > 200;
    bar.classList.toggle('on', show);
    bar.inert = !show;
  });
  io.observe(act);
  if (ticket) io.observe(ticket);
  const claim = document.querySelector('.claim'); if (claim) io.observe(claim);
  io.observe(document.querySelector('.foot'));
}

// Free book: one press sends the form once, and the next page starts the download by itself.
const claimForm = document.querySelector('.claim-form');
if (claimForm) {
  const go = claimForm.querySelector('.btn'), say = go.firstElementChild, first = say.textContent;
  claimForm.addEventListener('submit', e => { if (go.getAttribute('aria-busy') === 'true') return e.preventDefault(); go.setAttribute('aria-busy', 'true'); say.textContent = 'Getting your book...'; });
  addEventListener('pageshow', () => { go.removeAttribute('aria-busy'); say.textContent = first; });
}
const got = document.querySelector('[data-get]');
if (got) {
  const code = new URLSearchParams(location.search).get('t');
  if (code) {
    got.href = `${got.dataset.get}?t=${encodeURIComponent(code)}`;
    if (!sessionStorage.getItem(code)) { sessionStorage.setItem(code, '1'); setTimeout(() => { location.href = got.href; }, 900); }
  } else document.querySelector('[data-got]').textContent = 'Go to the book page and type your name and email. The download starts straight after.', got.firstChild.textContent = 'Go to the book page';
}
