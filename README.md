# CRYPT EXTRACTION (다크 판타지 덱빌딩 프로토타입 v0.1)

GitHub Pages에 그대로 업로드하면 별도 빌드 없이 바로 실행되는 순수 HTML/CSS/ES Modules 기반 프로토타입입니다.

## 폴더 구조 (역할별 분리)

- `index.html` — 메인 진입점
- `css/`
  - `theme.css` — 다크 판타지 컬러 테마 및 공통 버튼
  - `layout.css` — 로비, 던전 탐색, 모달 레이아웃
  - `cards.css` — 5칸 횡스크롤 전투장 및 카드 UI
- `data/` — 밸런스/콘텐츠 JSON 테이블 (추후 서버 DB 연동 대비)
  - `cards.json`, `equipment.json`, `skills.json`, `perks.json`, `enemies.json`
- `js/`
  - `main.js` — 앱 초기화 및 화면 라우팅
  - `state.js` — 플레이어 프로필, 창고, localStorage 저장
  - `dataLoader.js` — JSON 데이터 로더
  - `engine/` — 게임 규칙 로직 (`unit.js`, `deck.js`, `combat.js`, `dungeon.js`)
  - `ui/` — 화면 렌더링 (`lobbyView.js`, `dungeonView.js`, `combatView.js`, `modalView.js`)

## GitHub Pages 배포 방법

1. GitHub 저장소 생성 (Public 권장)
2. 이 폴더 안의 파일/폴더를 저장소 최상위(root)에 업로드
3. 저장소 상단 `Settings` → 좌측 `Pages` → Source를 `Deploy from a branch`, Branch를 `main` / `/ (root)` 선택 후 `Save`
4. 약 1~2분 뒤 `https://<본인아이디>.github.io/<저장소이름>/` 주소로 접속해 플레이!

