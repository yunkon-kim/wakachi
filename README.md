# Wakachi (와카치)

> **띄어쓰기로 읽는 여행 일본어 (Travel Japanese, spaced for you)**

일본어는 띄어쓰기가 없어 초보자가 여행 회화책을 보더라도 어디서 끊어 읽어야 할지 파악하기 어렵습니다.
**Wakachi**는 일본어 문장을 의미 단위(分かち書き, 와카치가키)로 자연스럽게 띄어 표기하여, 여행 전 학습부터 현지 실전 검색까지 돕는 가벼운 정적 웹 앱입니다.

---

## 핵심 원칙

- **No Real-time AI:** 단순 실시간 AI 번역 기능은 배제합니다.
- **Curated & Verified:** 검증되고 구조화된 여행 표현 데이터를 바탕으로 '읽고 말하기 쉬운 경험'에 집중합니다.
- **Lightweight & Mobile-first:** 여행지에서 한 손으로 빠르게 찾고 바로 보여줄 수 있는 미니멀한 정적 웹 앱을 지향합니다.

## 주요 기능 (설계 범위)

1. **여행 전 학습 (Study Mode)**
   - 기본 인사, 현지인 질문(듣기), 식당, 쇼핑, 교통, 호텔, 공항, 비즈니스/출장, 출장 실무/회식, 긴급 등 상황별 표현 탐색
   - 끊어 읽기 강조, 한자 읽기(`<ruby>`), 한국어 발음, 단어별 뜻 토글 학습 및 글자 크기 조절(`가+`)
   - 브라우저 내장 일본어 음성 재생(Web Speech API `ja-JP`, 보통/천천히) 및 필수 표현 필터링
2. **현지 실전 검색 (Search Mode)**
   - 한국어 뜻, 초성, 발음, 상황 키워드 기반 즉시 검색
   - 현지인에게 바로 보여줄 수 있는 **큰 글씨 보기(Show-to-Staff)** 모드
3. **내 표현 (북마크)**
   - 자주 쓸 표현을 북마크해 기기(`localStorage`)에 모아 두고 학습 토글과 함께 복습
4. **사용자 선택형 오프라인 지원 (Opt-in Offline / PWA)**
   - 기본은 가벼운 일반 웹으로 동작
   - 사용자가 **"오프라인 저장"** 버튼을 클릭할 때만 Service Worker 및 Cache API를 통해 기기에 캐싱
   - 오프라인 저장 상태 확인, 업데이트, 캐시 삭제를 사용자가 직접 제어
5. **검색 기반 피드백 루프**
   - 별도 백엔드 없이 GitHub Pages에서 동작
   - 검색 결과가 없거나(Zero-result) 추가가 필요한 표현은 검색어가 자동 프리필된 **GitHub Issue** 링크로 손쉽게 제보

## 기술 스택 및 디렉토리 구조

`cm-beetle/ui`와 일관된 React/Next.js 기반 스택과 린트(`oxlint` + `@shadcn/lint`)를 사용하며, GitHub Pages용 Static Export(`output: 'export'`)로 배포합니다.

- **Frontend:** Next.js 16 (Static Export, `output: 'export'`) + React 19 + TypeScript 5.7 + Tailwind CSS v4 + shadcn/ui (`lucide-react`)
- **UI Theme:** 미니멀 IDE 모노크롬 테마 (Light / Dark 토글 지원, 시맨틱 상태 색상만 제한 사용)
- **Lint & Test:** `oxlint` + `@shadcn/lint` (디자인 토큰/정확성 가드레일), `vitest`
- **AI Context:** [`AGENTS.md`](./AGENTS.md), `.agents/rules/`, `.agents/skills/` (`.claude/` 미러링)
- **Offline / PWA:** Custom Opt-in Service Worker (Cache API) + 빌드 시 생성되는 `public/cache-manifest.json`
- **Hosting / CI:** GitHub Pages (`out/` 정적 배포) + GitHub Actions

```text
wakachi/
├── .github/
│   ├── FUNDING.yml              # Buy Me a Coffee 후원 설정 (저장소용)
│   ├── ISSUE_TEMPLATE/          # 표현 추가 요청 이슈 폼
│   └── workflows/               # 검증 및 GitHub Pages 자동 배포 (deploy.yml)
├── data/                        # [CC BY-NC-ND 4.0] 큐레이션 데이터
│   ├── LICENSE                  # 콘텐츠 라이선스 안내
│   ├── schema.json              # 표현 데이터 JSON Schema (Draft 2020-12)
│   ├── categories.json          # 10개 상황 카테고리 메타데이터
│   └── phrases/                 # 상황별 표현 데이터셋 (*.json)
├── public/                      # favicon.svg, manifest.webmanifest, sw.js
├── scripts/                     # 데이터 검증/빌드 및 캐시 매니페스트 생성 스크립트
├── src/                         # [MIT] Next.js 16 + React 19 웹 앱 소스 코드
│   ├── app/                     # App Router (globals.css, layout.tsx, page.tsx)
│   ├── components/              # Study/Search/BigText/Offline/About 컴포넌트
│   ├── data/generated/          # (생성, gitignore) 병합된 데이터셋 번들
│   ├── lib/                     # 검색, 오프라인 캐시, 이슈 URL 헬퍼 및 단위 테스트
│   └── types/                   # TypeScript 데이터 타입 정의
├── LICENSE                      # [MIT] 소스 코드 라이선스
└── README.md
```

## 로컬 개발 명령어

```bash
npm install          # 의존성 설치
npm run dev          # 데이터 검증/병합 후 로컬 개발 서버 실행
npm run lint         # oxlint + @shadcn/lint 실행
npm run typecheck    # TypeScript 타입 검사
npm run test:unit    # Vitest 단위 테스트 실행
npm run build        # 데이터 검증/병합 + 정적 빌드 (out/ 생성)
```

## 데이터 구조 개요

표현 데이터는 `data/` 디렉토리 아래에 사람이 읽고 수정하기 쉬운 JSON으로 관리합니다.

- [`data/schema.json`](./data/schema.json): 각 상황별 표현 파일의 구조, 타입, 필수 필드를 정의하는 JSON Schema
- [`data/categories.json`](./data/categories.json): `restaurant`, `transport`, `shopping`, `hotel`, `airport`, `emergency` 6개 카테고리 정보
- `data/phrases/*.json`: 상황별 표현 목록 (각 표현은 `chunks[]` 배열을 단일 진실 공급원으로 하여 원문/띄어쓰기/후리가나/한국어 발음을 일관되게 렌더링)

## 이중 라이선스 정책

Wakachi는 소스 코드와 큐레이션된 콘텐츠의 권리를 명확히 분리합니다.

| 구분 | 적용 대상 | 라이선스 | 파일 |
| --- | --- | --- | --- |
| **소스 코드** | `src/`, 빌드 스크립트, 설정 파일 등 | **MIT License** | [`LICENSE`](./LICENSE) |
| **콘텐츠 및 데이터** | `data/`, 표현집, 끊어 읽기 규칙, 팁, 브랜드 에셋 | **CC BY-NC-ND 4.0** | [`data/LICENSE`](./data/LICENSE) |

- 법적 문서(`LICENSE`, `data/LICENSE`, `README.md`)의 저작권자 표기: `Copyright (c) 2026 Yunkon Kim`
- 웹 앱 Footer 표기: `© 2026 Wakachi` (라이선스 안내 및 링크 연결)

## 표현 제보 및 기여

원하는 여행 표현이 없거나 발음, 팁 개선 의견이 있다면 [GitHub Issues](https://github.com/yunkon-kim/wakachi/issues)에 남겨 주세요.
향후 웹 앱의 검색 결과 없음(Zero-result) 화면에서 검색어가 자동 입력된 이슈 작성 링크를 제공할 예정입니다.

## GitHub Pages 배포 설정

`main` 브랜치에 푸시하면 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)가 데이터 검증, 린트, 타입체크, 단위 테스트, 정적 빌드를 실행한 뒤 `out/`을 GitHub Pages로 자동 배포합니다.

- 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정해 주세요.

## 후원

초기 런칭 단계에서는 웹 앱 화면을 미니멀하게 유지하기 위해 앱 내 후원 버튼을 기본 비노출로 두었습니다. 저장소에는 [`.github/FUNDING.yml`](./.github/FUNDING.yml)만 설정되어 있습니다.

향후 웹 앱의 **정보 / 라이선스** 모달 안에 후원 링크를 표시하려면 빌드 시 `NEXT_PUBLIC_BMC_URL` 환경 변수(예: `https://buymeacoffee.com/yunkon-kim`)를 지정해 주세요.
