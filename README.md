# OATH OF THE ABYSS (v0.65)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.65 주요 업데이트 (직업별 무기 착용 제한 & 가능 직업 표기)
- **전 6직업 무기 착용 제한 (`data/equipment.json`, `js/engine/equipmentStats.js`, `js/state.js`):** 파이터(지팡이·수정구 제외 전부), 도적(단검·한손석궁·레이피어), 성직자(방패·둔기·지팡이), 마법사(수정구·지팡이·단검), 바바리안(도끼·대낫), 레인저(활류·양손석궁) 규칙을 적용했습니다.
- **가능 직업 표기 & 착용 불가 차단 (`paperdollView.js`, `lobbyInventoryView.js`, `inventoryView.js`, `lootView.js`, `lobbyMerchantsView.js`, `gridDragController.js`, `main.js`):** 모든 무기에 가능 직원을 명시하고, 미해당 직업은 장착 버튼/드래그를 차단합니다.
