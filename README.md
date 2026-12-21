# OATH OF THE ABYSS (v1.03 Hotfix)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.03 긴급 핫픽스
- **전투 진입 크래시 수정 (`js/engine/combat.js`, `js/main.js`):** `CombatSession` 생성자에서 `this.player` 생성 전 속성 대입으로 발생하던 `TypeError`를 제거하고 `startPlayerTurn()`으로 이동해 던전 이동 및 몬스터 조우를 정상화했습니다.
- **전 6직업 97종 카드 일러스트 매핑 통합 복구 (`js/ui/combatArt.js`):** `v1.02`에서 누락되었던 레인저(16종)·바바리안(16종)을 포함해 전 6직업 확장 카드 97종의 전용 일러스트 매핑을 100% 복구했습니다.
