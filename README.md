# OATH OF THE ABYSS (v0.32)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.32 주요 업데이트 (6직업 × 남/여 전용 base 캐릭터 12종 적용)
- **6직업 × 남/여 전용 base 캐릭터 (`assets/layers/classes/{classId}_{gender}.png` 12장):**
  - 6직업(`iron_mercenary`, `shadow_raider`, `sanctum_inquisitor`, `abyss_runecaster`, `abyss_hunter`, `blood_oathbound`) 각각의 `_male` / `_female` 1024×1024 투명 PNG(발바닥 `y=960`)를 적용했습니다.
  - 캐릭터 선택에서 직업과 성별을 고르면 해당 base 위에 `anime_male` / `anime_female` 장비·옷·무기 레이어가 기존 순서(`망토 → 등 무기 → base → 바지 → 신발 → 갑옷 → 장갑 → 머리 → 보조무기 → 주무기`) 그대로 얹혀집니다.
  - 빈 슬롯은 해당 레이어만 생략해 선택한 직업 base가 그대로 보이며, 기존 `iron_mercenary` 레이어와 게임 로직은 그대로 유지합니다.
