export function showModal({ title, bodyHtml, actions }) {
  const root = document.getElementById("modal-root");
  root.classList.remove("hidden");
  root.innerHTML = `
    <div class="modal-box">
      <h2 style="color: var(--accent-torch); margin-bottom: 10px;">${title}</h2>
      <div>${bodyHtml}</div>
      <div class="modal-actions" id="modal-actions"></div>
    </div>
  `;

  const actionBox = root.querySelector("#modal-actions");
  actions.forEach((act) => {
    const btn = document.createElement("button");
    btn.textContent = act.label;
    if (act.className) btn.className = act.className;
    if (act.disabled) btn.disabled = true;
    btn.addEventListener("click", () => {
      closeModal();
      if (act.onClick) act.onClick();
    });
    actionBox.appendChild(btn);
  });
}

export function closeModal() {
  const root = document.getElementById("modal-root");
  root.classList.add("hidden");
  root.innerHTML = "";
}
