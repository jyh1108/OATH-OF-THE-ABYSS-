# OATH OF THE ABYSS (v0.67)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.67 주요 업데이트 (이미지 로딩 고속화 · 확대 카드 글자 겹침 수정 · 일러스트 가림 제거)
- **이미지 경량화 & 우선순위 프리로드 (`assets/cards/`, `assets/backgrounds/`, `combatArt.js`, `dungeonSceneArt.js`, `main.js`):** 카드 78종·배경 16종 용량을 약 70% 절감하고 동시 제한 우선순위 큐로 로딩 지연과 깜빡임을 개선했습니다.
- **카드 UI 가독성 정비 (`combatView.js`, `cardInteraction.js`, `cardRewardModal.js`, `css/cards.css`):** 일러스트 위 배지를 제거하고 설명 상단에 작은 사거리 + `(공명)` 표기로 변경했으며, 확대 카드 텍스트 겹침을 완전히 해소했습니다.
