# 기술 의사결정 기록 (ADR)

2026-12-21 · v1.1. 제품 확정 사항과 구체 구현 제안 구분. 본 문서가 v1.0 ADR을 대체한다. 선행 기획의 공식 안내를 참고했으며 배포 시점에 현재 요금/한도 재확인. 아래 비용은 보장/실측값 아님.

| ADR | 결정 | 대안 및 장단점 / 재검토 기준 |
|---|---|---|
| 01 | React + TypeScript + Tailwind CSS + shadcn/ui + Vite (v1.1, Q48 B 변경) | 운영/캠프는 AI가 내부 기술을 관리하므로 복잡한 UI·타입·재사용 컴포넌트의 품질/유지보수를 우선. Vanilla JS는 정규학기 부분 실습에만 적용. React 없이도 가능하나 운영 앱의 다수 화면 및 상태 관리에서 이점 기대; 실제 품질은 테스트로 확인. |
| 02 | Supabase Free만 사용 (v1.1, Q49 C 변경) | Firebase RTDB Spark: 무료지만 100 동시 연결 한도, 학생 100+관리자 목표 불충족. Firestore 무료: 읽기/쓰기 한도와 무료 이미지 저장 구조 검토 필요. Supabase: 관계형(분반/회차), 200 peak 무료, 1GB Storage 및 SQL/RLS, 비활성 정지 및 백업/인증 제한. Free 검증 실패→무료 한도 내 최적화 또는 검증된 무료 대안 비교 후 승인, 기준 미달이면 출시 보류. 유료 요금제는 검토 범위 밖. |
| 03 | GitHub Public + GitHub Pages (Q50 A 및 후속 확정) | GitHub Actions로 Vite React 정적 빌드 배포. Vercel의 미리보기 URL/서버리스/SSR은 편리하나 현재 Supabase 백엔드 구조에서는 필수 아님. 추가 계정 부담 및 무료 사용조건을 고려해 제외. URL 라우팅/OAuth/배포 경로 시험. 학교 자료·학생 기록·비밀정보·백업은 공개 repo와 분리. 무료 대안 검토는 실제 제약 발생 시만. |
| 04 | ECharts+WordCloud (Q51 B) | Chart.js+WordCloud2는 기본 차트 쉽게 사용; 복합 차트와 시각화 일관성 관리 필요. ECharts는 사용자 설정 풍부, 구현 복잡/확장 호환 검증. 한글·PNG·성능·라이선스 시험. |
| 05 | 반응형 A→오프라인 B (Q52) | 일반 앱 먼저. Service Worker/IndexedDB 도입 시 캐시/업데이트/민감자료 리스크; 앱 설치는 불필요. |
| 06 | Phase 0~4, 선행 백엔드 spike (Q53 A) | 한 번에 통합은 빠른 데모 가능하지만 디버깅·교육 재현 어려움. UI부터 단계적 검증, 보안/실시간 구조 조기 검증으로 재작성 위험 감소. |
| 07 | 운영/개발 동일 코드 별도 데이터 (Q47 B) | 하나 환경은 빠르지만 실제 학생 데이터·안정성 위험. 별도 환경 구성 비용 감수, 운영 릴리스 승인. |
| 08 | 무료 수동·자동 백업 및 Storage 보안 (Q43 C) | DB+Storage 각각 무료 자동 스케줄/비공개 저장/복구 필요. 실제 운영 전 개인정보 안전성, 복구, 보관 기간 및 0원 검증. 공개 GitHub에 백업 금지. 무료 백업 확보 실패 시 출시 보류. |
| 09 | 클라우드 AI 주도 캠프와 진도별 학기 실습 (Q54 C 및 v1.1 변경) | 캠프: 유료 ChatGPT Team/Codex Cloud, React 기반 핵심 앱 완성, 소스코드 이해 의무 없음. 학기: Free 중심 Vanilla 부분 실습, 코드 이해 중심. Codespaces/CLI, 웹 편집기, Starter Template 실제 시험, 실패 경로 포함. 두 실험 범위와 기술이 다르므로 단순 유·무료 성능 비교로 해석하지 않음. |
| 10 | ClassPulse 가칭 (Q55 A) | 상표/도메인 미검증, 외부 공개 브랜드 결정 전 확인. |
| 11 | Vitest + Playwright + TypeScript 타입 검사 (v1.1) | AI가 만든 코드의 correctness·기능 회귀·실제 브라우저 상호작용을 검증. GitHub Actions 기반 무료 범위, 가상 데이터와 별도 시험 DB. 자동 테스트는 실기기/실강의 시험을 대체하지 않음. |
| 12 | 운영비 월 0원 (v1.1, Q46 D 변경) | 유료 ChatGPT 개발비는 별도. 운영용 카드 등록, 요금제 업그레이드 및 유료 API 금지. 품질 기준은 유지; 무료 한도 부족 시 설계 최적화·무료 대안·출시 보류 순서. |

## 공식 문서 참고 링크
- Firebase RTDB limits: https://firebase.google.com/docs/database/usage/limits
- Firebase RTDB FAQ: https://firebase.google.com/docs/database/faq-and-troubleshooting
- Firebase Storage 요금제 요건: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- Firestore quotas: https://firebase.google.com/docs/firestore/quotas
- Supabase pricing: https://supabase.com/pricing
- Supabase realtime pricing: https://supabase.com/docs/guides/realtime/pricing
- Supabase auth limits: https://supabase.com/docs/guides/auth/rate-limits
- Supabase backups: https://supabase.com/docs/guides/platform/backups
- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- ECharts: https://echarts.apache.org/en/feature.html
- ECharts extensions: https://echarts.apache.org/en/download-extension.html
- Codex 이용 플랜: https://help.openai.com/ko-kr/articles/11369540-using-codex-with-your-chatgpt-plan

기존 확인 기준: Supabase Free 200 peak 연결, Realtime 메시지 200만, DB 500MB·Storage 1GB, 비활성 1주 정지 가능. 추가 유료 요금제는 현재 검토하지 않는다. 무료 한도와 운영비 월 0원 충족은 실제 사용량 및 최신 공식 정책으로 검증. 학생 학교 Wi-Fi의 동일 공인 IP 인증 제한은 실제 테스트해야 함.

## 추가 결정 기록 템플릿
- ADR 번호/날짜/요구사항 ID:
- 검토 사유 및 구체 실패/병목:
- 대안별 비용, 개발/운영 어려움, 안정성, 품질, 교육 재현성:
- 실제 검증 근거:
- 추천/승인자/승인 날짜(미승인 시 보류, 운영비 0원 필수):
- 영향 범위/마이그레이션/rollback/재시험:

## 추가 공식 참고 문서 (배포 전 최신 내용 검증)
- Vite 정적 배포: https://vite.dev/guide/static-deploy.html
- GitHub Pages 배포 설정: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- Vercel 계획 비교(채택하지 않음): https://vercel.com/docs/plans
- Supabase 사용량: https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages

## ADR 13 — AI 개발 세션 관리 (v1.2, 2026-12-21)
- 결정: 기능/검증 단위 세션 + 관련 컨텍스트만 확인 + PROGRESS/HANDOFF 기반 재개 + 사용량 측정 가능한 범위에서 기록.
- 대안: 장기간 단일 세션(맥락 유지 장점, 과도한 맥락/혼선 위험), 매 요청마다 새 세션(작은 컨텍스트 장점, 재분석/중복 위험), 모든 기능을 한 프롬프트에 묶기(편의, 범위 확장/재작업 위험). 특정 토큰 수에서 전환하는 고정 규칙은 채택하지 않는다.
- 검증: 실제 사용량, 재작업 횟수, 소요 시간, 수용 기준 통과 여부를 EXPERIMENT_LOG에서 기록한다. 비용 절감률은 미측정이며 안전·품질·출시 게이트보다 우선하지 않는다. 제품 범위와 스택, 운영비 0원 결정은 변경하지 않는다.

## 2026-12-21 · 사용자 요청에 따른 진행 순서 변경 (R02·04~06·38)
문제 등록부터 한 기능씩 실제 저장과 조회를 검증한다. 화면에 가상 문제·참가자·응답이나 시뮬레이션을 제공하지 않는다. 테스트 입력은 테스트 환경에 격리한다. 기존 Phase 0 데모 우선 순서에 앞서 개발 Supabase Free의 교수자 인증과 개인 문제 저장부터 검증한다. 실제 수업·운영 DB·공개 배포 승인은 포함하지 않는다.

## 2026-12-21 · 공개 서비스 개발 원칙 (사용자 결정)
모든 변경 전과 공개 전 법적 위험을 점검한다. AGENTS.md에 세부 기준을 유지하고 TEST_PLAN.md와 HANDOFF.md에 반영한다. 비공개 개발 사이트의 공개 승인은 별개다.

## 2026-12-21 · R02/Q37 사용자 변경
본인 수업의 교수자만 이메일·비밀번호로 로그인한다. 학생은 계정 없이 참여한다. 기존 문서의 Google 및 다중 운영자 요구는 향후 확장 시 재설계한다.

## 2026-12-21 · R02/Q37 비밀번호 단독 입력
교수자 개인 이메일 입력을 없앤다. Supabase Auth의 signInWithPassword에는 공개된 내부 식별자 instructor@classpulse.invalid를 전달한다. 인증과 권한은 비밀번호 및 서버의 승인 UUID로 검증한다. 수신 불가 주소로 메일을 발송하지 않는다. 분실 시 소유자가 관리자 경로로 재설정한다.

## 2026-12-21 · R02/Q37 최종 변경
고정 식별자 방식을 폐기한다. 관리자만 계정을 생성하고 본인이 실제 이메일과 비밀번호를 입력한다. 공개 가입은 서버에서 차단하고 앱 권한은 검증된 UUID로 별도 승인한다. 다른 교수자 도입 전 개인정보 처리 근거와 고지·삭제 절차를 검토한다.

## v7 이후 프로젝트 승인 기준
사용자 합의로 AGENTS.md의 프로젝트 승인 기준을 갱신했다. 데이터 보존형 DB 기능 추가와 소유자 전용 Sites 배포는 반복 승인 없이 진행한다. 삭제·손상 위험, 외부 공개·권한 확대, 비용 발생 가능성은 사전 승인 대상이다.
