# ClassPulse — 개발 진행 현황 (PROGRESS)

최종 갱신: 2026-12-21 · 기획 v1.2
상태: **클라우드 기본 환경 구축 완료 / Phase 0 진행 중**
이 파일은 전체 프로젝트의 누적 진행 현황이다. 완료·미검증·차단 상태를 사실대로 기록하고 세션마다 전체 내용을 재작성하지 않는다. 기능 상세는 PRD/ROADMAP, 검증 기준은 TEST_PLAN, 기술 결정은 DECISIONS를 참조한다.

## 기준 상태
- 확정: PRD R01~R39 및 REQUIREMENTS_TRACE Q1~66, v1.1 변경 사항, v1.2 작업 관리 규칙.
- 기술: React/TypeScript/Tailwind CSS/shadcn/ui/Vite, ECharts/WordCloud, GitHub Public/Actions/Pages, Supabase Free, Vitest/Playwright.
- 운영비 0원 필수, 로컬 개발 환경 설치 금지. 실제 학생 데이터·문제·정답·비밀키·백업은 공개 저장소에 금지.
- GitHub repo/브랜치/커밋/PR: Public main f5b5091, 작업 docs/p0-plan. 착수 시 열린 PR 0건.
- DB-01 개발 환경은 classpulse-dev-kr Free(서울), Sites 소유자 전용 v5. 본인 계정 저장·재조회 확인, 실제 수업 미검증.
- 최초 계획은 교수자가 대화에서 승인했다. 배포·계정·DB 접근은 제외한다.

## Phase 진행표
| 단계 | 현재 상태 | 구현/검증 근거 | 다음 체크포인트 |
|---|---|---|---|
| 기획 | 완료 | v1.2 Markdown 패키지 | GitHub에 인계 및 계획 검토 |
| Phase 0 React UI 프로토타입 | 진행 중 | 샘플 제거, DB-01 등록·재조회 검증 완료 | PR 검토 |
| Phase 1 프론트엔드 데모 | 미착수 | 없음 | Phase 0 종료 후 |
| Phase 1~2 백엔드 spike | 미착수 | 없음 | 무료 인증/실시간/권한 검증 |
| Phase 2 실시간 다중 사용자 | 미착수 | 없음 | 실제 다기기 동기화·보안 검증 |
| Phase 3 수업 관리·분석 | 미착수 | 없음 | 데이터/권한/집계 검증 |
| Phase 4 운영 안정화 | 미착수 | 없음 | TEST_PLAN 출시 게이트 포함 |
| 출시 | 미실시 | 없음 | 모든 필수 게이트 및 교수자 승인 |

## 요구사항별 작은 작업 기록
상태값: 미착수 / 진행 중 / 구현·검증 대기 / 검증 완료 / 차단. 검증 완료는 해당 범위에 한하며 출시 승인이 아니다. 실제로 시작한 작업만 행을 추가하고 관련 Phase와 요구사항 ID를 연결한다.
| 작업 ID·Phase | 요구사항/목표 | 상태 | 검증 근거(명령·결과/참조) | 브랜치/PR·반영 상태 | 남은 일 |
|---|---|---|---|---|---|
| P0-ENV | R38 클라우드 기본 환경 | 검증 완료 | Node v24.22.3, npm 11.19.1, git ls-remote origin HEAD 일치 | docs/p0-plan | 앱 의존성은 승인 후 |
| P0-PLAN | Phase 0 계획·범위·검증 순서 | 검증 완료 | PHASE0_PLAN.md, Q66개/R39개/T33개 번호 검사 통과 | docs/p0-plan PR #1 미병합 | 계획 승인 완료 |
| P0-01 | R01·11·36·38·39 시작 UI | 검증 완료 | npm run check, 단위 6개·Chromium 2개 통과 | feat/p0-01 PR #2 · CI 2f12704 통과 | PR 검토·실기기 확인 |
| P0-02 | R02~05·08·10·13·15·29 관리 UI | 검증 완료 | npm run check 단위 6·브라우저 4 통과 | feat/p0-02 (PR #2 기반) · Sites 비공개 v2 | 실기기 확인 |
| P0-02 수정 | R03~06·08 교과목별 문제 출제 | 검증 완료 | npm run check 단위 6·브라우저 7 통과 | feat/question-workspace | 모바일 사용자 확인 |
| DB-01 | R02·04~06 단일 선택 문제 등록·재조회 | 검증 완료 | 사용자 재로그인 조회 확인 및 서울 DB 집계 대조 | feat/db-questions PR #5 초안 · Sites v5 | PR 검토, 실제 수업 전 개인정보 점검 |

## 현재 차단/승인/위험
- Phase 0 구현 승인 완료. 배포와 운영 DB 작업은 별도 승인 대상이다.
- 무료 서비스 사용 한도, 동일 학교 Wi-Fi에서의 인증, 150명 부하, 보안, 백업 복구는 미검증. 관련 검증은 ROADMAP 및 TEST_PLAN 참조.
- AI 이용량 실측 없음. EXPERIMENT_LOG의 사용량 표는 측정 시 갱신.

## 다음 우선순위
1. PR #5 검토. 실계정 간 격리와 저장 실패 후 재시도 검증 범위 점검.
2. 각 PR 검증 후 기록 갱신. 배포는 별도 승인.

## 갱신 규칙
- 체크포인트마다 날짜, 현재 Phase/작업 ID, 완료 범위, 테스트 결과, Git/PR 상태, 차단 및 다음 단계만 업데이트한다.
- 상세 로그 및 원문은 해당 참조 문서에 둔다. 최신 재개 상세는 HANDOFF.md에 기록한다.
- 완료한 작업을 목록에 유지하되 장황한 실행 로그·코드 전문·민감정보는 기록하지 않는다.

### 2026-12-21 DB-01 개발 DB 사전 점검
- PR #5 초안 0429e91과 브랜치 일치. 원격 public 테이블·마이그레이션 없음. 생성할 객체 이름 충돌 없음. Google 연결 계정 없음. 공급자 설정 여부는 미확인.
- 클라우드에서 npm ci 후 CHROMIUM_PATH=/usr/bin/chromium npm run check 통과(타입·린트·PGlite 1·빌드·Chromium 4). GitHub PR 검사 조회는 403. 원격 DB 변경과 재배포 없음.

### 2026-12-21 DB-01 서울 개발 DB
- classpulse-dev-kr ACTIVE_HEALTHY, ap-northeast-2, Free. questions 마이그레이션 적용 후 파일과 테스트 참조를 원격 버전 20261221125257로 맞춤. 기존 유럽 프로젝트 유지.
- 원격 SQL에서 두 테이블 RLS 활성, 정책 3개, anon 조회·등록·수정 권한 없음, authenticated 소유자 직접 지정 불가 확인. 교수자·문제 0건. Google 인증과 실제 등록·재조회 미검증.

- 2026-12-21 · 공개 서비스 법적 위험 사전 점검을 상시 지침과 출시 검증에 추가. DB-01 인증 관련 개인정보 검토 대기.

### DB-01 R02/Q37 · 2026-12-21
Supabase 공식 Password-based Auth 문서 확인. 기존 SDK로 이메일·비밀번호를 Auth에 전송하고 앱 DB에 비밀번호를 저장하지 않는다. 신규 외부 자산 없음. 실사용 전 개인정보 검토는 HANDOFF 참조. 원격 own_approval 조건 확인. npm run check 중 서버 시작 실패 후 별도 Chromium e2e 5건 통과. 실제 로그인 대기.
- 2026-12-21 DB-01 · 공식 Supabase JS signInWithPassword 문서 확인. 개인 이메일 입력 제거, 신규 자산 없음. npm run check 통과(단일 입력·내부 식별자 검증 포함). 서울 Auth 계정 0건. 예약 도메인 수용 여부, 가입 차단, 실제 인증 및 세션·시도 제한 설정 미검증. 배포 대기.
- 2026-12-21 DB-01 · 관리자 등록 이메일·비밀번호로 재확정. Supabase 공식 General configuration 및 signInWithPassword 확인. 이메일은 Auth와 브라우저 인증 세션에서 처리, 문항 테이블에 추가하지 않음. 신규 자산 없음. npm run check 통과. 서울 Auth 사용자 0명, 설정 조회 403으로 가입 차단 미확인. 실사용 개인정보 검토 및 실제 인증 대기.
- 2026-12-21 DB-01 · 소유자 계정 일치 확인 후 활성 교수자 1명, 문제 0건. npm run build -- --base / 및 Sites v5 배포 성공(347e46b 기반). 소유자 전용 재확인, 동일 빌드 Chromium 360px 로그인 필드·버튼 표시 및 가로 넘침 없음. 실제 로그인·저장·재조회 대기. 신규 외부 자산 없음.
- 2026-12-21 DB-01 · 사용자 본인이 v5 로그인·등록·로그아웃·재로그인 조회를 완료했다고 보고. 서울 DB 읽기 전용 집계로 문제 0→1건, 활성 교수자 소유 및 저장 후 로그인 확인. 문제 원문 조회·데이터 변경 없음. 출시 검증과 구분.
- 2026-12-21 · 세션 종료 시 SESSION_START.md 갱신 및 다음 세션 첫 문서로 확인하도록 AGENTS.md에 기록.
- 2026-12-21 세션 종료 · DB-01 등록·재조회 검증 후 중단. SESSION_START.md에 다음 목표인 PR #5 검토를 기록했다.
