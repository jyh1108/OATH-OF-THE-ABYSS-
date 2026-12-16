# OATH OF THE ABYSS (v0.44)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.44 주요 업데이트 (조우율 상향 · 2번째 칸 시작 · 2단 전리품+가방 · 한눈에 10×6 미니맵 · 렉/발열 최적화)
- **몬스터 조우율 대폭 상향 & 6칸 전투 배치 (`mapGenerator.js`, `combat.js`, `combatView.js`):** 전체 열린 방의 70% 이상 몬스터 조우, 플레이어 2번째 칸 고정 시작 + 상대 항상 최소 1칸 이상 떨어져서 시작.
- **2단 분할 전리품 + 실시간 인벤토리 (`lootView.js`, `css/loot.css`):** 설명을 없앤 컴팩트 전리품(왼쪽)과 실시간 10×5 가방·2×2 안전함(오른쪽) 동시 표시.
- **한눈에 보는 10×6 미니맵 (`css/map.css`):** 10×6 맵 크기 유지, 스크롤 없이 한 화면에 전체 표시되도록 축소.
- **장비창 드래그 렉 제거 & 발열 대폭 개선 (`gridDragController.js`, `atmosphereCanvas.js`, `modularCharacterBridge.js`):** 드롭 Rect 캐싱·Diff 하이라이트·GPU translate3d, `shadowBlur`·`backdrop-filter` 제거, 20fps 배경 + 180ms 망토 타이머 + 정적 몸통 캐싱.
