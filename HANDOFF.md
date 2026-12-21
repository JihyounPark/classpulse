# ClassPulse · 2026-12-21
- 상시 필수 (다음 인계에도 유지) — AGENTS.md의 공개 서비스 법적 위험 점검에 따라 변경 전·공개 전 저작권, 이용허락, 출처 표기, 개인정보 보호와 기타 법적 위험을 확인하고 기록한다. 실사용 전 Supabase 인증·로그와 학생 정보의 처리 근거, 국외 이전, 고지·파기 및 학교 규정 확인 필요.
- DB-01 진행 중. 사용자 지시로 데모 우선 순서를 변경했다. 다음 목표는 단일 선택 문제 등록 → 새 세션에서 DB 재조회 검증 한 가지다. 다른 기능으로 확장하지 않는다.
- feat/db-questions PR #5 초안(점검 기준 a96b350, base feat/question-workspace), #1~4 미병합. 재개 시 git status -sb, git log -1, gh pr list 대조.
- 기존 샘플 및 시뮬레이션 경로 제거. 이전 브라우저 입력분은 읽거나 삭제·전송하지 않는다. src/main.tsx, features/teacher/questionStore.ts와 Questions.tsx, supabase/migrations 참조.
- 서울 classpulse-dev-kr Free에 questions 및 20261221130708_password 적용 완료. 재적용 금지. 유럽 프로젝트 유지. R02/Q37은 본인 수업 전용 비밀번호 단독 입력, 학생 무로그인. Google·조교·외부 확장은 재설계 시까지 보류.
- 다음은 Email 활성 및 공개 가입 차단 확인(설정 조회 403), 소유자가 instructor@classpulse.invalid 계정을 Auto Confirm으로 직접 생성 후 검증된 UUID만 관리자가 instructors에 등록. 비밀번호 공유 금지.
- 타입·린트·빌드·SQL 1·격리 브라우저 5 통과. Sites 소유자 전용 v4 그대로. 실설정 빌드(--base /), 실제 로그인·등록·재로그인 조회 미검증.
