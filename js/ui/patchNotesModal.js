import { soundFx } from "../soundFx.js";

export function showPatchNotesModal({ patchNotes, onClose }) {
  const root = document.getElementById("modal-root");
  if (!root || !patchNotes || !Array.isArray(patchNotes.releases)) return;

  const releases = patchNotes.releases;
  let activeVersion = releases[0]?.version || "";

  const renderContent = () => {
    const activeRel = releases.find((r) => r.version === activeVersion) || releases[0];
    root.classList.remove("hidden");
    root.innerHTML = `
      <div class="pn-modal-box fx-enter" role="dialog" aria-modal="true" aria-label="패치노트">
        <div class="pn-header">
          <div>
            <span class="badge" style="color:var(--accent-torch);border-color:var(--border-gold);">
              CURRENT ${patchNotes.currentVersion}
            </span>
            <h2>📜 OATH OF THE ABYSS 패치노트</h2>
          </div>
          <button id="btn-close-pn" class="btn-danger">✕ 닫기</button>
        </div>

        <div class="pn-body">
          <aside class="pn-version-list" aria-label="버전 목록">
            ${releases
              .map(
                (r) => `
                <button class="pn-ver-btn ${r.version === activeRel.version ? "selected" : ""}" data-pn-ver="${r.version}">
                  <div class="pn-ver-top">
                    <strong>${r.version}</strong>
                    ${r.tag ? `<span class="pn-tag tag-${r.tag.toLowerCase()}">${r.tag}</span>` : ""}
                  </div>
                  <span class="pn-ver-title">${r.title}</span>
                </button>
              `
              )
              .join("")}
          </aside>

          <section class="pn-detail">
            <div class="pn-detail-head">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="pn-ver-hero">${activeRel.version}</span>
                <h3>${activeRel.title}</h3>
              </div>
              <span class="muted" style="font-size:0.74rem;">${activeRel.date}</span>
            </div>
            <p class="pn-summary">${activeRel.summary}</p>

            <div class="pn-sections">
              ${activeRel.sections
                .map(
                  (sec) => `
                  <div class="pn-sec-card">
                    <h4>${sec.category}</h4>
                    <ul>
                      ${sec.items.map((it) => `<li>${it}</li>`).join("")}
                    </ul>
                  </div>
                `
                )
                .join("")}
            </div>
          </section>
        </div>
      </div>
    `;

    const close = () => {
      soundFx.playClick();
      root.classList.add("hidden");
      root.innerHTML = "";
      if (onClose) onClose();
    };

    root.onclick = (e) => {
      if (e.target === root) close();
    };
    root.querySelector("#btn-close-pn").addEventListener("click", close);
    root.querySelectorAll("[data-pn-ver]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (activeVersion === btn.dataset.pnVer) return;
        soundFx.playClick();
        activeVersion = btn.dataset.pnVer;
        renderContent();
      });
    });
  };

  renderContent();
}
