/**
 * 임시 로그인 상태 관리 모듈
 * TODO: 추후 Firebase / Supabase / 자체 백엔드 인증 API로 이 파일만 교체하면 됩니다.
 */
const LAST_ID_KEY = "oath_abyss_last_login_id_v1";

export function getLastLoginId() {
  try {
    return localStorage.getItem(LAST_ID_KEY) || "";
  } catch {
    return "";
  }
}

export function performTempLogin(rawId, _password) {
  const cleaned = (rawId || "").trim();
  const userId = cleaned || "심연의 모험가";
  try {
    if (cleaned) localStorage.setItem(LAST_ID_KEY, cleaned);
  } catch {
    // ignore storage quota errors
  }
  return {
    userId,
    isGuest: false,
    mode: "temporary"
  };
}

export function performGuestLogin() {
  return {
    userId: "게스트",
    isGuest: true,
    mode: "temporary"
  };
}
