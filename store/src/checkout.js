// Sample purchase. Moves between the screens on this page. It sends nothing, saves nothing and takes no money.
const co = document.querySelector('[data-checkout]');
if (co) {
  const $ = s => co.querySelector(s), $$ = s => [...co.querySelectorAll(s)];
  const order = ['details', 'pay'], marks = $$('.co-steps li'), form = $('form'), fail = $('.co-fail'), wait = $('.co-wait');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0;

  const draw = step => {
    clearTimeout(timer);
    const at = order.indexOf(step);
    for (const s of $$('[data-step]')) s.hidden = s.dataset.step !== step;
    marks.forEach((m, i) => {
      m.className = i < at ? 'past' : i === at ? 'now' : '';
      if (i === at) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current');
    });
    wait.hidden = true; $('[data-yes]').disabled = false;
    scrollTo({ top: 0, behavior: 'instant' });
  };
  const show = (step, push = true) => {
    if (push) history.pushState({ step }, '');
    const focus = () => $(`[data-step="${step}"] :is(h1, .co-h)`).focus({ preventScroll: true });
    if (document.startViewTransition && !still.matches) document.startViewTransition(() => draw(step)).updateCallbackDone.then(focus);
    else { draw(step); focus(); }
  };
  history.replaceState({ step: 'details' }, '');
  addEventListener('popstate', e => show(e.state?.step || 'details', false));

  // Only complain after a try, and clear the message as soon as it is fixed.
  const good = { name: v => v.trim().length > 1, email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), phone: v => v.replace(/\D/g, '').length > 7 };
  const field = n => $(`#co-${n}`);
  const check = n => { const ok = good[n](field(n).value); field(n).setAttribute('aria-invalid', !ok); $(`#co-${n}-e`).hidden = ok; return ok; };
  for (const n of Object.keys(good)) field(n).addEventListener('input', () => { if (field(n).getAttribute('aria-invalid') === 'true') check(n); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = Object.keys(good).filter(n => !check(n));
    if (bad.length) return field(bad[0]).focus();
    fail.hidden = true;
    show('pay');
  });
  $('.co-fill').addEventListener('click', () => { field('name').value = 'Ama Mensah'; field('email').value = 'ama@example.com'; field('phone').value = '024 123 4567'; Object.keys(good).forEach(check); });

  const ways = $$('input[name=way]');
  const notes = () => { const w = ways.find(x => x.checked).value; for (const n of $$('[data-for]')) n.hidden = n.dataset.for !== w; };
  for (const w of ways) w.addEventListener('change', notes);
  $('[data-yes]').addEventListener('click', e => { fail.hidden = true; e.currentTarget.disabled = true; wait.hidden = false; timer = setTimeout(() => location.assign(co.dataset.done), 1600); });
  $('[data-no]').addEventListener('click', () => { clearTimeout(timer); wait.hidden = true; $('[data-yes]').disabled = false; fail.hidden = false; fail.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); });
}
