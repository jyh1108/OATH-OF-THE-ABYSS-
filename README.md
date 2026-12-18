# OATH OF THE ABYSS (v0.77)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.77 주요 업데이트 (파이터 Canvas 2D 스프라이트 VFX 패치 1탄 통합)
- **Canvas 2D VFX 렌더러 & 파이터 30종 카드 연출 (`js/vfxRenderer.js`, `assets/vfx/vfx_config.json`, `assets/vfx/fighter/*.png`):** 철갑 용병(파이터) 전 30종 카드(일반 25종 + 고유 5종)에 8종 고화질 스프라이트·파티클·충격파 링·카메라 흔들림·비네팅·화면 섬광을 통합 적용했습니다.
- **전투 엔진 동기화 (`js/ui/combatFx.js`, `js/ui/combatView.js`, `js/engine/combat.js`, `js/main.js`):** 캐릭터 발밑 피벗 및 화면 크기 자동 스케일 보정, `onHit` 타격음·팝업 동기화, 추후 타 직업 VFX 패치 병합(`registerAdditionalVfxPatch`) 구조를 구축했습니다.
