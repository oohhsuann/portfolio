
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.querySelectorAll('.exhibit__figure svg').forEach((svg) => {
    let i = 0;
    svg.querySelectorAll('.edge, .dr, .pp, .gr').forEach((el) => {
      if (el.matches('.edge--alt')) return;
      if (el.matches('path')) el.setAttribute('pathLength', '1');
      el.style.setProperty('--i', i++);
    });
  });
  document.querySelectorAll('.cc-fig').forEach((fig) => {
    const svg = fig.querySelector('.flow--steps');
    if (!svg) return;
    const tip = document.createElement('div');
    tip.className = 'flow-tip';
    tip.setAttribute('aria-hidden', 'true');
    fig.appendChild(tip);
    const show = (g) => {
      const d = g.dataset;
      tip.innerHTML =
        `<p class="flow-tip__n">${fig.querySelector('figcaption').textContent.split('　')[0]}・第 ${d.n}／${d.total} 步${d.frame ? `・${d.frame}` : ''}</p>` +
        `<p class="flow-tip__t">${d.t}</p>` +
        (d.s ? `<p class="flow-tip__s">${d.s}</p>` : '') +
        (d.st ? `<p class="flow-tip__side"><b>補充：${d.st}</b>${d.ss || ''}</p>` : '');
      const f = fig.getBoundingClientRect();
      const r = g.getBoundingClientRect();
      const below = r.bottom - f.top + 8;
      const fitsBelow = below + 120 < f.height;
      tip.style.top = fitsBelow ? `${below}px` : '';
      tip.style.bottom = fitsBelow ? '' : `${f.bottom - r.top + 8}px`;
      svg.classList.add('has-focus');
      svg.querySelectorAll('.fstep').forEach((s) => s.classList.toggle('is-on', s === g));
      tip.classList.add('is-open');
    };
    const hide = () => {
      tip.classList.remove('is-open');
      svg.classList.remove('has-focus');
      svg.querySelectorAll('.fstep.is-on').forEach((s) => s.classList.remove('is-on'));
    };
    svg.querySelectorAll('.fstep').forEach((g) => {
      if (canHover) {
        g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(g); });
        g.addEventListener('pointerleave', hide);
      }
      g.addEventListener('focus', () => { if (g.matches(':focus-visible')) show(g); });
      g.addEventListener('blur', hide);
    });
  });
  const counters = [...document.querySelectorAll('.countup')];
  if (counters.length && !reduce && 'IntersectionObserver' in window) {
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const run = (el) => {
      const from = Number(el.dataset.from), to = Number(el.dataset.to);
      const live = document.createElement('span');
      live.setAttribute('aria-hidden', 'true');
      live.className = 'countup__live';
      const final = document.createElement('span');
      final.className = 'sr-only';
      final.textContent = el.textContent;
      el.style.minWidth = `${String(Math.max(from, to)).length}ch`;
      el.textContent = '';
      el.append(live, final);
      const dur = 900, t0 = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        live.textContent = Math.round(from + (to - from) * ease(t));
        if (t < 1) requestAnimationFrame(tick);
        else { el.textContent = String(to); el.classList.add('is-done'); }
      };
      live.textContent = from;
      requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        run(e.target);
      });
    }, { threshold: 1 });
    counters.forEach((c) => io.observe(c));
  }
})();
