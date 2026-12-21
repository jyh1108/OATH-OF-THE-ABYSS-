# OATH OF THE ABYSS (v1.05)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.05 주요 업데이트
- **할인·카운터·양손석궁 버그 수정 (`js/engine/combat.js`):** 방어·치유 이중 계산, 심연 관통포 비관련 카드 누적, 양손석궁 다단 타격 +3 중첩, 혈월참 광역 흡혈 다중 누적을 모두 수정했습니다.
- **무기 공명 직업 제한 (`js/engine/equipmentStats.js`):** 레이피어·단검 결투를 포함한 모든 직업 전용 공명이 해당 직업에서만 활성화됩니다.
- **옛 로비 출정 퍽 제거 (`lobbyComingSoonView.js`, `lobbyRightPanel.js`, `dungeon.js`, `state.js`, `main.js`, `combat.js`):** 옛 출정 퍽 선택 UI 및 레거시 판정을 완전 제거하고 Lv.1~30 퍽 트리로 일원화했습니다.
