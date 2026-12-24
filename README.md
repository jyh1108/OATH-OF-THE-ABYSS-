# OATH OF THE ABYSS (v1.15)

다크 판타지 익스트랙션 로그라이크 덱빌딩 웹 프로토타입입니다.
전체 버전별 변경 이력은 **`PATCH_NOTES.md`** 및 인게임 상단 바의 **`📜 패치노트`** 버튼에서 확인할 수 있습니다.

## v1.15 주요 업데이트
- **은신처 창고 2·3번 탭 해금 (`js/state.js`, `js/ui/lobbyInventoryView.js`, `js/ui/lobbyMerchantsView.js`, `js/ui/gridDragController.js`, `css/inventory.css`):** 창고 2번(1,500G)과 3번(3,500G)을 해금해 최대 450칸(150칸×3)까지 확장하고, 탭 간 드래그 이동 및 자동정리를 지원합니다.
- **빈 창고 탭 자동 분산 보관 (`js/engine/dungeon.js`, `js/main.js`, `js/ui/lobbyHideoutView.js`, `js/ui/lobbyRightPanel.js`):** 탈출·구매·제작 아이템이 창고 1이 가득 차면 해금된 창고 2·3번 탭으로 자동 분산 저장됩니다.
