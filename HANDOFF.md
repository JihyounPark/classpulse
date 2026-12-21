# ClassPulse · 2026-12-21
- 상시 필수 (다음 인계에도 유지) — AGENTS.md의 공개 서비스 법적 위험 점검에 따라 변경 전·공개 전 저작권, 이용허락, 출처 표기, 개인정보 보호와 기타 법적 위험을 확인하고 기록한다. DB-01은 Google OAuth 연동 전 Google·Supabase의 실제 수집 항목, 국외 이전, 고지·처리방침 요건 검토가 남아 있다.
- DB-01 진행 중. 사용자 지시로 데모 우선 순서를 변경했다. 다음 목표는 단일 선택 문제 등록 → 새 세션에서 DB 재조회 검증 한 가지다. 다른 기능으로 확장하지 않는다.
- feat/db-questions PR #5 초안(점검 기준 0429e91, base feat/question-workspace), #1~4 미병합. 재개 시 git status -sb, git log -1, gh pr list 대조.
- 기존 샘플 및 시뮬레이션 경로 제거. 이전 브라우저 입력분은 읽거나 삭제·전송하지 않는다. src/main.tsx, features/teacher/questionStore.ts와 Questions.tsx, supabase/migrations 참조.
- 서울 classpulse-dev-kr Free에 20261221125257_questions.sql 적용·권한 점검 완료. 재적용 금지. 기존 유럽 프로젝트 유지. 다음 목표는 개발용 Google OAuth 승인 후 공급자 및 소유자 전용 Sites 루트 리디렉션 설정 확인. 첫 로그인 후 교수자 UUID를 확인하여 관리자만 instructors에 등록. 비밀키 공유 금지.
- 빌드 시 VITE_SUPABASE_URL 및 VITE_SUPABASE_PUBLISHABLE_KEY(sb_publishable_)만 지정. Sites 전용 --base /, 소유자 전용 유지. 인증 후 초기 빈 목록, 등록, 재로그인 후 조회, 다른 계정 격리, 실패 후 재시도 확인 전 미완료.
- CHROMIUM_PATH=/usr/bin/chromium npm run check 통과. PGlite에서 auth 함수만 대체해 실제 SQL 제약·권한 검사. Playwright 4건은 별도 dist-e2e에서 HTTP 응답 대체. 원격 DB·Google 로그인 미검증.
- Sites 비공개 v4는 미설정 안내만 표시한다. 실연결 후 재빌드 필요.
