# OATH OF THE ABYSS (v0.74.1)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.74.1 긴급 핫픽스 (캐릭터 생성·로비 진입 멈춤 수정)
- `state.js`, `lobbyView.js`, `lobbyRightPanel.js`, `paperdollView.js`, `inventoryView.js`의 누락된 ES 모듈 import를 전수 검사·복구해 캐릭터 생성·입장 및 로비/인벤토리 전환이 정상 작동하도록 수정했습니다.
