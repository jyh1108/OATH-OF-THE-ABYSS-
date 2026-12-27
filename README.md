# OATH OF THE ABYSS (v1.20)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.20 주요 업데이트
- **모닥불 선택지 (`js/main.js`, `js/ui/modalView.js`, `js/ui/cardRewardModal.js`, `css/cardReward.css`):** 모닥불 방 진입 시 휴식(최대 체력 30% 회복) 또는 탐험 덱 카드 1장 강화 중 하나를 선택하며, 선택 완료 시 모닥불이 사용 완료 처리됩니다.
- **탐험 한정 카드 강화 & 전체 265종 `upgradedValues` (`data/cards.json`, `js/engine/deck.js`, `js/engine/dungeon.js`, `js/engine/combat.js`, `js/ui/combatView.js`, `js/ui/cardInteraction.js`, `css/cards.css`):** 원본 덱을 건드리지 않고 탐험 중 카드 인스턴스 1장만 `+` 강화되며, 전투 손패·더미·확대 미리보기·덱 보기 전역에 강화 수치와 에메랄드-골드 프레임이 적용됩니다.
