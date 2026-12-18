/**
 * 카드 텍스트 최소 축소 자동 피팅 유틸 (v0.75)
 * - 기본 상태에서는 CSS 원본 글자 크기를 유지
 * - 실제로 영역을 넘쳐 잘릴 때만 0.35px 단위로 최소한으로 축소해 최대한 크게·무잘림 표시
 */

export function fitSingleLineEl(el, minPx = 5.2, stepPx = 0.35) {
  if (!el) return;
  el.style.fontSize = "";
  const clientW = el.clientWidth;
  if (clientW <= 0) return;
  if (el.scrollWidth <= clientW + 1) return;

  let cur = parseFloat(window.getComputedStyle(el).fontSize) || 10;
  let guard = 0;
  while (el.scrollWidth > el.clientWidth + 1 && cur > minPx && guard < 28) {
    cur = Math.max(minPx, +(cur - stepPx).toFixed(2));
    el.style.fontSize = `${cur}px`;
    guard += 1;
  }
}

export function fitContainerTextEl(containerEl, textEl, minPx = 5.6, stepPx = 0.35) {
  if (!containerEl || !textEl) return;
  textEl.style.fontSize = "";
  textEl.style.lineHeight = "";
  const availH = containerEl.clientHeight;
  if (availH <= 0) return;
  if (containerEl.scrollHeight <= availH + 1) return;

  let cur = parseFloat(window.getComputedStyle(textEl).fontSize) || 10;
  let guard = 0;
  while (containerEl.scrollHeight > containerEl.clientHeight + 1 && cur > minPx && guard < 32) {
    cur = Math.max(minPx, +(cur - stepPx).toFixed(2));
    textEl.style.fontSize = `${cur}px`;
    if (cur <= 8.2) {
      textEl.style.lineHeight = cur <= 6.8 ? "1.08" : "1.13";
    }
    guard += 1;
  }
}

export function fitCardsInContainer(rootEl) {
  if (!rootEl) return;

  // 1) 전투 손패 카드 (.gothic-card)
  rootEl.querySelectorAll(".gothic-card").forEach((cardEl) => {
    fitSingleLineEl(cardEl.querySelector(".card-name-ribbon"), 6.8, 0.35);
    fitSingleLineEl(cardEl.querySelector(".card-meta-mini"), 5.0, 0.3);
    const body = cardEl.querySelector(".card-body-parchment");
    const p = body && body.querySelector("p");
    if (body && p) fitContainerTextEl(body, p, 5.5, 0.35);
  });

  // 2) 확대 프리뷰 카드 (.zoom-card-frame)
  rootEl.querySelectorAll(".zoom-card-frame").forEach((zoomEl) => {
    fitSingleLineEl(zoomEl.querySelector(".zoom-title-ribbon"), 9.5, 0.4);
    fitSingleLineEl(zoomEl.querySelector(".zoom-meta-sub"), 6.8, 0.35);
    const body = zoomEl.querySelector(".zoom-desc-parchment");
    const p = body && body.querySelector("p");
    if (body && p) fitContainerTextEl(body, p, 8.0, 0.4);
  });

  // 3) 카드 보상 (.gothic-reward-card) & 덱 뷰어 (.gothic-mini-card)
  rootEl.querySelectorAll(".gothic-reward-card").forEach((cEl) => {
    fitSingleLineEl(cEl.querySelector(".reward-name-ribbon"), 8.0, 0.35);
    fitSingleLineEl(cEl.querySelector(".reward-meta-line"), 6.8, 0.35);
    const body = cEl.querySelector(".reward-body-parchment");
    const p = body && body.querySelector("p");
    if (body && p) fitContainerTextEl(body, p, 7.2, 0.35);
  });
  rootEl.querySelectorAll(".gothic-mini-card").forEach((cEl) => {
    fitSingleLineEl(cEl.querySelector(".reward-name-ribbon"), 7.0, 0.35);
    fitSingleLineEl(cEl.querySelector(".card-meta-mini"), 5.2, 0.3);
    const body = cEl.querySelector(".reward-body-parchment");
    const p = body && body.querySelector("p");
    if (body && p) fitContainerTextEl(body, p, 5.8, 0.35);
  });
}
