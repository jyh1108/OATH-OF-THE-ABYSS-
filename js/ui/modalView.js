export function showModal({ title, bodyHtml, actions = [], onMount, boxClass = "", dismissible = true }) {
  const root = document.getElementById("modal-root");
  root.classList.remove("hidden");
  if (dismissible === false) {
    root.dataset.lockedModal = "true";
  } else {
    delete root.dataset.lockedModal;
  }
  root.innerHTML = `
    <div class="modal-box ${boxClass}">
      <h2 style="color: var(--accent-torch); margin-bottom: 10px;">${title}</h2>
      <div id="modal-body">${bodyHtml}</div>
      <div class="modal-actions" id="modal-actions"></div>
    </div>
  `;

  const actionBox = root.querySelector("#modal-actions");
  actions.forEach((act) => {
    const btn = document.createElement("button");
    if (act.labelHtml) btn.innerHTML = act.labelHtml;
    else btn.textContent = act.label;
    if (act.className) btn.className = act.className;
    if (act.disabled) btn.disabled = true;
    btn.addEventListener("click", () => {
      if (!act.keepOpen) closeModal();
      if (act.onClick) act.onClick();
    });
    actionBox.appendChild(btn);
  });

  if (typeof onMount === "function") {
    onMount(root.querySelector("#modal-body"));
  }
}

export function closeModal() {
  const root = document.getElementById("modal-root");
  if (!root) return;
  delete root.dataset.lockedModal;
  root.classList.add("hidden");
  root.innerHTML = "";
}
