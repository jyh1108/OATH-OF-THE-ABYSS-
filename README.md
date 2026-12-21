# OATH OF THE ABYSS (v1.08)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.08 주요 업데이트
- **플레이어 실시간 무기 스윙 모션 & 50ms 히트스톱 (`characterRenderer.js`, `modularCharacterBridge.js`, `combatFx.js`, `css/cards.css`):** 무기 레이어 독립 회전·궤적(검·단검·둔기·활/석궁·지팡이/수정구)과 전신 돌진·기울임, 타격 순간 50ms 히트스톱을 구현했습니다.
- **몬스터 공격 포즈 PNG 스왑 & 보스 2페이즈 필살 포즈 (`assets/enemies/*_attack/special.png`, `sprites.json`, `combatArt.js`, `combat.js`, `combatView.js`, `combatFx.js`):** 1층 보스 3종의 공격·필살 포즈 6종을 추가하고, 포즈 PNG가 없는 몬스터는 대기 PNG + 돌진/기울임으로 안전 폴백 처리했습니다.
