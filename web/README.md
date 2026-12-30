# 약똑똑 웹앱 (PWA)

## 처음 열기

```bash
cd web
npm install
cp .env.example .env   # 아래 "환경 변수"
npm run dev            # LAN 노출: 같은 와이파이의 폰에서 Network 주소로 열 수 있다
```

집 인터넷에서 식약처 서버에 연결되지 않아 검색이 끝나지 않으면 `npm run dev:phone`을 쓴다. 약·영양제 조회만 운영 주소(pill.hgko.dev)의 중계를 거친다. 가족 연결은 운영으로 보내지 않아 이 방법으로는 시험할 수 없다.

폰에서 카메라(바코드)는 HTTPS에서만 열린다. LAN 주소(`http://192.168.x.x`)에서는 카메라가 막힐 수 있으니, 바코드는 운영 주소나 Pages 미리보기 주소로 시험한다.

## 환경 변수

`.env`에 키 두 개를 넣고 dev 서버를 다시 띄운다. 이 값은 dev 프록시(`vite.config.ts`)만 읽고 앱 번들에는 들어가지 않는다.

| 변수 | 무엇 | 없으면 |
|---|---|---|
| `VITE_NEDRUG_API_KEY` | data.go.kr 인증키(Encoding) — 의약품 검색·바코드, DUR | 의약품 검색·약 궁합이 실패 |
| `VITE_FOODSAFETY_API_KEY` | 식품안전나라 인증키(별도 포털) — 영양제 검색, 회수 이력 | 영양제 검색이 실패(의약품은 동작) |
| `VITE_GEMINI_API_KEY` | (선택) 로컬에서 AI 해설을 직접 부를 때만. 개발 모드에서만 쓰이고 운영 빌드에는 빠진다 | AI 해설만 실패 |

발급 절차는 [../docs/api-key-guide.md](../docs/api-key-guide.md)와 [.env.example](.env.example)의 설명을 따른다.

## 가족 연결을 로컬에서 (Pages Functions)

`npm run dev`는 화면과 식약처·식품안전나라 프록시만 띄운다. `/api/family`(D1)는 로컬 함수 서버가 있어야 한다. AI 해설은 dev에서 `/api/llm` 대신 `VITE_GEMINI_API_KEY`로 직접 부른다(`src/lib/llm.ts`).

```bash
cd web
npx wrangler d1 migrations apply pill-check-family --local
npm run build
npx wrangler pages dev dist      # :8788, dev 서버의 /api/family 프록시가 여기로 넘긴다
```

로컬 시험용 `GOOGLE_CLIENT_ID`·`GOOGLE_JWKS_URL`은 `web/.dev.vars`에 둔다(`GOOGLE_JWKS_URL`은 운영에 두지 않는다).

## 빌드 & 배포

```bash
npm run build     # dist/ 생성
npm run preview   # 로컬에서 빌드 결과 확인
```

배포는 Cloudflare Pages 직접 올리기(프로젝트 `pill-check`, 주소 https://pill.hgko.dev). Git push로는 배포되지 않는다. `web/`에서 실행해야 `functions/`가 같이 올라간다.

```bash
npm run build
npx wrangler pages deploy dist --project-name pill-check --branch main
```

- 키는 모두 Cloudflare Pages Secret(대시보드 pill-check → Settings → Variables and Secrets)에 있다: `GEMINI_API_KEY`, `NEDRUG_API_KEY`(data.go.kr), `FOODSAFETY_API_KEY`(식품안전나라). 번들에는 키가 없다. 미리보기(`--branch` 다른 이름) 환경에는 따로 넣어야 조회가 된다.
- `web/.env`의 `VITE_NEDRUG_API_KEY`·`VITE_FOODSAFETY_API_KEY`는 dev 프록시(`vite.config.ts`)만 읽는다. 클라이언트 코드에서 참조하면 번들에 들어가니 쓰지 않는다.
- 배포 설정(KV·D1 바인딩)은 `web/wrangler.toml`이 기준이다. `/api/llm`은 KV `LLM_LIMIT`(`pill-check-llm-limit`)에 IP별 하루 호출 수를 세서 20번을 넘으면 429, 다른 사이트 Origin이면 403을 돌려준다. 기기별 하루 5회 제한(`src/lib/llm.ts`)은 따로 있다.
- `pill.hgko.dev` DNS 기록은 **DNS only(회색 구름)** 로 둔다. 주황 구름(프록시)이면 한국 요청이 홍콩 데이터센터로 가는 일이 있고, Gemini가 홍콩을 막아서(`User location is not supported`) AI 해설이 실패한다(2026-11-14 확인).

## 폴더 구조

```
web/
├── functions/api/            # Cloudflare Pages Functions
│   ├── llm.ts                #   /api/llm — Gemini AI 해설, IP별 하루 횟수 제한
│   ├── nedrug/               #   /api/nedrug — 식약처(data.go.kr) 중계, 서버 키
│   ├── foodsafety/           #   /api/foodsafety — 식품안전나라 중계, 서버 키
│   └── family/               #   /api/family — 가족 연결(D1, Google 로그인, 초대 코드)
├── migrations/               # D1 테이블 정의
├── public/                   # 아이콘·iOS 시작 화면 등 정적 파일
├── src/
│   ├── App.tsx · App.css     # 탭·덮는 화면 연결, 디자인 토큰(--pc-*)과 스타일
│   ├── components/           # 화면: SearchScreen(홈·검색), ResultSheet(약 궁합 결과), DetailModal(상세),
│   │                         #       RegisteredList(내 약), ScanSheet·BarcodeScanner(바코드), SettingsPage, FamilyPage …
│   └── lib/                  # nedrug-api·healthfood-api(API), dur·dur-match(DUR 판정), db(Dexie),
│                             # errors(friendlyError), med-name(약 이름 세 줄), xmlDoc(식약처 원문) …
├── vite.config.ts            # PWA 설정 + dev 프록시
└── wrangler.toml             # 배포 설정
```

## 알려진 제약

- **iOS Safari "홈 화면에 추가"는 자동 안내가 없다** — 앱 안 설치 안내 카드(`InstallHint`)로 처리.
- **식약처·식품안전나라 호출 경로**: 브라우저는 항상 같은 주소의 `/api/nedrug/...`·`/api/foodsafety/...`를 부른다. dev는 Vite 프록시, 배포본은 Pages Function이 정부 서버로 넘긴다. 휴대폰 망에서 정부 서버에 직접 닿지 못하는 일이 있어서다(2026-11-14). 키는 프록시·함수가 붙이고 클라이언트는 모른다.
- **정부 서버가 느린 시간대**에는 DUR 요청이 중계 시간 제한(6초×2)에 걸릴 수 있다. 요청을 한 번에 6개까지만 보내 내 약 20개 대조에서 시간 초과가 40건 중 14~17건 → 0~1건으로 줄었지만(plan.md 70), 내 약이 많으면 첫 대조가 10초를 넘을 수 있다.
- **영양제 바코드는 찾을 수 없다** — 식약처 의약품 바코드만 조회한다. 영양제는 제품 이름으로 찾는다.
- `public/feasibility.html`(원본 `scripts/barcode-feasibility.html`)은 Week 0 바코드 인식률 실험 페이지다. `public/`에 있어 운영에도 함께 올라간다.
