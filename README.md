# OATH OF THE ABYSS (v0.33)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.33 주요 업데이트 (ModularCharacterRenderer 768×1024 통합 · 180ms 망토 애니메이션 · weapons/icons/)
- **모듈형 캐릭터 렌더러 (`js/characterRenderer.js`, `js/ui/modularCharacterBridge.js`, `assets/character/`):**
  - 768×1024 동일 캔버스·발 중앙 피벗 `(384, 970)` 기준 8슬롯(`head`, `armor`, `pants`, `boots`, `hands`, `cape`, `mainHand`, `offHand`) 실시간 장비 외형 교체를 전투·은신처·캐릭터 선택·인벤토리(`[🧍 외형]` 탭)에 연결했습니다.
  - 망토 `cape_anim` 4프레임을 `180ms` 간격으로 루프 재생하며, `mainHand` + `offHand` 조합은 `resolveWeaponPose()`로 13종 무기 포즈에 자동 매핑됩니다.
- **무기/방패 아이콘 (`assets/character/weapons/icons/`, `js/ui/itemArt.js`):**
  - 인벤토리·장비창·드래그 고스트·상점의 무기/방패 아이콘을 `weapons/icons/*.png`로 전면 연결했습니다.
