# ClassPulse 인수인계 · 2026-12-21
- P0-02 변경 요청. UI_UX 마지막 절을 우선한다. 교수자 첫 화면은 단순 투표 문제 출제·목록·미리보기다. 이전 LMS형 구성은 조교 데모에만 남겼다. 다음 목표는 교수자의 모바일 출제 흐름 검토다. 요청 범위 밖의 수업 운영·학생 기능으로 확장하지 않는다.
- feat/question-workspace는 열린 PR #3 feat/p0-02 7196ea1 기반이다. 착수 시 #1~3 미병합. git status -sb, git log -1, gh pr list로 재개 상태 확인.
- src/main.tsx, features/teacher/Questions.tsx·questionStore.ts, styles, tests/e2e 참조. 단일 선택, 단원은 선택, 등록분만 현재 브라우저 localStorage 유지. 로그아웃은 데모 종료다. 실제 계정·DB·투표 연동 없음. 예시만 사용한다.
- 기존 소유자 전용 Sites 검토본 v3에 반영했다. 공개 배포 승인 없음. Sites 계정별 과금 조건은 미확인.
- CHROMIUM_PATH=/usr/bin/chromium npm run check 통과. 타입·lint·빌드, Vitest 6, Playwright 7 (360/1280px 및 저장 차단 포함). 실제 휴대폰 새 버전 미확인.
