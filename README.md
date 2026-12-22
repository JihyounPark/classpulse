# ClassPulse — Codex 개발 인계 패키지

**세션 공통 규칙** 시작할 때 git fetch origin main 후 최신 origin/main의 AGENTS.md, SESSION_START.md, HANDOFF.md, PROGRESS.md를 확인한다. 마감할 때 세션 작업 전체와 인계를 GitHub main에 통합하고 로컬 main과 원격 커밋이 일치하는지 확인한다.
버전 1.2 · 2026-12-21 · 확정 요구사항 기반 설계 초안 (코드/실측 결과 아님)

## 목적
대학 수업의 실시간 형성평가 및 Muddiest Point 지원. 50명 일반 수업, 최대 100명 학생 참여, 150명 학생 부하 검증. 교수자 PC·프로젝터와 학생 스마트폰을 연결한다. 교육 실험과 실수업 운영을 분리한다. 교수자 운영용과 캠프는 AI가 React 기반의 고품질 앱을 개발하는 방식, 정규학기는 HTML·CSS·Vanilla JavaScript로 수업 진도에 맞춰 작은 기능만 재현하는 방식이다.

## 최초 개발 인계: 읽는 순서
1. AGENTS.md — Codex 작업 규칙 (저장소 루트)
2. PRD.md — 제품 요구사항 및 수용 기준
3. UI_UX.md — 화면·작업 흐름
4. TECH_SPEC.md — 기술 설계 초안
5. ROADMAP.md — 단계별 구현 및 완료 조건
6. TEST_PLAN.md — 검증 방법 및 출시 게이트
7. DECISIONS.md — 기술 대안과 재검토 기준
8. REQUIREMENTS_TRACE.md — 질문 1~66 원안 추적
9. EXPERIMENT_LOG.md — 비교 실험 기록 양식
10. PROGRESS.md — 전체 구현 진행 상태(누적)
11. HANDOFF.md — 다음 Codex 세션 재개에 필요한 최신 요약

이 순서는 최초 기획 인계용이다. 후속 세션은 AGENTS.md, PROGRESS.md, HANDOFF.md를 먼저 확인하고 해당 작업과 관련된 문서·소스·테스트만 확인한다. 필요한 검증 범위는 위험에 따라 넓힌다.

확정된 제품 기능은 PRD 및 추적표 기준이다. TECH_SPEC의 구현 세부값은 검증 전 제안이며, R38 및 DECISIONS의 v1.1 변경 결정은 기존 Q46·48·49·54의 일부를 대체한다. 운영비 월 0원은 필수 제약이며 유료 전환·결제 수단 등록은 현재 범위 밖이다. 보안 모델·주요 스택·추가 서비스 변경은 교수자 승인 후 반영한다. 문서 간 모순은 먼저 보고한다. 본 패키지에는 코드, 계정, 비밀키, 실제 학생 데이터가 없다.

## 브라우저 전용 시작 절차
1. ZIP을 풀어 내부 Markdown 파일들을 GitHub의 공개(Public) 저장소 루트에 업로드한다. 예: classpulse. GitHub Free + Pages를 사용하며 소스 공개를 전제로 한다. 학생 실험용에는 가상 데이터만 사용한다. 실제 강의 퀴즈, 학생 답안, 정답, 비밀키, 백업은 Public 저장소에 넣지 않는다.
2. Codex Cloud에서 GitHub 연결 및 저장소 접근 권한을 승인하고 새 작업을 선택한다. 조직 설정·라이선스에 따라 연결 가능 범위가 달라질 수 있다.
3. 아래 시작 프롬프트로 **계획만** 요청한다. 승인 후 Phase 0을 수행한다.
4. Codex 변경사항을 검토하고 PR을 병합한다. GitHub Pages 배포는 승인된 브랜치에 대해 GitHub Actions로 자동화할 계획이다. 설정 화면·인증 등 사용자 직접 조작이 필요한 부분은 Codex가 안내한다.
5. 실험용/운영용 Supabase를 무료 활성 프로젝트 2개 한도 안에서 별도 구성한다. 초기에는 개발용만 생성; 운영 프로젝트는 검증 후 설정한다. 결제 등록이나 Pro 전환은 하지 않는다. Google OAuth 콜백 URL, 공개용 프로젝트 URL·publishable key만 프론트에 설정하며 서비스 역할 키는 브라우저/저장소에 절대 넣지 않는다.
6. 배포 URL은 PRD와 TEST_PLAN의 실제 기기 테스트를 거쳐 확인한다. 배포 전에는 예시 URL을 실제 주소로 표시하지 않는다.

## Codex 시작 프롬프트 (복사)
> 저장소 루트의 AGENTS.md, README.md 및 모든 Markdown 기획 문서를 읽어라. ClassPulse v1.2의 확정 요구사항과 제안된 기술 설계를 구분하고, REQUIREMENTS_TRACE.md에서 Q1~Q66 누락·충돌을 점검하라. 먼저 코드 수정 없이 Phase 0의 구현 계획, 파일 구조, 화면 목록, 기능 경계, 테스트와 기술 검증 순서, 내가 브라우저에서 직접 해야 할 설정을 제시하라. React + TypeScript + Tailwind CSS + shadcn/ui + Vite, ECharts/WordCloud, GitHub Public/Actions/Pages, Supabase Free를 사용하라. Vitest/Playwright 및 타입 검사를 준비하라. 운영비 0원(유료 전환 금지)을 지키며 품질을 우선한다. 다른 기술 대안이 더 안정적이면 무료 운영 가능성·난이도·품질을 비교하고 승인받아라. 정규학기용 Vanilla 부분 실습은 완성 앱과 별도 학습 경로로 설계하고 지금 구현하지 마라. Phase 0의 승인 전에는 본 개발을 하지 말고, 승인 후에도 한 단계씩 PR로 구현한다. 가상 데이터만 사용하고 운영 DB에는 쓰지 마라. 실제 실행하지 않은 테스트는 미검증으로 명시하라. 로컬 환경 설치를 요구하지 마라. PROGRESS.md와 HANDOFF.md에 계획 제출 및 승인 대기 상태를 기록하라.

## 후속 Codex 세션 시작 프롬프트 (복사)

> AGENTS.md, PROGRESS.md, HANDOFF.md를 읽고 저장소의 현재 브랜치/커밋/PR과 일치하는지 확인하라. 다음 작업의 목표는 [기능 또는 버그, 요구사항 ID]이다. 관련 명세·코드·테스트만 검토하고 기존 기능과 운영비 0원 조건을 유지하라. [수용 기준]을 충족하도록 한 작업 단위로 구현하고 관련 테스트를 실행하라. 승인 필요한 변경은 먼저 보고하라. 완료 후 변경 요약, 실제 테스트 결과, 미검증/차단 사항을 보고하고 PROGRESS.md와 HANDOFF.md를 갱신하라. 다음 목표로 임의 확장하지 마라.

대괄호는 실제 작업에 맞게 변경한다. 작업이 중단되거나 컨텍스트가 길어져 혼선이 생기면 다음 세션으로 넘어가기 전에 두 파일을 갱신하고 변경사항이 다음 세션에서 접근 가능한지 확인한다. 같은 기능의 디버깅은 가능하면 같은 세션에서 이어간다. 사용량은 사용자가 확인할 수 있는 범위에서 EXPERIMENT_LOG에 기록한다.

## 산출물 예정
개발 소스, 버전 고정 의존성, GitHub Actions 배포, Supabase SQL migrations/RLS/RPC 및 테스트, 예제 데이터, 단계별 릴리스 노트, 사용자 가이드와 교육용 Starter Template, 실험 보고서. 현재는 기획 패키지이며 아직 구현·배포·접속 시험은 수행하지 않았다.

## v1.1 변경 이력 (2026-12-21)
- v1.0의 39개 제품 요구사항, 66개 질문 원안, Phase 0~4 전체 범위 보존.
- 교수자용·집중 캠프: React/TypeScript/Tailwind CSS/shadcn/ui/Vite 및 자동 테스트 중심의 AI 주도 개발. 소스코드 이해는 필수 평가 항목이 아니다.
- 정규학기: Vanilla HTML/CSS/JS로 진도에 맞춘 부분 기능을 단계별 실습. 무료 AI 중심, 완성 플랫폼 재개발 의무 없음.
- GitHub Public + GitHub Pages + Supabase Free 고정; Vercel 계정 추가 없음. 운영비 월 0원, 무료 한도가 부족하면 최적화/무료 대안을 검증하고 실패 시 운영 출시 보류. 
- 실제 개발/운영 성능, 무료 서비스 한도, 안전한 자동 백업 및 학교 Wi-Fi 인증은 아직 검증되지 않았다.

## v1.2 변경 이력 (2026-12-21)
- 제품 요구사항 39개, 원안 66개, 기술 스택, 운영비 0원, Phase 0~4, 캠프/정규학기 범위 등 v1.1 확정사항을 유지한다.
- AGENTS.md에 작업 단위, 컨텍스트 범위, 프롬프트 구성, 모델·AI 사용량, 안전한 인계 원칙을 추가한다.
- PROGRESS.md(누적 진행)와 HANDOFF.md(최신 재개 정보)를 추가한다. 최초 상태는 기획 완료/개발 시작 전이다.
- ROADMAP과 EXPERIMENT_LOG에 검증된 작업 단위별 체크포인트 및 AI 사용량 기록을 추가한다. 실제 토큰·사용량 실측값은 아직 없다.
- 제품 명세/화면/기술/검증 원안의 v1.1 표기는 내용이 변경되지 않은 문서의 기준 버전이다.

## GitHub Pages 전환 준비 (학생 화면 공개 승인, 설정 대기)

- `npm run build:pages`는 학생 화면만 `dist-pages/`에 빌드한다. 프로젝트 경로 `/classpulse/`와 `/classpulse/student.html` 모두 같은 학생 화면을 열며 QR의 `#room/…`을 유지한다. 일반 `dist/`에는 교수자 화면이 있으므로 공개 대상에서 제외한다.
- `npm run check`는 기존 검사 후 `npm run test:pages`를 실행한다. 이 단계는 테스트용 Supabase 값으로 다시 빌드하므로 결과물을 운영에 사용하지 않는다. PR에서는 검사만 실행한다.
- Settings → Pages에서 GitHub Actions를 선택하고 Actions 저장소 변수에 아래 두 공개 값을 설정한다. main 푸시 또는 main 수동 실행 시 전체 검사 후 학생 빌드만 배포한다. 공개 전에 무료 이용 가능 여부와 저장소 공개 범위, 개인정보 고지, 라이선스, 학생 API 권한을 먼저 확인한다. 학생 빌드에는 `VITE_SUPABASE_URL`과 공개용 `VITE_SUPABASE_PUBLISHABLE_KEY`만 사용한다. 서비스 역할 키는 금지한다.
- 전환 시 새 주소에서 실기기 입장과 투표를 검증한 뒤 소유자 전용 교수자 빌드의 `VITE_STUDENT_URL`을 새 학생 주소로 바꾼다. 주소에 해시를 넣지 않는다. 장애 시 기존 학생 Sites 주소로 복구한다. 출처가 바뀌면 브라우저의 투표 ID가 공유되지 않으므로 진행 중인 투표에서는 전환하지 않는다.
