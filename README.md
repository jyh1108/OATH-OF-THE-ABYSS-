# OATH OF THE ABYSS (v0.38)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.38 주요 업데이트 (레이피어·수정구 v4.0 적용 · 전 부위 전설 드롭 · 장검/단검 정리)
- **레이피어 & 수정구 v4.0 (`assets/character/`, `js/characterRenderer.js`, `js/ui/modularCharacterBridge.js`, `js/ui/itemArt.js`):**
  - 신규 포즈 4종(`rapier_right`, `rapier_buckler`, `rapier_orb`, `orb_right` × 4재질 = 16장)과 전용 아이콘(`rapier.png`, `crystal_orb.png`)을 적용하고 일반 `레이피어`를 추가했습니다.
- **모든 부위 전설 드롭 & 동적 등급 스케일링 (`js/engine/dungeon.js`, `js/engine/equipmentStats.js`):**
  - 모든 부위와 모든 재질/무기 종류가 일반~전설까지 드롭될 수 있으며, 드롭 등급에 맞춰 고정 스탯·가치·랜덤 옵션이 자동 스케일링됩니다.
- **명칭 및 보조 단검 정리 (`data/equipment.json`, `data/classes.json`, `data/hideout.json`):**
  - `대검` → `장검`, `스틸레토` → `단검`으로 이름을 단순화하고 중복 보조 단검(`off_bear_trap_kit`)을 삭제해 보조 단검을 1종으로 통합했습니다.
