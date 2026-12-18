# OATH OF THE ABYSS (v0.75)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v0.75 주요 업데이트 (신의 은총 1턴 지속 · 카드 글자 잘림 방지 자동 피팅)
- **신의 은총 1턴 지속 (`data/cards.json`, `js/engine/unit.js`, `js/engine/combat.js`, `js/ui/combatView.js`):** 성역의 심판관 고유 카드 `신의 은총`이 피격 1회가 아닌 이번 적 턴의 모든 공격 피해를 50% 반감하도록 개편했습니다.
- **카드 텍스트 최소 축소 자동 피팅 (`js/ui/cardTextFit.js`, `js/ui/combatView.js`, `js/ui/cardInteraction.js`, `js/ui/cardRewardModal.js`, `css/cards.css`):** 글자가 영역을 넘칠 때만 최소한으로 축소해 손패·확대·보상·덱 뷰어 어디서도 말줄임표 잘림 없이 최대한 크게 보이도록 개선했습니다.
