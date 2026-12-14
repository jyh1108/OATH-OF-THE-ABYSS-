import { getLastLoginId, performTempLogin, performGuestLogin } from "../auth.js";

export function renderLogin({ root, onLoginSuccess }) {
  const savedId = getLastLoginId();

  root.innerHTML = `
    <div class="login-shell">
      <section class="login-card">
        <div class="login-hero">
          <div class="login-emblem">🕯️</div>
          <h2>OATH OF THE ABYSS</h2>
          <p class="muted">
            장비가 곧 덱이 되는 5칸 횡스크롤 익스트랙션 로그라이크.<br />
            심연에서 전리품을 챙겨 살아 돌아오세요.
          </p>
          <div class="login-notice">
            🔒 <strong>임시 로그인 모드</strong> · 현재는 로컬 저장소로 작동하며,
            추후 서버 계정·클라우드 창고·경매장 인증이 연결될 예정입니다.
          </div>
        </div>

        <form id="temp-login-form" class="login-form">
          <div class="field-group">
            <label for="login-id">아이디 (모험가 이름)</label>
            <input
              id="login-id"
              type="text"
              maxlength="20"
              placeholder="예: abyss_knight"
              value="${savedId.replace(/"/g, "&quot;")}"
              autocomplete="username"
            />
          </div>

          <div class="field-group">
            <label for="login-pw">비밀번호</label>
            <input
              id="login-pw"
              type="password"
              maxlength="32"
              placeholder="임시 모드 (비워두거나 아무 값 입력)"
              autocomplete="current-password"
            />
          </div>

          <div class="login-actions">
            <button type="submit" class="btn-primary" style="padding: 11px;">
              ⚔️ 로그인 및 심연 입장
            </button>
            <button type="button" id="btn-guest-login">
              👤 게스트로 바로 시작
            </button>
          </div>
        </form>
      </section>
    </div>
  `;

  const form = root.querySelector("#temp-login-form");
  const idInput = root.querySelector("#login-id");
  const pwInput = root.querySelector("#login-pw");
  const guestBtn = root.querySelector("#btn-guest-login");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const session = performTempLogin(idInput.value, pwInput.value);
    onLoginSuccess(session);
  });

  guestBtn.addEventListener("click", () => {
    const session = performGuestLogin();
    onLoginSuccess(session);
  });
}
