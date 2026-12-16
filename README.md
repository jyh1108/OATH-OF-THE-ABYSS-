# OATH OF THE ABYSS (v0.54)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.54 주요 업데이트 (2:3 세로형 카드/확대 카드 · 카드 드래그 무렉 · 머리 위 방어도/버프 · 기본 장비 복구/해제 · 전리품 상세정보 바깥 클릭 닫기)
- **2:3 정통 세로형 카드 & 확대 카드 (`js/ui/cardInteraction.js`, `css/cards.css`):** 손패 카드와 확대 카드를 명시적 2:3 세로 비율로 키웠습니다.
- **카드 드래그 렉 제거 (`js/ui/cardInteraction.js`, `css/cards.css`):** 드래그 좌표 1회 캐싱, rAF 병합, GPU `translate3d`, 블러/그림자 제거로 모바일 카드 드래그 렉을 없앴습니다.
- **머리 위 버프·방어도 통합 (`js/ui/combatView.js`, `css/cards.css`):** 방어도(🛡️)까지 캐릭터 머리 위 클릭형 기하학 도형으로 통합했습니다.
- **기본 무기/방패 복구 및 해제 (`js/engine/dungeon.js`, `js/state.js`, `js/ui/lobbyInventoryView.js`):** 사망·재생성 시 항상 기본 무기+방패가 착용되며 로비에서 자유롭게 선택·해제할 수 있습니다.
- **전리품/인벤토리 상세정보 바깥 클릭 닫기 (`js/ui/lootView.js`, `js/ui/inventoryView.js`, `js/ui/lobbyInventoryView.js`):** 상세정보창 바깥 아무 곳이나 누르면 즉시 닫힙니다.
