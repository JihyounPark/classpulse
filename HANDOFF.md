# ClassPulse — 최신 인계 (2026-12-22)

- 제품 기준: main `47e5e0e`; 교수자 Sites v22(소유자 전용), 학생 v3(공개). 기존 문제·정답 및 서울 DB 유지. 적용 완료 migration(인증/문항/정답/그룹/투표/방/poll_attempts) 재적용·계정 재등록 금지.
- 최근 제품 변경: src/features/poll, tests, supabase/migrations — 입장자 중복 제거, 마감 후 분포·정답 분리 공개, 재응시 비교. 기존 `npm run check` 통과(단위 4, E2E 10), 원격 RLS/호출 권한 확인. 실제 다기기·부하 미검증.
- **다음 목표 하나:** Pages 설정 권한 확보 및 학생 배포 확인. 기존 실기기·스크린 검증은 미완료. 학생 Pages 공개 및 자동 배포 승인됨. Pages API 403, 운영 변수 미확인.
- 승인: AGENTS.md 기준. 학생 투표 사이트 및 투표 전용 API 외 공개 확대·데이터 삭제/손상 위험·비용 발생 전 승인. 교수자 사이트 소유자 전용 및 운영비 월 0원 유지. 모바일 URL은 코드 블록으로만 제공.
- 남은 위험: 실수업 전 개인정보·저작권·출처 등 AGENTS.md의 법적 위험 점검, 학교 규정/고지/보유·파기·국외 이전, 무료 한도·150명 부하·실기기·복구 및 TEST_PLAN 필수 게이트. PROGRESS는 세부 상태, Git/PR은 변경 이력.
- 2026-12-22 사용량 최적화: 문서와 검사 설정만 변경. 제품·DB·Sites 변경 없음. 최적화 PR의 실제 CI 결과/병합 상태는 GitHub에서 확인.
- main 894d705 기반 work 로컬 패치. package.json, .gitignore, playwright.pages.config.ts, tests/pages, README 및 진행 기록 변경. 학생 전용 dist-pages만 생성. 신규 라이브러리·자료·운영 데이터 처리 변경 없음. 출처 변경 시 투표 ID 분리 위험 및 복구 절차는 README 참조.
- 클라우드에서 CI=true CHROMIUM_PATH=/usr/bin/chromium npm run check 통과(단위 4, 기존 E2E 10, Pages 2). 브라우저 CDN 403으로 시스템 Chromium 사용. 원격 Actions 미실행, PR·병합·배포·DB 변경 없음.
