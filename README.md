# OATH OF THE ABYSS (v0.79)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.79 주요 업데이트 (도적 Canvas 2D 스프라이트 VFX 패치 2탄 통합)
- **도적 28종 전 카드 Canvas VFX (`js/vfxRenderer.js` v1.1, `assets/vfx/vfx_config.json`, `assets/vfx/rogue/*.png`):** 파이터 30종에 이어 그림자 약탈자 28종(일반 23종 + 고유 5종)과 8종 전용 스프라이트를 병합 적용해 총 58종 카드에 Canvas 2D VFX가 작동합니다.
- **자가 이동 피벗 보정 (`js/ui/combatFx.js`):** 회피 구르기·연막 탄환 등 자가 후퇴 카드의 방어·연막 이펙트가 이동 후 캐릭터 위치에 정확히 맞춰지도록 개선했습니다.
