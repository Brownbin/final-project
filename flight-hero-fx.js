const hero = document.querySelector('#lobby .flight-hero');
const canvas = hero?.querySelector('.flight-hero__fx');

if (hero && canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (ctx) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const particles = [];
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let time = 0;
    let visible = true;
    let hover = false;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const rand = (min, max) => min + Math.random() * (max - min);
    const makeParticle = (initial = false) => {
      const ice = Math.random() < 0.16;
      return {
        x: initial ? Math.random() : 1.08 + Math.random() * 0.16,
        y: Math.random(),
        z: rand(0.25, 1),
        len: ice ? rand(0.02, 0.07) : rand(0.014, 0.055),
        size: ice ? rand(1.4, 3.4) : rand(0.5, 1.8),
        alpha: rand(0.22, 0.82),
        drift: rand(-0.005, 0.005),
        spin: rand(-1, 1),
        phase: rand(0, Math.PI * 2),
        ice
      };
    };

    for (let i = 0; i < 92; i += 1) particles.push(makeParticle(true));

    function resize() {
      const rect = hero.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(0, true);
    }

    function draw(dt, still = false) {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);

      const boost = hover ? 2.2 : 1;
      const dtSec = still ? 0 : dt / 1000;
      const planetX = width * (0.76 + currentX * 0.015);
      const planetY = height * (0.48 + currentY * 0.02);
      const glow = ctx.createRadialGradient(planetX, planetY, 0, planetX, planetY, Math.max(width, height) * 0.56);
      glow.addColorStop(0, `rgba(123, 180, 255, ${hover ? 0.16 : 0.11})`);
      glow.addColorStop(0.4, 'rgba(70, 126, 225, 0.045)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      for (const p of particles) {
        if (!still) {
          p.x -= (0.045 + p.z * 0.14) * boost * dtSec;
          p.y += (p.drift + Math.sin(time * 0.35 + p.phase) * 0.002) * dtSec;
          if (p.x < -0.12) Object.assign(p, makeParticle(), { x: 1.08 });
          if (p.y < -0.08) p.y = 1.08;
          if (p.y > 1.08) p.y = -0.08;
        }

        const x = p.x * width;
        const y = p.y * height;
        const length = p.len * width * (0.45 + p.z * 0.9) * boost;
        const alpha = p.alpha * (0.55 + p.z * 0.45);

        if (p.ice) {
          ctx.strokeStyle = `rgba(160, 207, 255, ${alpha * 0.38})`;
          ctx.lineWidth = Math.max(0.5, p.size * 0.5);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + length, y - length * 0.16);
          ctx.stroke();

          const s = p.size * 1.65;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(time * 0.16 * p.spin + p.phase);
          ctx.fillStyle = `rgba(207, 232, 255, ${alpha * 0.78})`;
          ctx.beginPath();
          ctx.moveTo(s, 0);
          ctx.lineTo(0, s * 0.55);
          ctx.lineTo(-s * 0.38, 0);
          ctx.lineTo(s * 0.14, -s * 0.62);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.strokeStyle = `rgba(177, 215, 255, ${alpha * 0.6})`;
          ctx.lineWidth = Math.max(0.45, p.size * 0.45);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + length, y - length * 0.16);
          ctx.stroke();

          ctx.fillStyle = `rgba(234, 244, 255, ${alpha * 0.68})`;
          ctx.beginPath();
          ctx.arc(x, y, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function tick(now) {
      raf = 0;
      if (!visible || document.hidden || reduce.matches) return;
      const dt = Math.min(48, now - (last || now));
      last = now;
      time += dt / 1000;
      const ease = Math.min(1, dt * 0.009);
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;
      hero.style.setProperty('--hero-shift-x', `${(-currentX * 20).toFixed(2)}px`);
      hero.style.setProperty('--hero-shift-y', `${(-currentY * 12).toFixed(2)}px`);
      hero.style.setProperty('--hero-shift-x-soft', `${(-currentX * 7).toFixed(2)}px`);
      hero.style.setProperty('--hero-shift-y-soft', `${(-currentY * 4).toFixed(2)}px`);
      draw(dt);
      raf = requestAnimationFrame(tick);
    }

    function start() {
      if (raf) return;
      if (reduce.matches) {
        draw(0, true);
        return;
      }
      last = 0;
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
    }

    hero.addEventListener('pointermove', (event) => {
      const rect = hero.getBoundingClientRect();
      targetX = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5));
      targetY = Math.max(-0.5, Math.min(0.5, (event.clientY - rect.top) / rect.height - 0.5));
    });
    hero.addEventListener('pointerenter', () => {
      hover = true;
      hero.classList.add('is-hovered');
    });
    hero.addEventListener('pointerleave', () => {
      hover = false;
      targetX = 0;
      targetY = 0;
      hero.classList.remove('is-hovered');
    });

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(hero);
    const intersectionObserver = new IntersectionObserver((entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      if (visible) start();
      else stop();
    }, { threshold: 0.05 });
    intersectionObserver.observe(hero);
    reduce.addEventListener?.('change', () => {
      stop();
      draw(0, true);
      if (!reduce.matches) start();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else if (visible) start();
    });

    resize();
    start();
  }
}
