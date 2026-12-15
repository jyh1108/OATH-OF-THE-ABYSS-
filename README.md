# OATH OF THE ABYSS (v0.30)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.30 주요 업데이트 (최종 레이어·아이콘 팩 111종 · 천/가죽/사슬 15종 · 망토 4색 · 무기 3종)
- **최종 팩 에셋 111종 적용 (`assets/layers/iron_mercenary/` 65장, `assets/icons/` 46장):**
  - 무기 18종(활성+등 뒤), 판금, 천/가죽/사슬 15종, 망토 4색(몸 뒤 + 어깨 드레이프 2장) 레이어 및 46종 아이콘 원본 파일명 그대로 통합.
- **정밀 12단계 레이어 합성 (`js/ui/heroLayerRenderer.js`):**
  - `cloak → back_weapon/back_offhand → base → legs → feet → chest → cloak_front → hands → head → offhand → weapon` 순서로 합성하며, 6단계 등급 재질 필터를 유지합니다.
- **신규 아이템 22종 (`data/equipment.json`):**
  - 천/가죽/사슬 방어구 15종 + 천 망토 4색(검정/파랑/버건디/초록) + 빠진 무기 3종(생존활 · 곡궁 · 한손검) 추가 및 상점·드롭 풀 편입.
