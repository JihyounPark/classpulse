# ClassPulse 인수인계 · 2026-12-21
- P0-02 완료. 다음 목표는 PHASE0_PLAN P0-03 학생 닉네임·대기·7종 문제 입력 UI다. src/main.tsx의 #/join부터 연결한다.
- feat/p0-02는 PR #2 feat/p0-01 50bd4f3 기반이다. 착수 시 #1·#2 미병합. git status -sb, git log -1과 GitHub PR 기준 브랜치를 확인한다.
- src/features/teacher, demo/classes, main, styles에 교수자·조교 데모 추가. 권한·응답 인원·저장 실패는 예시이며 실제 인증·서버 저장·다기기 연동 없음.
- CHROMIUM_PATH=/usr/bin/chromium npm run check 통과. tests/e2e/dashboard.spec.ts 포함 360/1280px 4개, 단위 6개. 종료된 Vite 프로세스의 잠금 오인 방지를 위해 Playwright 전용 --bypass-lock 사용, --strictPort 유지.
- 교수자 승인 범위는 Phase 0 가상 UI 및 소유자 전용 Sites 검토다. 사용자가 첫 Sites 버전 모바일 접속 성공 확인. GitHub Pages 공개 배포·운영 DB 접근은 승인 전 금지. Sites 빌드만 --base / 사용. 추가 과금 조건 미확인, 결제 설정 없음.
- Sites 비공개 v2 배포 성공. 새 버전 실제 휴대폰 확인은 미실시.
