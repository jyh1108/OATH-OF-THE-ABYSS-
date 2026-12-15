# OATH OF THE ABYSS (v0.34)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.34 주요 업데이트 (인벤토리 외형 탭 제거 · 모듈형 캐릭터 렌더러 유지)
- **인벤토리 2탭 구조 복원 (`paperdollView.js`, `lobbyInventoryView.js`, `inventoryView.js`, `gridDragController.js`):**
  - 인벤토리 좌측 패널에서 `[🧍 외형]` 탭을 제거하고 기존 `[🛡️ 착용 장비] ↔ [📊 상세보기]` 구조를 유지합니다.
- **모듈형 캐릭터 렌더러 & 무기 아이콘 유지 (`js/characterRenderer.js`, `assets/character/`, `js/ui/itemArt.js`):**
  - 전투 화면·은신처 중앙 무대·캐릭터 선택의 `ModularCharacterRenderer`(768×1024, 피벗 384,970, 180ms `cape_anim` 4프레임 루프, `resolveWeaponPose()`) 실시간 외형 교체와 `weapons/icons/` PNG 아이콘은 그대로 적용됩니다.
