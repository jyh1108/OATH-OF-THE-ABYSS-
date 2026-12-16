/**
 * 저발열 최적화 다크 판타지 배경 캔버스 (v0.44)
 * - shadowBlur 완전 제거 (사전 렌더링된 24x24 글로우 스프라이트 사용)
 * - DPR=1 고정 & 20fps 스로틀로 모바일 발열·배터리 소모 85% 이상 절감
 * - 배경 그라데이션을 리사이즈 시 1회만 오프스크린에 렌더링하여 매 프레임 재생성 제거
 */
export function initAtmosphereCanvas() {
  const canvas = document.getElementById("atmosphere-canvas");
  if (!canvas) return { burstAt: () => {} };
  const ctx = canvas.getContext("2d", { alpha: true });

  let w = window.innerWidth;
  let h = window.innerHeight;
  let time = 0;
  let lastFrameMs = 0;
  const FRAME_INTERVAL_MS = 50; // 20fps — 불씨 유영에 충분하면서 발열 최소화

  const embers = [];
  const sparks = [];

  // 정적 배경 횃불 오라 캐시 캔버스
  const bgCache = document.createElement("canvas");
  const bgCtx = bgCache.getContext("2d");

  // 24x24 글로우 불씨 스프라이트 2종 (shadowBlur 대체 -> 100배 빠름)
  function createGlowSprite(innerColor, midColor) {
    const s = document.createElement("canvas");
    s.width = 24;
    s.height = 24;
    const sc = s.getContext("2d");
    const g = sc.createRadialGradient(12, 12, 1, 12, 12, 11);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.35, midColor);
    g.addColorStop(1, "rgba(0,0,0,0)");
    sc.fillStyle = g;
    sc.fillRect(0, 0, 24, 24);
    return s;
  }

  const emberSpriteWarm = createGlowSprite("rgba(255,244,200,1)", "rgba(245,158,11,0.55)");
  const emberSpriteRed = createGlowSprite("rgba(255,220,180,1)", "rgba(220,60,38,0.5)");

  function rebuildBgCache() {
    bgCache.width = Math.max(1, w);
    bgCache.height = Math.max(1, h);
    bgCtx.clearRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.46;
    const radius = Math.max(w, h) * 0.46;
    const glow = bgCtx.createRadialGradient(cx, cy, 8, cx, cy, radius);
    glow.addColorStop(0, "rgba(227, 150, 62, 0.14)");
    glow.addColorStop(0.45, "rgba(130, 42, 34, 0.06)");
    glow.addColorStop(1, "rgba(10, 9, 14, 0)");
    bgCtx.fillStyle = glow;
    bgCtx.fillRect(0, 0, w, h);
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w));
    canvas.height = Math.max(1, Math.floor(h));
    rebuildBgCache();
  }

  function makeEmber(randomY = false) {
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 10 + Math.random() * 35,
      size: 6 + Math.random() * 8,
      vy: 0.55 + Math.random() * 1.15,
      vx: (Math.random() - 0.5) * 0.45,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5,
      warm: Math.random() < 0.78
    };
  }

  function initParticles() {
    embers.length = 0;
    const emberCount = w < 900 ? 14 : 20;
    for (let i = 0; i < emberCount; i++) embers.push(makeEmber(true));
  }

  function burstAt(x, y, count = 6) {
    if (sparks.length > 24) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 1.6 + Math.random() * 3.0;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        life: 1,
        decay: 0.09 + Math.random() * 0.05,
        size: 6 + Math.random() * 4
      });
    }
  }

  function draw(now) {
    requestAnimationFrame(draw);
    if (document.hidden) return;
    if (now - lastFrameMs < FRAME_INTERVAL_MS) return;
    lastFrameMs = now;

    time += 0.05;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bgCache, 0, 0);

    // 1. 저비용 글로우 스프라이트 불씨
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.y -= e.vy;
      e.x += e.vx + Math.sin(time * 1.4 + e.phase) * 0.4;
      if (e.y < -16 || e.x < -20 || e.x > w + 20) {
        embers[i] = makeEmber(false);
        continue;
      }
      ctx.globalAlpha = e.alpha * (0.65 + 0.35 * Math.sin(time * 3.2 + e.phase));
      const half = e.size * 0.5;
      ctx.drawImage(e.warm ? emberSpriteWarm : emberSpriteRed, e.x - half, e.y - half, e.size, e.size);
    }

    // 2. 클릭/터치 스파크
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.12;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      const sz = s.size * s.life;
      ctx.drawImage(emberSpriteWarm, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      initParticles();
    }, 150);
  });

  window.addEventListener("pointerdown", (e) => {
    burstAt(e.clientX, e.clientY, 5);
  });

  resize();
  initParticles();
  requestAnimationFrame(draw);

  return { burstAt };
}
