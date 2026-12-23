# ClassPulse 최신 인계

- 세션 종료 시 검증된 변경을 묶어 통합한다. 코드 보류 시에도 최신 인계와 합의된 지침은 main에 반영하고 원격에서 재확인한다. 51d4bde(handoff/tab-icon-batch)의 절약 원칙은 AGENTS.md에 반영했다. 해당 브랜치 전체를 병합하지 않는다.
- 다음 목표는 [PR #14](https://github.com/JihyounPark/classpulse/pull/14)의 탭 아이콘 검사 실패 원인 확인이다. fix/tab-icon 56de1bb에 교수자·학생·강의실 아이콘과 테스트가 있다. 미병합·미배포. git fetch origin fix/tab-icon 후 git diff origin/main...FETCH_HEAD로 대조한다. [검사](https://github.com/JihyounPark/classpulse/actions/runs/51259901550)에서 npm run check 실패, 상세 로그 접근 제한으로 원인 미확인.

- 2026-12-23 · PR #13 · main 6e1a93b. R06·R18~22 일부. 문항 생성, 학생 투표, 통계/강의실, 시뮬레이션, SQL 및 테스트 변경. PROGRESS 참조.
- 가상 DB 및 Chromium 검사에서 주관식 제출·가림·팝업과 척도 생성·파이 전환 확인. 실기기·서버 부하 미검증. 서울 개발 DB 메타데이터 대조 완료. 사용자 승인 후 서울 DB에 responses(20261223053624) 적용 및 권한 확인 완료. 재적용 금지. Pages 배포 및 두 HTML 게시 대조 성공(작업 51258555194).
- 후속 검증은 배포된 Pages에서 서울 DB와 연동한 가상 문항 흐름을 확인하는 것이다. 기존 migration 재적용·계정 재등록 금지. main 앱 변경 시 Pages 자동 배포, 교수자 관리 기능은 승인 교수자 전용, 기존 Sites는 복구용이다. 모바일 주소는 코드 블록으로만 제공한다.
- 실수업 전 주관식 원문 개인정보·권리·학교 규정·고지·보유와 파기·국외 이전·같은 출처 앱 신뢰 범위·무료 한도·150명 부하 및 TEST_PLAN 확인. 실제 자료 기록 금지. 단어 숨김은 진행 화면 내 임시 처리다.
