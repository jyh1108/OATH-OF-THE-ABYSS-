# OATH OF THE ABYSS (v1.04)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.04 주요 업데이트
- **파이터 무기 착용 제한 정비 (`data/equipment.json`, `js/engine/equipmentStats.js`, `js/state.js`):** 파이터는 검류·할버드·둔기·방패만 착용 가능하도록 정리했습니다.
- **장비 ↔ 덱 카드 완전 분리 (`js/state.js`, `js/main.js`):** 무기 스왑·장비 교체 시 덱이 바뀌지 않고 직업 고정 기본 덱을 유지합니다.
- **4단계 카드 등급 & 보석·테두리·오라 통일 (`data/cards.json`, `cardRewards.js`, `combatArt.js`, `cardRewardModal.js`, `css/cards.css`, `css/cardReward.css`):** 일반(흰) · 희귀(파랑) · 영웅(보라) · 전설(황금/주황) + 고유(백금 프리즘)로 장비와 100% 통일하고 등급별 외곽 꾸밈을 강화했습니다.
