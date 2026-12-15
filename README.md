# OATH OF THE ABYSS (v0.29)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.29 주요 업데이트 (10-레이어 장비 외형 합성 · 6단계 등급 재질 필터 · 투명 PNG 장비 아이콘 27종)
- **전투 캐릭터 10-레이어 장비 외형 합성 (`js/ui/heroLayerRenderer.js`, `assets/layers/iron_mercenary/`):**
  - 망토 → 등 뒤 무기(비활성 세트) → 기본 몸통 → 바지 → 신발 → 갑옷 → 장갑 → 머리 → 방패/보조 → 무기 순서로 투명 PNG를 겹쳐 그리며, 레이어가 없는 직업/장비는 기존 한 장 PNG(`assets/heroes/{classId}.png`)로 통째 폴백됩니다.
- **투명 PNG 장비 아이콘 27종 (`assets/icons/`, `js/ui/itemArt.js`, `data/equipment.json`):**
  - 무기·방패 18종 `visualArchetype` 및 방어구·장신구 8종 슬롯 아이콘을 장비칸·가방·창고·대장간에 적용하고, 6단계 등급(초라한·일반·고급·희귀·영웅·전설) 재질·광택 CSS 필터를 통일 적용했습니다.
