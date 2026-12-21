# ClassPulse · 2026-12-21
- DB-01 진행 중. 사용자 지시로 데모 우선 순서를 변경했다. 다음 목표는 단일 선택 문제 등록 → 새 세션에서 DB 재조회 검증 한 가지다. 다른 기능으로 확장하지 않는다.
- feat/db-questions 기준 feat/question-workspace 7a793ba (PR #5 초안, #1~4 미병합). git status -sb, git log -1, gh pr list 확인.
- 기존 샘플 및 시뮬레이션 경로 제거. 이전 브라우저 입력분은 읽거나 삭제·전송하지 않는다. src/main.tsx, features/teacher/questionStore.ts와 Questions.tsx, supabase/migrations 참조.
- Supabase 앱 연결·활성 확인. classpulse-dev 조회 성공 (ACTIVE_HEALTHY, eu-central-1). 원격 DB 변경 없음. 한국 수업 지연 및 리전 의도, 무료 플랜부터 확인한다. 다른 프로젝트 변경 금지. 승인된 개발 DB에만 202612210001_questions.sql 적용. Google OAuth 공급자 설정, 허용 리디렉션 경로 및 교수자 UUID 확인 후 관리자만 instructors에 등록한다. 계정 생성·OAuth 설정은 별도 승인 확인. 비밀키는 채팅·저장소·빌드에 금지.
- 빌드 시 VITE_SUPABASE_URL 및 VITE_SUPABASE_PUBLISHABLE_KEY(sb_publishable_)만 지정. Sites 전용 --base /, 소유자 전용 유지. 인증 후 초기 빈 목록, 등록, 재로그인 후 조회, 다른 계정 격리, 실패 후 재시도 확인 전 미완료.
- CHROMIUM_PATH=/usr/bin/chromium npm run check 통과. PGlite에서 auth 함수만 대체해 실제 SQL 제약·권한 검사. Playwright 4건은 별도 dist-e2e에서 HTTP 응답 대체. 원격 DB·Google 로그인 미검증.
- Sites 비공개 v4는 미설정 안내만 표시한다. 실연결 후 재빌드 필요.
