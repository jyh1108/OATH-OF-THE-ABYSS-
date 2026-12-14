/**
 * 가로모드 강제 가드 & 전체화면 제어 모듈
 * - 세로모드(height > width)일 때 플레이를 차단하고 회전 안내 표시
 * - 가로모드로 변경되면 전체화면 자동 진입 시도 (브라우저 정책으로 차단 시 첫 탭에서 즉시 진입)
 */
export function initScreenManager() {
  const guardEl = document.getElementById("orientation-guard");
  const fsBannerEl = document.getElementById("fs-banner");
  const btnForceLandscape = document.getElementById("btn-force-landscape");
  const btnFsTop = document.getElementById("btn-fullscreen");
  const btnFsBanner = document.getElementById("btn-fs-banner");

  let wasPortrait = isPortrait();
  let wantsFullscreen = false;

  function isPortrait() {
    return window.innerHeight > window.innerWidth;
  }

  function isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function supportsFullscreen() {
    const el = document.documentElement;
    return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
  }

  async function requestFullscreenSafe() {
    if (!supportsFullscreen() || isFullscreen()) {
      hideFsBanner();
      return true;
    }
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: "hide" });
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
      wantsFullscreen = false;
      hideFsBanner();
      return true;
    } catch {
      // 모바일/데스크톱 브라우저 보안 정책상 제스처 없는 자동 전체화면이 거부된 경우
      wantsFullscreen = true;
      showFsBanner();
      return false;
    }
  }

  async function exitFullscreenSafe() {
    wantsFullscreen = false;
    hideFsBanner();
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch {
      // ignore
    }
  }

  async function tryLockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock("landscape");
      }
    } catch {
      // 지원하지 않는 브라우저(iOS Safari, 데스크톱 등)는 조용히 패스
    }
  }

  function showFsBanner() {
    if (!supportsFullscreen() || isFullscreen() || isPortrait()) return;
    fsBannerEl.classList.remove("hidden");
  }

  function hideFsBanner() {
    fsBannerEl.classList.add("hidden");
  }

  function updateFsButtonLabel() {
    if (!btnFsTop) return;
    btnFsTop.textContent = isFullscreen() ? "🗗" : "⛶";
    btnFsTop.title = isFullscreen() ? "전체화면 종료" : "전체화면 켜기";
    if (isFullscreen()) hideFsBanner();
  }

  function checkOrientation() {
    const portrait = isPortrait();

    if (portrait) {
      guardEl.classList.remove("hidden");
      document.body.classList.add("portrait-blocked");
      hideFsBanner();
    } else {
      guardEl.classList.add("hidden");
      document.body.classList.remove("portrait-blocked");

      // 세로 → 가로 전환 시 전체화면 자동 시도
      if (wasPortrait) {
        wantsFullscreen = true;
        requestFullscreenSafe();
      }
    }
    wasPortrait = portrait;
    updateFsButtonLabel();
  }

  // 세로모드 오버레이의 전환 버튼: 제스처 컨텍스트 안에서 전체화면 + 가로 잠금 동시 시도
  if (btnForceLandscape) {
    btnForceLandscape.addEventListener("click", async () => {
      await requestFullscreenSafe();
      await tryLockLandscape();
      checkOrientation();
    });
  }

  if (btnFsTop) {
    btnFsTop.addEventListener("click", async () => {
      if (isFullscreen()) await exitFullscreenSafe();
      else {
        await requestFullscreenSafe();
        await tryLockLandscape();
      }
      updateFsButtonLabel();
    });
  }

  if (btnFsBanner) {
    btnFsBanner.addEventListener("click", async (e) => {
      e.stopPropagation();
      await requestFullscreenSafe();
      await tryLockLandscape();
      updateFsButtonLabel();
    });
  }

  // 가로 전환 직후 자동 전체화면이 막혔을 때, 사용자의 첫 탭에서 즉시 전체화면 진입
  document.addEventListener("pointerdown", () => {
    if (wantsFullscreen && !isPortrait() && !isFullscreen()) {
      requestFullscreenSafe();
    }
  });

  window.addEventListener("resize", checkOrientation);
  window.addEventListener("orientationchange", () => setTimeout(checkOrientation, 120));
  document.addEventListener("fullscreenchange", updateFsButtonLabel);
  document.addEventListener("webkitfullscreenchange", updateFsButtonLabel);

  checkOrientation();

  return {
    requestFullscreen: async () => {
      if (!isPortrait()) {
        await requestFullscreenSafe();
        await tryLockLandscape();
      }
    }
  };
}
