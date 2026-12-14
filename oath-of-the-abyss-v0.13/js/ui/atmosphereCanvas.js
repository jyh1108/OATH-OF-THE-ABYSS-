/**
 * 살아움직이는 다크 판타지 배경 캔버스
 * - 떠다니는 횃불 불씨(Embers)
 * - 바닥을 흐르는 심연의 안개(Mist)
 * - 중앙 화로 숨쉬는 조명 + 마우스/터치 시차(Parallax)
 * - 클릭/터치 지점 불꽃 스파크 버스트
 */
export function initAtmosphereCanvas() {
  const canvas = document.getElementById("atmosphere-canvas");
  if (!canvas) return { burstAt: () => {} };
  const ctx = canvas.getContext("2d");

  let w = window.innerWidth;
  let h = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let pointerX = 0.5;
  let pointerY = 0.5;
  let time = 0;

  const embers = [];
  const mists = [];
  const sparks = [];

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeEmber(randomY = false) {
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 10 + Math.random() * 40,
      r: 1.1 + Math.random() * 2.4,
      vy: 0.25 + Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.3,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.6,
      hue: Math.random() < 0.78 ? 30 + Math.random() * 18 : 8 + Math.random() * 10
    };
  }

  function initParticles() {
    embers.length = 0;
    mists.length = 0;
    const emberCount = w < 850 ? 34 : 50;
    for (let i = 0; i < emberCount; i++) embers.push(makeEmber(true));

    for (let i = 0; i < 6; i++) {
      mists.push({
        x: (w / 6) * i,
        y: h * (0.68 + Math.random() * 0.28),
        rx: 140 + Math.random() * 160,
        ry: 40 + Math.random() * 45,
        speed: 0.14 + Math.random() * 0.22,
        alpha: 0.04 + Math.random() * 0.045
      });
    }
  }

  function burstAt(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 1.0 + Math.random() * 2.6;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.5,
        life: 1,
        decay: 0.032 + Math.random() * 0.025,
        r: 1.4 + Math.random() * 1.8
      });
    }
  }

  function draw() {
    if (!document.hidden) {
      time += 0.016;
      ctx.clearRect(0, 0, w, h);

      // 1. 숨쉬는 중앙 횃불 오라 (포인터 시차 반영)
      const cx = w * (0.48 + (pointerX - 0.5) * 0.06);
      const cy = h * (0.46 + (pointerY - 0.5) * 0.05);
      const flicker = 1 + Math.sin(time * 2.7) * 0.05 + Math.sin(time * 6.3) * 0.02;
      const radius = Math.max(w, h) * 0.44 * flicker;

      const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius);
      glow.addColorStop(0, "rgba(227, 150, 62, 0.16)");
      glow.addColorStop(0.42, "rgba(130, 42, 34, 0.08)");
      glow.addColorStop(1, "rgba(10, 9, 14, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 2. 천천히 흐르는 바닥 심연 안개
      mists.forEach((m) => {
        m.x += m.speed;
        if (m.x - m.rx > w) m.x = -m.rx;
        const mg = ctx.createRadialGradient(m.x, m.y, 10, m.x, m.y, m.rx);
        mg.addColorStop(0, `rgba(115, 95, 145, ${m.alpha})`);
        mg.addColorStop(1, "rgba(15, 12, 22, 0)");
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.scale(1, m.ry / m.rx);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 3. 떠오르는 횃불 불씨
      embers.forEach((e, idx) => {
        e.y -= e.vy;
        e.x += e.vx + Math.sin(time * 1.8 + e.phase) * 0.28;
        if (e.y < -15 || e.x < -20 || e.x > w + 20) {
          embers[idx] = makeEmber(false);
          return;
        }
        const twinkle = 0.6 + 0.4 * Math.sin(time * 4.5 + e.phase);
        const a = e.alpha * twinkle;
        ctx.beginPath();
        ctx.fillStyle = `hsla(${e.hue}, 95%, 64%, ${a})`;
        ctx.shadowColor = `hsla(${e.hue}, 100%, 55%, ${a})`;
        ctx.shadowBlur = 8;
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.shadowBlur = 0;

      // 4. 클릭/터치 스파크 버스트
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.04;
        s.life -= s.decay;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 210, 120, ${s.life})`;
        ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener("resize", () => {
    resize();
    initParticles();
  });

  window.addEventListener("pointermove", (e) => {
    pointerX = e.clientX / Math.max(1, w);
    pointerY = e.clientY / Math.max(1, h);
  });

  window.addEventListener("pointerdown", (e) => {
    burstAt(e.clientX, e.clientY, 9);
  });

  resize();
  initParticles();
  requestAnimationFrame(draw);

  return { burstAt };
}
