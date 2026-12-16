# OATH OF THE ABYSS (v0.49)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.49 주요 업데이트 (1층 전투 배경 5종 좌표 고정 · 전투 레이아웃 정비 · 창고 기본 장비 제거)
- **1층 전투 배경 5종 & 좌표 해시 고정 (`assets/backgrounds/`, `data/sprites.json`, `js/ui/combatArt.js`, `js/ui/combatView.js`):** `backgrounds["1"]`을 5종 목록으로 개편하고, 현재 방 좌표 `floor:r:c`를 결정론적으로 해시해 리렌더·재진입 시에도 같은 방에서는 항상 같은 배경을 표시합니다. (2·3층 유지)
- **전투 레이아웃 정비 (`css/cards.css`, `js/ui/combatArt.js`, `js/ui/combatView.js`):** 배경 `object-fit: cover; object-position: center`, 캐릭터·적 크기 확대 및 대비 헤일로, 모바일 가로 화면 카드 비용·이름·설명 무잘림을 적용했습니다.
- **창고 기본 장비 제거 (`data/classes.json`, `js/state.js`):** 6직업의 기본 골드·재료는 유지하고 `startingStash` 여분 장비만 모두 비웠습니다.
