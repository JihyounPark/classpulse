# ClassPulse · 2026-12-22

**세션 공통 규칙** 시작할 때 git fetch origin main 후 최신 origin/main의 AGENTS.md, SESSION_START.md, HANDOFF.md, PROGRESS.md를 확인한다. 마감할 때 세션 작업 전체와 인계를 GitHub main에 통합하고 로컬 main과 원격 커밋이 일치하는지 확인한다.
- 매 세션 SESSION_START.md를 먼저 읽고 종료 의사 표현 시 새 문구로 교체한다. 세부 절차는 AGENTS.md 참조.
- 상시 필수 (다음 인계에도 유지) — AGENTS.md의 공개 서비스 법적 위험 점검에 따라 변경 전·공개 전 저작권, 이용허락, 출처 표기, 개인정보 보호와 기타 법적 위험을 확인하고 기록한다. 실사용 전 Supabase 인증·로그와 학생 정보의 처리 근거, 국외 이전, 고지·파기 및 학교 규정 확인 필요.
- 이후 세션부터 AGENTS.md의 프로젝트 승인 기준 적용. 과거 개별 승인 기록은 반복 승인 요건이 아니다.
- 최신 교수자 v22 소유자 전용, 학생 v3 유지. 서울 poll_attempts 적용 완료, 재적용 금지. src/features/poll, tests, supabase/migrations 변경. npm run check 통과. 다음 목표는 실제 휴대폰과 별도 스크린에서 입장 수→마감→통계 공개→재응시 비교 검증. 자동 넘기기는 중간 문제를 즉시 넘기므로 토론은 수동 진행 사용.
- 교수자 v21 소유자 전용 배포. HostPoll.tsx, RunOrder.tsx 및 live.spec.ts 변경. 미리보기와 출제 선택 분리, 문제당 시간 명시. 학생 v3 유지.
- 교수자 v20 소유자 전용 배포. Groups.tsx, Questions.tsx, main.css 및 questions.spec.ts 변경. 문제 내기 제목과 작은 버튼 배치 검증. 학생 사이트 v3 유지.
- 교수자 v19 소유자 전용, 학생 v3 공개. 서울 poll_rooms 적용 완료. src/features/poll, Questions.tsx, student.tsx, main.css, package 및 QR 고지, tests 변경. 사전 링크·코드·QR과 그룹 순서 및 자동 진행 검증. 다음 목표는 실제 휴대폰·스크린 연결 확인.
- main 통합 기준은 work 1bb12a7. PR #1~5의 변경 포함. 이후 로컬 중간 이력은 비공개로 유지. npm run check 통과. 다음 목표는 실기기에서 QR 접속과 그룹 진행 확인. 실제 수업 부하 미검증.
- 서울 DB 인증·정답·수정·그룹·투표·poll_rooms 적용 완료. 재적용 및 계정 재등록 금지. 실제 문항 유지. 학생 사이트와 투표 API 외 공개 확대·파괴적 작업·비용 발생 전 승인. 월 0원, 모바일 URL은 코드 블록으로만 제공.
