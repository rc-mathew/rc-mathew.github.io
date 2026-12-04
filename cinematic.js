/* Lightweight cinematic interactions: reveal, scroll progress, 3D card tilt with a soft light,
   a turning 3D network behind the hero. All motion is off for prefers-reduced-motion. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const nav = document.getElementById('navbar');

  const progress = document.createElement('div');
  progress.className = 'cine-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progress);

  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
    if (nav) nav.classList.toggle('nav-scrolled', scrollY > 24);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (reduced) return;

  const targets = document.querySelectorAll(
    'section:not(#home) .section-title, section:not(#home) > div > p, section article, #about .grid > div, #skills .grid > div, #education .grid > div'
  );
  if ('IntersectionObserver' in window) {
    targets.forEach(el => el.classList.add('cine-reveal'));
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: .12, rootMargin: '0px 0px -35px 0px' });
    targets.forEach(el => observer.observe(el));
  }

  if (!coarse) {
    document.querySelectorAll('#projects article.glass, #skills .glass, #about .glass, #education .glass').forEach(card => {
      card.addEventListener('pointermove', event => {
        const r = card.getBoundingClientRect();
        const x = (event.clientX - r.left) / r.width - .5;
        const y = (event.clientY - r.top) / r.height - .5;
        card.style.transform = 'perspective(900px) rotateX(' + (-y * 2.2) + 'deg) rotateY(' + (x * 2.8) + 'deg) translateY(-2px)';
        card.style.setProperty('--gx', (x + .5) * 100 + '%');
        card.style.setProperty('--gy', (y + .5) * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  const hero = document.getElementById('home');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.id = 'network-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  hero.insertBefore(canvas, hero.firstChild);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  // A slowly turning 3D point cloud, drawn with perspective: near points are larger and brighter.
  let w = 0, h = 0, frame = 0, angle = 0;
  const pointer = { x: -1000, y: -1000 }, tilt = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  const count = coarse ? 28 : 64;
  const nodes = Array.from({ length: count }, () => ({
    x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * 2 - 1
  }));
  const content = hero.querySelector(':scope > .relative');

  const resize = () => {
    const r = hero.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, coarse ? 1 : 1.5);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const onPointer = e => {
    const r = hero.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    aim.x = pointer.x / r.width - .5; aim.y = pointer.y / r.height - .5;
    if (content) content.style.transform = 'translate3d(' + (aim.x * -10) + 'px,' + (aim.y * -8) + 'px,0)';
  };
  const project = p => {
    const cy = Math.cos(angle + tilt.x), sy = Math.sin(angle + tilt.x);
    const cx = Math.cos(tilt.y * .6), sx = Math.sin(tilt.y * .6);
    const x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
    const y1 = p.y * cx - z1 * sx, z2 = p.y * sx + z1 * cx;
    const depth = 2.6 / (2.6 + z2);  // perspective: z2 in [-1.7, 1.7]
    return { x: w / 2 + x1 * w * .52 * depth, y: h / 2 + y1 * h * .5 * depth, d: depth };
  };
  const draw = () => {
    angle += .0009;
    tilt.x += (aim.x * .5 - tilt.x) * .03; tilt.y += (aim.y * .5 - tilt.y) * .03;
    ctx.clearRect(0, 0, w, h);
    const pts = nodes.map(project);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 135) {
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = 'rgba(112,174,255,' + ((1 - d / 135) * .16 * Math.min(a.d, b.d)) + ')';
          ctx.lineWidth = .6; ctx.stroke();
        }
      }
      const pd = Math.hypot(a.x - pointer.x, a.y - pointer.y);
      if (pd < 150) {
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(pointer.x, pointer.y);
        ctx.strokeStyle = 'rgba(103,215,255,' + ((1 - pd / 150) * .12) + ')';
        ctx.lineWidth = .7; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(a.x, a.y, 1.5 * a.d * a.d, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(143,210,255,' + (.25 + .4 * (a.d - .6)) + ')'; ctx.fill();
    }
    frame = requestAnimationFrame(draw);
  };

  resize();
  addEventListener('resize', resize, { passive: true });
  if (!coarse) hero.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(frame);
    else draw();
  });
  draw();
})();