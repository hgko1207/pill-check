# 약똑똑 (PillCheck)

60대 부모님과 그 자녀를 위한 약·영양제 상호작용 체크 PWA.

> 새로 산 약이나 영양제를 이름이나 상자 바코드로 찾으면, 내가 등록해 둔 약과 같이 먹어도 되는지
> 식약처 자료로 빨강/노랑/회색으로 알려 줍니다. "안전하다"고 단정하지 않습니다.

---

## 상태

운영 중: **https://pill.hgko.dev** (Cloudflare Pages). 약·영양제 검색, 상자 바코드, 내 약 등록(최대 20개),
식약처 DUR 병용금기·효능군 중복 확인, 내 약끼리 대조, AI 해설(Gemini), 가족 연결(자녀가 부모님 약 함께 보기)이 동작합니다.

- 작업 기록과 다음 할 일: [plan.md](plan.md)
- 제품 설계(소스 오브 트루스): [docs/product-design.md](docs/product-design.md)
- 디자인 시스템: [DESIGN.md](DESIGN.md), 제품 정의: [PRODUCT.md](PRODUCT.md)

---

## 시작하기

### 1️⃣ API 키 두 개 발급

| 키 | 어디서 | 쓰는 곳 |
|---|---|---|
| 공공데이터포털 인증키 | data.go.kr 활용신청 → 인증키 1개 | 의약품 검색·바코드, DUR 병용금기·효능군 |
| 식품안전나라 인증키 | foodsafetykorea.go.kr (data.go.kr과 **별도 포털·별도 키**) | 영양제(건강기능식품) 검색 `I0030`, 회수 이력 `I0490` |

두 키가 모두 있어야 의약품과 영양제 검색이 다 돕니다. data.go.kr 활용신청 목록과 절차는 [docs/api-key-guide.md](docs/api-key-guide.md), 식품안전나라 키는 [web/.env.example](web/.env.example)의 설명을 따릅니다.

### 2️⃣ 웹앱 실행

```bash
npm --prefix web install
cp web/.env.example web/.env   # VITE_NEDRUG_API_KEY, VITE_FOODSAFETY_API_KEY 채우기
npm --prefix web run dev       # 같은 와이파이의 폰에서도 열림(LAN 노출)
```

`.env`의 `VITE_*` 키는 이름과 달리 앱 번들에 들어가지 않습니다. 개발 서버 프록시(`web/vite.config.ts`)만 읽습니다. 운영은 Cloudflare Pages Secret을 씁니다.

가족 연결(D1)과 AI 해설(`/api/llm`)을 로컬에서 시험하는 방법, 배포 방법은 [web/README.md](web/README.md)에 있습니다.

### 3️⃣ 검증

```bash
npm --prefix web run typecheck
npm --prefix web run build
node scripts/gate-search/check-search-query.mjs   # 네트워크 없이 도는 검사들 (Node 22.18 이상)
node scripts/gate-search/check-med-name.mjs
node scripts/gate-search/check-glance.mjs
node scripts/gate-search/check-dur-response.mjs
node scripts/gate-search/check-dur-coverage.mjs
node scripts/gate-search/check-efficacy.mjs
```

`check-ingredients.mjs`·`check-overlap.mjs`는 내려받은 영양제 자료(`scripts/gate-search/data/`, git에 없음)가 있어야 하고, `check-dur.mjs`는 식약처 키와 네트워크가 필요합니다.

---

## 구조

```
pill-check/
├── PRODUCT.md · DESIGN.md    # 제품 정의 · 디자인 시스템 (/impeccable)
├── plan.md                   # 작업 계획과 완료 기록
├── docs/                     # 제품 설계, API 키 발급 안내 등
├── scripts/
│   ├── gate-search/          # 검색·DUR 매칭 검사 스크립트 (check-*.mjs)
│   └── week0/                # Week 0 데이터 검증용 Python (앱 빌드와 무관)
└── web/                      # PWA
    ├── src/components/       # 화면 (SearchScreen, ResultSheet, DetailModal, RegisteredList …)
    ├── src/lib/              # API 클라이언트, DUR 매칭, DB(Dexie), 오류 문구
    ├── functions/api/        # Cloudflare Pages Functions: llm, nedrug, foodsafety, family
    ├── migrations/           # D1(가족 연결) 테이블
    └── wrangler.toml         # 배포 설정 (KV, D1 바인딩)
```

---

## Stack

- **Frontend**: Vite 6 + React 19 + TypeScript(strict), vite-plugin-pwa(오프라인·설치), html5-qrcode(바코드)
- **Storage**: Dexie(IndexedDB) — 내 약, 설정, DUR·AI 해설 캐시는 기기 안에. 가족 연결을 켜면 내 약 목록이 서버(D1)에도 올라갑니다
- **Server**: Cloudflare Pages Functions — 식약처·식품안전나라 중계(서버 키), Gemini AI 해설(KV로 IP별 하루 횟수 제한), 가족 연결(D1, Google 로그인)
- **Data**: 식약처 의약품 허가정보·DUR(data.go.kr), 식품안전나라 건강기능식품·회수 이력
- **Hosting**: Cloudflare Pages(`pill-check`), 직접 배포(push로 자동 배포 안 됨)

---

## 색상 매핑 (판정 → 화면)

| 색상 | 언제 | 화면이 하는 말(요지) |
|---|---|---|
| 🔴 빨강 | 내 약과 DUR **병용금기** 짝 | 함께 드시면 안 되는 내 약이 있다, 약사·의사에게 보여 주기 |
| 🟡 노랑 | 같은 **효능군(계열) 중복**, 또는 영양제와 같은 성분 겹침 | 주의가 필요한 내 약이 있다, 약사에게 물어보기 |
| ⚪ 회색 | 짝을 못 찾았거나 자료를 확인하지 못함 | 식약처 자료에서는 문제를 못 찾았지만 같이 먹어도 된다는 뜻은 아니다 |

초록은 쓰지 않습니다. 식약처 자료에 없는 것이 "안전하다"는 뜻이 아니어서입니다. DUR에는 병용주의 자료가 없어, 노랑은 효능군 중복과 성분 겹침에서만 나옵니다(`web/src/lib/dur.ts`).

---

## 면책

본 정보는 **식품의약품안전처 공공데이터를 기반으로 한 참고 자료**입니다.
의료 행위가 아니며, 약사·의사 상담을 대체하지 않습니다.
실제 복용 결정은 전문가와 상의하세요.
