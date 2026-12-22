# OATH OF THE ABYSS (v1.09)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.09 주요 업데이트
- **플레이어 무기 스윙 확대 (`modularCharacterBridge.js`, `css/cards.css`):** 무기 회전 각도·궤적 호·전신 돌진/기울임을 대폭 강화했습니다.
- **파이터 `갈고리 당기기` 원거리 오작동 수정 (`js/engine/combat.js`):** 2~3칸 근접·장병기·끌어당김 카드에서 화살/볼트가 나가던 버그를 수정했습니다.
- **3번 벨트 등급별 포션/횃불 기름 장착 & 10종 전용 아이콘 (`assets/icons/loot_potion*.png`, `loot_torch_oil*.png`, `data/equipment.json`, `paperdollView.js`, `lobbyInventoryView.js`, `inventoryView.js`, `gridDragController.js`, `lobbyMerchantsView.js`, `combat.js`, `combatView.js`, `dungeon.js`, `state.js`, `main.js`):** 일반~전설 5등급 물약·횃불 기름과 벨트 3번 드래그/클릭 장착 및 등급별 아이콘 자동 교체를 구현했습니다.
