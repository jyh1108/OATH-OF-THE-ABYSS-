# OATH OF THE ABYSS (v0.26)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.26 주요 업데이트 (전신 측면 다크 판타지 스프라이트 & 교체 가능 PNG/SVG 분리)
- **전신 측면 다크 판타지 스프라이트 (`assets/sprites/heroes/*.svg`, `assets/sprites/enemies/*.svg`):**
  - 플레이어 6직업(우측 측면 자세)과 적 6종(좌측 측면 자세)을 갑옷·무기·망토·접촉 그림자 디테일이 살아있는 투명 배경 전신 일러스트 스프라이트로 전면 교체했습니다.
- **석조 던전 아치 & 횃불 일러스트 배경 (`assets/backgrounds/arena_floor1~3.svg`):**
  - 층별 석조 아치, 철창, 기둥, 벽면 횃불, 원근 석판 바닥 배경을 외부 파일로 분리하고 실시간 횃불 밝기·일렁임 효과를 연동했습니다.
- **무코드 PNG/SVG 교체 지원 (`data/sprites.json`, `js/ui/spriteRenderer.js`):**
  - 투명 배경 `.png` 또는 `.svg` 파일을 `assets/` 폴더에 넣고 `data/sprites.json`의 `src` 경로만 수정하면 기존 카드 UI와 게임 로직을 건드리지 않고 즉시 교체할 수 있습니다.
