# OATH OF THE ABYSS (v0.56)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.56 주요 업데이트 (1층 이동 방향별 배경 11종 적용 & 횃불 오버레이 최적화)
- **1층 이동 방향별 배경 11종 (`assets/backgrounds/`, `js/ui/dungeonSceneArt.js`, `css/map.css`):** 1·2·3·4방향 전체 15개 통로 조합을 11장의 1600×900 이미지(+서쪽 대칭 배경만 `scaleX(-1)`)로 표시하며 `object-fit: cover; object-position: center 55%`로 남쪽 돌길까지 자연스럽게 보여줍니다.
- **횃불 어둠 오버레이 & 중앙 오브젝트 유지 (`js/ui/dungeonSceneArt.js`):** 횃불 100%(0.10) ~ 0%(0.70) 어둠 장막 + `radialGradient` 조명과 포털·상자·모닥불 등 중앙 오브젝트를 유지했으며, 2·3층 이동 SVG와 전투 배경 5종은 그대로 유지됩니다.
