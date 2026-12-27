# OATH OF THE ABYSS (v1.19)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.19 주요 업데이트
- **전투 퀵 포션 벨트 전용 & 소진 시 자동 장착 (`js/engine/combat.js`, `js/engine/dungeon.js`, `js/main.js`):** 전투 상단에는 3번 벨트에 장착된 물약·횃불 기름만 표시되며, 마지막 1개를 다 쓰면 인벤토리(가방→안전함)에서 자동으로 3번 벨트에 보충 장착됩니다.
- **던전 떠돌이 상인 2배 새로고침 & 던전 골드 전용 (`js/main.js`, `js/ui/cardRewardModal.js`, `js/ui/modalView.js`):** 던전 상점은 탐험 중 번 골드로만 거래되며, 사용할 때마다 비용이 2배씩(15G→30G→60G…) 오르는 카드 새로고침을 추가했습니다.
- **상점 · 벨트 아이콘 전면 PNG화 (`assets/icons/*.png`, `js/ui/paperdollView.js`, `css/cardReward.css`, `css/cards.css`, `css/inventory.css`):** 카드 제거·전술 훈련·새로고침·상인 마크 4종 신규 투명 PNG와 물약·기름·골드 PNG를 전면 적용했습니다.
