/**
 * 초저발열 정적 배경 캔버스 (v0.45)
 * - 평소에는 requestAnimationFrame을 전혀 돌리지 않음 (Idle 0fps -> 기기 발열 0)
 * - 화면 리사이즈 시 정적 횃불 오라와 은은한 불씨를 1회만 렌더링
 * - 화면을 터치/클릭했을 때만 짧은 220ms 스파크 연출 후 즉시 루프 종료
 */
export function initAtmosphereCanvas() {
  const canvas = document.getElementById("atmosphere-canvas");
  if (!canvas) return { burstAt: () => {} };
  const ctx = canvas.getContext("2d", { alpha: true });

  let w = window.innerWidth;
  let h = window.innerHeight;
  let rafId = null;
  let lastFrameMs = 0;
  const sparks = [];

  const bgCache = document.createElement("canvas");
  const bgCtx = bgCache.getContext("2d");

  function createGlowSprite(innerColor, midColor) {
    const s = document.createElement("canvas");
    s.width = 20;
    s.height = 20;
    const sc = s.getContext("2d");
    const g = sc.createRadialGradient(10, 10, 1, 10, 10, 9);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.35, midColor);
    g.addColorStop(1, "rgba(0,0,0,0)");
    sc.fillStyle = g;
    sc.fillRect(0, 0, 20, 20);
    return s;
  }

  const sparkSprite = createGlowSprite("rgba(255,244,200,1)", "rgba(245,158,11,0.5)");

  function drawStaticBackdrop() {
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

    // 정적 은은한 불씨 점 12개 (애니메이션 없음 -> 발열 0)
    for (let i = 0; i < 12; i++) {
      const ex = ((i * 197 + 53) % 100) / 100 * w;
      const ey = ((i * 131 + 29) % 100) / 100 * h;
      const sz = 5 + (i % 4) * 2;
      bgCtx.globalAlpha = 0.25 + (i % 3) * 0.14;
      bgCtx.drawImage(sparkSprite, ex - sz * 0.5, ey - sz * 0.5, sz, sz);
    }
    bgCtx.globalAlpha = 1;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bgCache, 0, 0);
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w));
    canvas.height = Math.max(1, Math.floor(h));
    drawStaticBackdrop();
  }

  function stepSparks(now) {
    if (document.hidden || sparks.length === 0) {
      sparks.length = 0;
      rafId = null;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(bgCache, 0, 0);
      return;
    }
    if (now - lastFrameMs < 33) {
      rafId = requestAnimationFrame(stepSparks);
      return;
    }
    lastFrameMs = now;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bgCache, 0, 0);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.16;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      const sz = s.size * s.life;
      ctx.drawImage(sparkSprite, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
    }
    ctx.globalAlpha = 1;

    if (sparks.length > 0) {
      rafId = requestAnimationFrame(stepSparks);
    } else {
      rafId = null;
    }
  }

  function burstAt(x, y, count = 4) {
    if (sparks.length > 12) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = 1.6 + Math.random() * 2.4;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        life: 1,
        decay: 0.14 + Math.random() * 0.06,
        size: 6 + Math.random() * 3
      });
    }
    if (rafId === null) {
      lastFrameMs = 0;
      rafId = requestAnimationFrame(stepSparks);
    }
  }

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 160);
  });

  resize();
  return { burstAt };
}
