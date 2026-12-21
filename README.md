# OATH OF THE ABYSS (v1.06)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.06 주요 업데이트
- **1층 신규 몬스터 5종 + 투명 PNG 원화 (`assets/enemies/*.png`, `data/enemies.json`, `data/sprites.json`, `mapGenerator.js`, `combatArt.js`):** 역병 지하쥐·해골 방패병·폐허의 이단 사제·동굴 흡혈박쥐(일반 4종)와 타락한 예배당 기사(정예 1종) 및 전용 투명 PNG 스프라이트를 추가했습니다.
- **PvE 플레이어 확정 선공 (`js/engine/combat.js`, `js/ui/paperdollView.js`):** PvE 전투에서는 신속과 무관하게 항상 플레이어가 먼저 공격하며, 신속 스탯은 도망 성공률과 PvP 선공 판정에 그대로 반영됩니다.
