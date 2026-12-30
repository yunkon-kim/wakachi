# Wakachi (와카치)

> **띄어쓰기로 읽는 여행 일본어 (Travel Japanese, spaced for you)**

**와카치**(Wakachi)는 일본어를 읽기 편하게 끊어 쓰는 표기법 **와카치가키**(分かち書き)에서 시작된, 여행과 출장을 위한 조용한 일본어 손수첩입니다.

바로 열어 보기: [https://yunkon-kim.github.io/wakachi/](https://yunkon-kim.github.io/wakachi/)

---

## 왜 만들었나요

한국을 찾은 외국인이 서툰 한국어로 인사하거나 길을 물어볼 때, 괜히 더 반갑고 도와주고 싶었던 적이 있습니다. 반대로 해외에 나갔을 때도, 짧은 현지어 한마디가 여행을 조금 더 편하고 친근하게 만들어 주지 않을까요.

다만 띄어쓰기 없이 이어진 일본어는 어디서 끊어 읽어야 할지 한눈에 들어오지 않습니다. 일본어도 의미 단위로 띄어 쓰면 훨씬 쉽게 읽고 말할 수 있겠다는 생각에서 **Wakachi**를 만들기 시작했습니다.

```text
붙여 쓴 문장: この電車は新宿に行きますか？
Wakachi 표기: この  電車は  [쉼]  新宿に  行きますか？
              코노 덴샤와 [쉼] 신주쿠니 이키마스카
```

## Wakachi가 중요하게 생각하는 것

- **의미 띄어쓰기와 말하기 쉼의 구분:** 문장이 뜻으로 나뉘는 단위(分かち書き, 와카치가키)와 실제로 말할 때 잠깐 숨을 고르는 지점을 분리하고, 한국어 발음의 장음은 하이픈(`-`, 예: `아리가토-`, `카-도데`)으로 표기합니다.
- **번역기 대신 직접 고른 문장:** 실시간 AI 생성 대신, 일반 여행과 비즈니스 출장 현장에서 자주 마주치는 10개 상황, 124개의 검증된 표현에 집중합니다.
- **외우지 않고 바로 바꿔 쓰는 감각:** `단어 바꾸기`(고수/파/와사비, 신주쿠/시부야/공항, 생맥주/하이볼 등)와 현지 직원의 질문에 대한 `원탭 추천 대답`으로 짧은 대화의 리듬을 손으로 익힙니다.
- **필요할 때만 가볍게 담는 오프라인:** 평소에는 가벼운 웹으로 열리고, 떠나기 전 **오프라인 저장**을 눌러 두면 비행기 안이나 로밍이 끊긴 지하철에서도 그대로 펼쳐 볼 수 있습니다.

## 이런 순간에 꺼내 보세요

- **떠나기 전 5분 학습**
  - `여행 / 출장 / 전체` 필터로 지금 필요한 장면만 골라 보기
  - `의미 띄어쓰기`, `말하기 쉼`, `한자 읽기`, `한국어 발음`, `단어별 뜻`, `발음 중심 보기`를 켜고 끄며 내 속도에 맞게 읽기
  - `듣기` / `천천히` 음성 재생(Web Speech API `ja-JP`), 상자 탭 부분 발음 듣기, `연속 듣기`(따라 말하기), 큰 글자(`가+`), 라이트/다크 모드 지원
  - **상황별 미니 코스**(편의점 30초, 식당, 공항, 첫 미팅, 회식)와 **숫자/가격/시간/날짜/요일 치트시트** 지원
- **눈앞에서 바로 찾는 실전 검색**
  - 한국어 뜻, 초성(`ㅇㅅㅈ`, `ㅇㅅㅂ`), 발음(하이픈 `-` 무관), 바꿔 쓸 단어, 내가 직접 추가한 표현까지 즉시 검색
  - 말로 전하기 어려울 때는 상대방에게 화면을 그대로 보여 주는 **큰 글씨 보기**(화면 꺼짐 방지 지원)
  - 카카오톡 및 Android 메신저 내장 브라우저로 열면 음성과 오프라인이 잘 동작하는 외부 브라우저(Safari / Chrome)로 전환을 안내
- **나만의 표현 수첩 (`내 표현`)**
  - 자주 쓸 문장을 북마크하거나, 내 일본어 단어/표현을 **직접 추가**(`한자(히라가나)` 인라인 읽기 표기, `띄어쓰기 적용`, `발음 자동 채우기`, `쉼 위치` 지정, 음성 입력, 붙여넣기 목록 기호 자동 정리)해 기기(`localStorage` + `IndexedDB` 이중 보관)에 저장
  - **시험 보기**로 `말해 보기`(플래시카드, 정답 자동 듣기), `듣고 뜻 맞히기`(리스닝), `4지선다 퀴즈`(틀린 문제만 다시 풀기 포함) 복습
  - 기기를 바꿀 때를 위한 **JSON 백업 및 안전 병합 복원** 지원
- **없는 표현은 바로 제보**
  - 검색 결과가 없으면 검색어가 미리 채워진 구글 폼으로 로그인 없이 바로 요청

## 이중 라이선스

Wakachi는 소스 코드와 직접 다듬은 콘텐츠의 권리를 나누어 안내합니다.

| 구분 | 적용 대상 | 라이선스 | 파일 |
| --- | --- | --- | --- |
| **소스 코드** | `src/`, 빌드 스크립트, 설정 파일 등 | **MIT License** | [`LICENSE`](./LICENSE) |
| **콘텐츠 및 데이터** | `data/`, 표현집, 끊어 읽기 규칙, 팁, 브랜드 에셋 | **CC BY-NC-ND 4.0** | [`data/LICENSE`](./data/LICENSE) |

- 법적 문서(`LICENSE`, `data/LICENSE`, `README.md`) 저작권자 표기: `Copyright (c) 2026 Yunkon Kim`
- 웹 앱 하단 표기: `© 2026 Wakachi`

## 표현 제보 및 후원

여행지나 출장 현장에서 "이 문장도 있었으면 좋겠다" 싶은 순간이 있었다면 앱 내 **표현 제보** 폼(로그인 불필요)이나 [GitHub Issues](https://github.com/yunkon-kim/wakachi/issues)에 가볍게 남겨 주세요. 작은 제보 하나가 다음 여행자의 한마디가 됩니다.

초기에는 앱 화면을 차분하게 유지하기 위해 후원 기능을 잠시 비워 두었습니다. 추후 후원 페이지를 열게 되면 [`.github/FUNDING.yml`](./.github/FUNDING.yml)과 빌드 시 `NEXT_PUBLIC_BMC_URL` 환경 변수를 통해 연결할 예정입니다.

---

<details>
<summary><strong>프로젝트 구성 및 로컬 실행 (개발자 안내)</strong></summary>

### 기술 스택

- **Frontend:** Next.js 16 (`output: 'export'`), React 19, TypeScript 5.7, Tailwind CSS v4, shadcn/ui, Lucide React
- **Lint & Test:** `oxlint`, `@shadcn/lint`, Vitest
- **Offline / PWA:** Opt-in Service Worker (`public/sw.js`), Cache API, 빌드 시 생성되는 `cache-manifest.json`
- **Hosting / CI:** GitHub Pages (`out/`) + [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) (`main` 푸시 시 검증, 테스트, 빌드 후 자동 배포)

### 데이터 구조

- [`data/schema.json`](./data/schema.json): 표현 데이터 JSON Schema (Draft 2020-12)
- [`data/categories.json`](./data/categories.json): 10개 상황 카테고리 메타데이터
- `data/phrases/*.json`: 상황별 124개 표현 (`chunks[]`, 선택적 `swaps[]`, `replies[]`)

### 로컬 명령어

```bash
npm install            # 의존성 설치
npm run validate:data  # data/ 스키마 및 품질 검증
npm run build:data     # 병합 데이터셋 생성
npm run dev            # 데이터 검증/병합 후 로컬 개발 서버 실행
npm run lint           # oxlint + @shadcn/lint 실행
npm run typecheck      # TypeScript 타입 검사
npm run test:unit      # Vitest 단위 테스트 실행
npm run build          # 데이터 검증/병합 + 정적 빌드 (out/ 생성)
```

</details>
