/**
 * 가로모드 강제 가드 & 전체화면 제어 모듈
 * - 세로모드(height > width)일 때 플레이 차단
 * - 가로모드 전환 시 전체화면 시도 + SVG 아이콘 사용 (안드로이드 깨짐 방지)
 */
const ICON_FS_ENTER = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
  </svg>
`;

const ICON_FS_EXIT = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
  </svg>
`;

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
      // unsupported browsers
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
    const fs = isFullscreen();
    btnFsTop.innerHTML = fs ? ICON_FS_EXIT : ICON_FS_ENTER;
    btnFsTop.title = fs ? "전체화면 종료" : "전체화면 켜기";
    if (fs) hideFsBanner();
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
      if (wasPortrait) {
        wantsFullscreen = true;
        requestFullscreenSafe();
      }
    }
    wasPortrait = portrait;
    updateFsButtonLabel();
  }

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
