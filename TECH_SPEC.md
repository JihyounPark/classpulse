# 기술 명세 — 구현 초안
확정 스택: React + TypeScript + Tailwind CSS + shadcn/ui + Vite, GitHub Public Repository / GitHub Actions / GitHub Pages, Supabase Free, Apache ECharts + WordCloud 확장, Vitest·Playwright. 운영비 월 0원; Vercel·상시 자체 서버·유료 서비스 미사용. 정규학기 Vanilla 실습은 별도. 아래 세부 구현안은 검증 전 제안이다.

## 구조
정적 프론트는 HTTPS GitHub Pages; Supabase PostgreSQL, Auth, Realtime, Storage. 브라우저는 공개용 publishable key를 사용하고 RLS(행 수준 보안) 및 제한된 RPC로 접근. 권한과 상태 전이는 DB 트랜잭션에서 검증하며 클라이언트는 신뢰하지 않는다. 실제 데이터/정답/비밀키는 GitHub에 커밋 금지. 개발/운영 프로젝트, OAuth 허용 URL, 환경 변수, 배포 환경을 분리. TypeScript strict 및 React 컴포넌트/훅, 의미 있는 HTML, Tailwind 디자인 토큰과 shadcn/ui를 활용한다. 빌드 도구는 클라우드에서만 구동하고 lockfile 커밋.

### 예상 파일 구조(제안)
- index.html — Vite SPA entry (별도 엔트리 방식도 검토)
- src/{main,App}.tsx, src/routes/ — 역할별 라우트/레이아웃/권한 가드(클라이언트용 UX; 실제 권한은 서버)
- src/components/ui/ — shadcn/ui 컴포넌트, 디자인 토큰
- src/components/shared/ — QuestionRenderer, ChartPanel, ConnectionStatus 등 공통 UI
- src/features/teacher/{dashboard,editor,live,analytics}/ 및 student/{join,question,submission}/, display/ — 화면 컴포넌트(.tsx), 훅(.ts), 기능별 테스트
- src/domain/ — question discriminated union, round state machine, grading, aggregation 및 검증(.ts)
- src/lib/ — auth, Supabase client/API, i18n, theme, query/state adapter(.ts)
- src/styles/ — Tailwind 및 공통 토큰
- src/i18n/{ko,en}.json
- src/demo/ — 가상 데이터 및 mock adapter
- supabase/migrations/, supabase/tests/, tests/{unit,e2e}/, .github/workflows/
- vite.config.ts, tsconfig.json, package.json, package-lock.json, .env.example
- 정규학기 Vanilla 실습 소스는 별도 교육용 저장소/폴더로 제공하며 운영 빌드에 포함하지 않는다.
모든 화면에서 공통 데이터 접근 인터페이스 사용. Demo adapter와 Supabase adapter를 분리하되 운영 모드에서 demo fallback 금지. 배포 경로는 GitHub Pages repository base를 고려. /join/... 예시는 실제 URL 확정 아님; 정적 호스팅에서는 Hash routing(예: /classpulse/#/join?section=...) 또는 Vite multi-page를 비교해 직접 접근·새로고침·Google OAuth 콜백을 검증한다. QR은 실제 배포 base URL로 생성.

## DB 설계 후보
| 테이블/리소스 | 핵심 필드 및 관계 |
|---|---|
| staff_profiles | auth uid, 이름, active; 초대 승인 |
| semesters | id, name, 날짜, owner |
| courses | semester_id, code, name, default_locale, retention_policy |
| sections | course_id, section_name, public_slug(unique) |
| staff_course_roles | staff_uid, course_id, teacher/ta |
| questions / question_versions | owner, 유형, 콘텐츠 블록 JSON, stable option IDs, 설정, version; 비공개 채점 규칙 및 해설 분리 |
| question_keys | question_version_id, 정답/허용값/오차/해설, 관리자 전용 |
| quizzes / quiz_items | 과목 또는 공통, 제목, favorite, 순서, question_version 참조 |
| sessions / session_items | section_id, quiz snapshot, code, status, version, active_round_id, 공개 정책, started/ended_at; 동일 분반 1 활성 세션 제안 |
| rounds | session_item_id, round_no, 상태, server deadline, paused_remaining, distribution_revealed, answer_revealed; immutable question snapshot |
| participants | session_id, auth_uid 또는 안전한 서버 발급 참여 토큰, display_name, status, joined_at, excluded flag; 유일(session_id, uid) |
| responses | round_id, participant_id, answer JSON, submitted_at, revision, request_id; unique(round_id, participant_id) |
| response_moderation | response_id, pending/approved/hidden, moderator, timestamp |
| session_public | 허용된 문제/설정/현재 상태·타이머/참여 인원만, private key 없음 |
| round_public_results | 마감 후 허용된 집계/승인된 텍스트, 공개 이후 정답/해설 projection |
| assets | storage object path, mime, size, owner, refs, alt |
| audit_events | role, action, entity, version, timestamp, 최소 로그 |
| retention_jobs / backup_metadata | 실행 결과, 복구 일자, 실패 로그 (데이터 자체는 별도 보안 저장) |
ID는 UUID 등 안정 식별자. 날짜/시간은 서버 UTC 저장, Asia/Seoul 등 표시 로캘 변환. 질의 인덱스: section_id, session status, round_id, session/participant uid, question_version, 과목/주차. 외래키 삭제 정책 명시. 퀴즈 참조 무결성/이미지 참조 및 삭제 관리. 기존 사용 문제의 버전은 수정으로 덮어쓰지 않는다. 선택지 표시 순서와 option ID 분리.

### 모델링 세부
- 같은 분반 URL은 활성 세션만 해석하는 제한 RPC. 과목별 이름 기억은 기기 로컬에 최소 정보만 저장; 저장 비활성/삭제 설정 제공. 과거 세션 인증을 닉네임만으로 복구 금지.
- 학생의 세션 참여는 anonymous Auth로 사용자에게 로그인 절차 없이 구현하는 방안을 우선 검증. 동일 공인 IP 가입 속도 한도 테스트 필수. 실패 시 승인된 rate limit 조정 또는 단기 서명 참여 토큰/RPC·Edge Function 대안을 검토해 사용자 승인. 이메일/비밀번호 입력을 강제하지 않는다.
- 운영 담당자는 Google OAuth + 사전 승인 테이블/역할; 활성 승인 없는 로그인 계정은 권한 부여 금지.
- 문제 콘텐츠는 JSON 구조 블록(text/code/image/table) 및 보기 ID, 이미지 경로/대체텍스트. 학생 API가 정답 key/해설을 미리 조회할 수 없어야 한다. 미공개 이미지는 Storage RLS 또는 단기 signed URL로 보호하고, 외부 URL은 https만 허용/실패 대체 표시.
- 발표 화면은 학생과 별도 공개 projection을 이용하며 교수자 권한 토큰을 공개 링크에 넣지 않는다. 단일 화면 조작은 교수자 인증으로 별도 제한된 제어를 수행하지만 화면에 사적 데이터 렌더링 금지.

## 상태와 RPC (명칭 제안)
create_session / join_session / get_public_state / open_round / pause_timer / extend_timer / close_round / reopen_round / reveal_answer / start_next_round / navigate_question / end_session / submit_response / moderate_response / exclude_duplicate / set_review_policy / archive_delete_data.
- DB 권한 제한, 입력 스키마/길이/소유권 검증, 명시적 search_path 및 SECURITY DEFINER 최소화; 호출자 검증. 가능한 경우 SECURITY INVOKER+RLS. 서비스 역할 키 절대 브라우저 사용 금지. 허용되지 않은 RPC 실행 권한 REVOKE.
- 서버가 round.version/active_round_id, 상태, deadline, auth 참가자, 답안 수정 옵션을 같은 트랜잭션에서 잠금/검증. 교수자/조교 동시 조작은 optimistic version + conflict UI. 종료·마감 race에서도 늦은 요청 불허.
- submit_response unique + idempotency key; 서버 ACK 후에만 성공. 재시도는 같은 키, 수정 요청은 새로운 키/리비전. 오래된 수정 요청이 최신 값을 덮지 않게 revision 확인. 응답 row 중복 및 집계 중복 금지.
- 타이머 UI는 서버 시각/deadline 사용, 로컬 초는 표현용. 서버 마감 시각 이후 제출 차단은 관리자 브라우저가 꺼져도 보장. 자동 마감 상태/집계 공개는 서버 스케줄/안전한 RPC 전환 방식 비교하고 DB 스파이크에서 결정. 시각 경계/시차 테스트.
- 공개 응답 분포는 마감 시점 authoritative 집계, 수집 중 인원만 broadcast. 원시 response는 학생/발표 구독 금지. 개인 정오답은 정답 공개 이후 본인 RPC만. 승인/숨김 변경은 공개 집계를 재생성.
- 재응답 새 round_no, 이전 회차 불변. 과거 문제 이동은 결과 탐색과 활성 출제를 구분. 답 공개 이후 재출제는 별도 표시. 종료 시 현재 열린 회차를 먼저 닫고 임시 코드 무효화.
- 참여 코드는 추측 방지/만료/충돌 검사 및 rate limit; 코드는 관리자 인증 수단이 아님.

## 실시간 및 부하
학생당 제한된 Realtime 채널/구독 연결, 페이지 이탈 시 구독 해제. 공개 상태·응답 수만 전송, 원본 전체 목록 fan-out 금지. 관리자 aggregate RPC/이벤트는 throttle/coalesce(제안 250~500ms) 및 서버 집계; 일괄 조회·인덱스 사용. 구독 재연결 후 권위 있는 상태와 자신의 제출내역을 재조회. 150 학생 + 관리자/발표, 동시 인증 및 제출 폭주, 복수 탭 테스트. 실제 읽기/메시지/egress/연결수 확인. 200 연결 무료 한도에 가깝게 되면 설계 조정 및 무료 대안 비교. 운영비 0원을 해치거나 출시 기준을 낮춰 해결하지 않는다.
- 저장되지 않은 초안은 기기 내 최소한으로 session/round별 보호·정리. reconnect 후 마감되지 않은 동일 회차에만 idempotent 재전송; 늦은 답안은 명시적 미제출 상태. 연결 표시와 제출 성공은 분리.
- 오프라인 기능은 Phase 4에 교사용 준비된 자료를 Service Worker/IndexedDB로 사전 캐싱; 설치 기능은 불필요. 실제 배포 파일 버전/캐시 무효화, 사용자 로그아웃·기기 공유·기록 삭제 시 민감 캐시 제거; 미공개 정답 및 실제 학생 자료를 일반 캐시에 넣지 않기.

## 권한 매트릭스 및 보안
| 리소스 | 교수자 | 배정 조교 | 참여 학생 | 발표 |
|---|---|---|---|---|
| 과목/분반 생성·삭제, 조교 관리, PII 삭제 | 허용 범위 | 금지 | 금지 | 금지 |
| 문제/퀴즈 편집, 세션 제어 | 허용 | 배정 과목 | 금지 | 금지 |
| 원시 응답, 학생 이름, 미공개 정답 | 허용 | 배정 과목 | 본인 응답만, 정답은 공개 후 | 금지 |
| 공개 상태, 집계, 승인 텍스트 | 허용 | 허용 | 허용된 세션 | 허용된 세션 |
| 제출 | 테스트 제외 금지 | 테스트 제외 금지 | 본인 현재 열린 round만 | 금지 |
- 모든 테이블 RLS default deny; API direct read/write 공격 테스트 및 타 과목 격리. Public state는 private table의 필터링되지 않은 view가 아니라 별도 권한 projection. 익명 사용자도 학생 역할 외 권한 없음.
- XSS: 원문 HTML 직접 렌더 금지, React의 기본 텍스트 이스케이프/검증된 안전 렌더러(위험한 HTML 직접 삽입 금지), 코드/표/텍스트/CSV/파일 이름 sanitize. 이미지 유형/크기 제한 및 SVG/실행 콘텐츠 차단; 링크 검증. CSV 수식 인젝션 방어. CSP 가능 범위를 호스팅에서 검토.
- 개인정보 없는 가상 fixtures로 테스트. 운영 DB/로그/백업은 비공개, 데이터 접근/삭제 감사 로그 최소 수집. 저장 기간·보안 정책은 학교 기준 확인 후 확정. 학생에게 닉네임 사용, 공개 응답에 개인 정보 금지 안내.
- proposed limits: 닉네임 40자, 단답 120자, 서술 1000자, 이미지 자동 압축 후 1MB/장 목표. 실제 수업 자료 시험 후 확정; 유효값/길이 검증 서버에서도 수행.
- 차트 라이브러리는 버전 고정, 숫자는 유한값 검증; 워드클라우드 정규화는 trim, 연속 공백 정리, 영문 case-fold, 원문 보존. 한글 어절·복합어 자동 의미 통합/AI 제외. 그래픽에는 표/텍스트 대안.

## 파일 저장, 백업 및 복구
- URL/업로드/붙여넣기, resize/compress, MIME 및 크기 검증, Storage 정책과 버전 관리. 코드 저장소에 교사 퀴즈/학생 데이터 저장 금지.
- 백업: 수동 문제은행 JSON 패키지(버전+이미지 포함 또는 검증된 참조), 수동/자동 DB dump와 Storage 객체 별도 보호. 일일 또는 주간 스케줄 및 보관기간은 승인 대상. Supabase 무료에서는 자동 백업을 무료 실행·저장 수단으로 직접 구축(실현 가능성 미검증); 사용자가 이미 이용하는 보호 저장소 또는 승인된 무료 대상과 제한 자격증명 확보 전 운영 출시 금지. 안전한 무료 자동 백업이 불가능하면 요구사항을 몰래 제외하지 말고 출시 보류. 백업을 공개 GitHub Actions artifact에 저장하지 않는다. 암호화/접근 제한/복구연습 필수.
- 정책 job: 과목별 기간 도달 시 삭제/비식별화; 원문에 개인 정보 포함 가능성 고려. 집계 보관과 개별 기록 분리; 백업 만료까지 포함.
- PDF: 교사용 print stylesheet 또는 라이브러리 비교; 이미지/코드/한글 깨짐 검사. PNG ECharts export 및 텍스트/표 캡처 필요성 검토, CSV UTF-8/BOM 옵션. 문제은행 import는 스키마 버전/검증/중복 처리/미리보기/실패 롤백.

## 미검증 기술 쟁점 / 승인
Supabase Free 200 peak, 인증 IP limit, 비활성 정지, storage egress·백업, Google OAuth 설정, 관리자 인계 race, 학교 네트워크, Pages 공개 저장소 정책, 정답 비공개 및 자동 타이머, 백업 무료 실행/저장 가능성. 수치와 라이선스는 배포 직전 공식 문서 재확인. DB/RPC/권한 검증 실패나 무료 한도 위험 시 DECISIONS에 무료 대안과 승인 요청을 기록.

## React 구현 및 CI 상세 (제안)
- 서버 권위 상태와 UI 로컬 상태 분리: 명시적 상태 머신/Reducer, 역할별 구독 훅, unmount 시 cleanup, 화면 간 동일 도메인 모델. 반복 요청/상태 race를 방지하고 ECharts 인스턴스는 resize/dispose 관리.
- TypeScript 컴파일 타입은 런타임 보안을 보장하지 않으므로 모든 외부 데이터/API를 런타임 검증. Supabase DB 타입을 migration과 동기화; 서버 RPC/RLS 테스트 필수.
- 공통 question renderer는 보기 블록, 이미지 대체 텍스트, 코드 하이라이트, 편집 미리보기 및 학생/발표 읽기 모드에서 재사용. 정답은 별도 권한 데이터 모델로 분리.
- shadcn/ui로 dialog, 버튼, tabs, form 등 접근성 기본 동작을 활용하고 Tailwind 테마를 일관되게 관리. 기능별 lazy load/번들 크기 및 모바일 로딩 확인(학생 화면에 관리자 전용 대형 차트 번들을 불필요하게 로드하지 않기).
- GitHub Actions: 공개 저장소 PR에서 npm ci, typecheck, lint, Vitest, build, Playwright(가상 데이터) 실행. 승인된 운영 브랜치/릴리스만 Pages에 배포. 개발·운영 Pages는 필요 시 별도 무료 공개 repo 또는 구분된 경로(데이터·인증 환경 분리)로 구성; PR마다 외부 미리보기 서비스 요구하지 않음. 정적 결과물에 서버 비밀값 포함 여부 검사.
- Google OAuth는 정적 URL/리다이렉트와 hash routing 조합을 실제 확인한다. Pages는 SSR/서버리스 함수 없음; 인증, RPC, 권한, 백엔드 작업은 Supabase 무료 범위에서 구현한다.

## 무료 운영 예산 및 점검
기존 공식 확인 기준(배포 직전 재확인): Supabase Free 최대 2개 활성 프로젝트, 200 peak realtime 연결, 월 200만 realtime 메시지, 500MB DB/project, 1GB Storage, 5GB 일반 egress, 비활성 시 프로젝트 정지 가능. GitHub Pages 공개 저장소/정적 배포, 월 100GB 소프트 대역폭·사이트 1GB 한도. 무료 한도는 계약/정책에 따라 변경되며 성능 보장은 아니다.
- 일반 50명 × 5문제 × 주 8회 × 4주 = 월 8,000응답(재응답 추가). 최대 100명 가정 월 16,000응답. 원시 각 답안 변경을 100명에게 broadcast하면 월 약 160만 수신 메시지(전송·다른 이벤트 별도)로 한도에 근접: 수집 중 교사/발표 화면에만 집계, 학생은 문제 상태 및 본인 제출 중심, 묶음 갱신.
- 초기 업로드 이미지 크기는 가변 목표(1MB 상한 제안, 일반 문제는 가능한 더 작은 압축); 반복 다운로드와 egress 추적. 승인된 보관 만료 정책 및 용량 경고.
- 제안 경고: 연결/메시지/DB/Storage/egress 각 70% 접근 시 진단, 85% 접근 시 신규 부하 시험 또는 위험한 기능 배포 중지 및 최적화(임계값은 검증 후 합의). 수업 직전 무료 프로젝트 정지/인증/잔여 한도/백업 상태 확인. 인위적인 keep-alive로 정책을 우회하지 않는다.
- 운영비 0원 유지: 운영용 카드 등록, 종량제나 유료 API/AI 호출 금지. 무료 한도 위험 시 트래픽 최적화·용량 절감·합법적 무료 대안 평가; 확정 기능을 무단 축소하지 않고 기준 미달 시 실제 운영 출시 보류. 정기 백업 및 복구가 무료로 가능한지 확인.
