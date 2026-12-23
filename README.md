# OATH OF THE ABYSS (v1.10)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.10 주요 업데이트
- **카드 조준 시 정확한 예상 피해 표시 (`js/engine/combat.js`, `js/ui/cardInteraction.js`, `css/cards.css`):** 적에게 공격 카드를 조준하면 갑주/항마·방어도·공명·연타를 모두 반영한 정확한 예상 피해와 처치 여부를 실시간으로 보여줍니다.
- **떠돌이 상인 실제 고딕 카드 진열 (`js/ui/cardRewardModal.js`, `js/ui/modalView.js`, `js/main.js`, `css/cardReward.css`):** 상점 카드 3장을 실제 수집 카드 형태와 하단 골드 구매 버튼으로 한눈에 볼 수 있게 개편했습니다.
- **버리기 → 전리품칸 이동 (`js/main.js`, `js/ui/lootView.js`, `js/ui/inventoryView.js`):** 전리품 화면 및 던전 인벤토리에서 아이템을 버려도 삭제되지 않고 전리품칸으로 안전하게 이동해 언제든 다시 주울 수 있습니다.
