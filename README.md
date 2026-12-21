# OATH OF THE ABYSS (v1.07)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.07 주요 업데이트
- **1층 신규 보스 3종 + 투명 PNG 원화 (`assets/enemies/zombie_king.png`, `skeleton_knight.png`, `banshee.png`, `data/enemies.json`, `data/sprites.json`, `mapGenerator.js`, `main.js`):** 1층 보스방에 좀비왕 · 스켈레톤 나이트 · 벤시 중 1마리가 단독 랜덤 출현하며, 각 보스마다 8종의 고난도 패턴과 HP 50% 2페이즈 각성을 갖추었습니다.
- **하드코어 보스 전투 엔진 (`js/engine/combat.js`):** 가변 보스 AI, 다단 연타, 적 방어 관통, 흡혈·재생·가시·힘 누적, 플레이어 중독·출혈·약화·행동력 약탈·횃불 소멸 기믹을 전면 구현했습니다.
