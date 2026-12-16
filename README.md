# OATH OF THE ABYSS (v0.45)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.45 주요 업데이트 (전리품 가방 버그 수정 · 미니맵 중앙 정렬 · 머리/바지 아이콘 교체 · 초저발열)
- **전리품 2단 화면 버그 수정 (`js/ui/lootView.js`, `css/loot.css`):** 우측 가방·안전함이 `.tetris-wrap` 안에서 정확히 렌더링되도록 수정했습니다.
- **10×6 미니맵 정중앙 정렬 (`js/ui/mapView.js`, `css/map.css`):** 1줄 헤더 + 정중앙 10×6 그리드 + 1줄 범례로 정돈했습니다.
- **머리/바지 아이콘 교체 (`assets/icons/head_*.png`, `legs_*.png`):** 얼굴이 있던 사슬코이프·천두건·가죽투구를 빈 후드/투구로, 바지 4종을 재질별 바지 형태로 교체했습니다.
- **초저발열 최적화 (`atmosphereCanvas.js`, `css/cards.css`, `css/map.css`, `css/fx.css`):** 배경 유휴 0fps 전환 및 풀스크린 `mix-blend-mode`/무한 `filter` 애니메이션을 전면 제거했습니다.
