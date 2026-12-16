/**
 * 교체 가능한 투명 PNG/SVG 스프라이트 & 전투 배경 래퍼
 * - 실제 <img> PNG 렌더링 및 SVG 자동 폴백은 js/ui/combatArt.js에서 통합 처리합니다.
 */
import {
  renderHeroCombatArt,
  renderEnemyCombatArt,
  renderCombatArenaBg
} from "./combatArt.js";

export function renderHeroCombatSprite({ classId, data, profile = null, faceLeft = false }) {
  return renderHeroCombatArt(classId, { faceLeft, data, profile });
}

export function renderEnemyCombatSprite({ enemyId, data, faceRight = false, isBoss = false }) {
  return renderEnemyCombatArt(enemyId, { faceRight, isBoss, data });
}

export function renderArenaBackgroundLayer({ floor = 1, torchPct = 100, data, room = null }) {
  return renderCombatArenaBg(floor, torchPct, data, room);
}
