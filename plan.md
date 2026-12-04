# plan.md

> 계획은 여기 적고, 구현은 "다음 작업"을 위에서부터 진행한다. 끝난 항목은 `[x]`로 표시하고 "완료"로 옮긴다.

## 현재 상태

- `web/` PWA가 동작한다: 약·영양제 검색/바코드 스캔, 등록, DUR 충돌 결과 카드, Gemini AI 해설, 설정·다크 모드. DUR·AI 해설은 Dexie에 영구 캐시(스키마 v4).
- 검증 수단은 타입체크(`tsc --noEmit`)와 `vite build`뿐이다. 린트·테스트는 없다.
- 번들이 676kB라 빌드에서 500kB 초과 경고가 난다(기능 영향 없음).
- 2026-11-12: 앱 업데이트 즉시 반영, 깜빡임 수정, 문구 정리(가운뎃점 없음), 의약품 바코드 찾기, TV 성분 19개 + 표 밖 글자 찾기. AI 해설은 모델 이름만 바꿨고 새 키가 필요하다(17번).
- 영양제 "TV 말 확인"(설계 `docs/designs/tv-claim-check.md` 추천안 B) 1~4 구현 완료(2026-11-11): 상세에 함량·가격 버튼·성분 확인·회수 이력, 검색 결과에 같은 이름 묶기·성분 설명 카드. 성분 대조 검증은 `node scripts/gate-search/check-ingredients.mjs`(로컬 I0030 필요).

## 다음 작업 (구현 예정)

<!--
항목 형식 (plan-feature 스킬이 이 형식으로 추가한다)

### [ ] 작업 제목
- 목표: 무엇이 되면 끝인가 (완료 기준)
- 맥락: 왜 하는가
- 변경할 파일: 경로 — 무엇을
- 참조: 따라 할 기존 코드
- 검증: 실행할 명령, 추가할 테스트
- 안 하는 것: 범위 밖
- 멈춤 조건: 이럴 땐 멈추고 묻는다
-->

> **86~89 + 70: 전체 점검 남은 P1 (2026-12-04 계획, 승인 대기).** 근거 `.audit/20261130T1318Z-audit.md` P1 5·7·9·10·13·14번(1~4·6·8·11·12는 79~85에서 고침, PR #16 운영 배포 2026-12-02). 순서: 86 vite → 87 검사 묶기와 판정 검사 → 88 덮는 화면 초점 → 89 SearchScreen 나누기(87의 검사가 안전망) → 70 DUR 나눠 보내기(낮 시간 측정이 먼저) → 끝나면 `/cc-ready-extras:audit`로 다시 재서 되풀이 목록이 줄었는지 본다. 브랜치 `fix/audit-p1-rest`, 작업별 커밋, PR 하나.
>
> 조사로 확인한 것(2026-12-04):
> - vite 6 계열 최신은 6.4.6. 취약 범위(GHSA-fx2h-pf6j-xcff)는 `<=6.4.3`, 지금 6.4.2(`web/package.json:28` `^6.0.5`).
> - Node 검사가 import할 수 있는 모듈은 import가 없거나 `.ts` 확장자를 붙인 것뿐이다(Node 22.18+ 타입 지우기). `tsconfig.json:8` `allowImportingTsExtensions: true`라 앱 코드에서 `./dur-match.ts`처럼 써도 된다. `dur.ts`(db·fetch), `nedrug-api.ts`·`healthfood-api.ts`(`./fetch-timeout`)는 Node에서 못 읽는다.
> - 판정 코드: `web/src/lib/dur.ts:250-410` `compareWithMeds`(자료 받은 뒤 갈래 10개), `:437-471` `findConflictsAmong`. 매칭 자체는 이미 `dur-match.ts`에 있고 검사된다.
> - 덮는 화면 `aria-modal` 10곳. 상세·사용법은 `.app__main` 밖, 약 궁합 결과·바코드·TV 성분은 `SearchScreen` 안(=`.app__main` 안)이라 `.app__main` 하나에 `inert`를 걸면 화면 자신도 막힌다 → 화면에서 위로 올라가며 형제에만 건다.
> - `SearchScreen.tsx` 717줄: 순수 함수(`adaptDrug`·`adaptHealthFood`·`healthFoodResults` 64-104, `groupSameName`은 `healthfood-api.ts:99`), 상태 16개, 결과 줄(`renderResult` 383-442), 홈 요약 카드(`HomeMedsCard`·`homePairName` 658-717).

### [x] 86. vite를 취약하지 않은 버전으로 (6.4.6)
- 완료(2026-12-04): vite 6.4.2 → 6.4.6(`web/package.json` `^6.4.6`). `npm audit`에서 GHSA-fx2h-pf6j-xcff 사라짐. 남은 audit 17건은 모두 개발·빌드 도구(직접 의존 `vite-plugin-pwa`·`@vite-pwa/assets-generator`는 2.0 메이저가 필요, 나머지는 `npm audit fix`로 되는 하위 의존: cross-spawn, postcss, nanoid, terser, source-map-js 등) — 범위 밖이라 목록만. typecheck·build(첫 JS 458.35kB 그대로)·검사 6개 통과, dev(6.4.6) 헤드리스 홈 정상·콘솔 오류 0.
- 목표: `web/package-lock.json`의 vite가 6.4.6이고 `npm --prefix web audit`에 GHSA-fx2h-pf6j-xcff가 나오지 않는다. dev(`--host`), build, preview가 전처럼 돈다.
- 맥락: 점검 보안 P1 9번. vite 6.4.2 + `vite --host`(LAN 노출)가 Windows `server.fs.deny` 우회 범위라 같은 와이파이에서 `web/.env` 키를 읽힐 수 있다.
- 변경할 파일: `web/package.json`(vite `^6.4.6`), `web/package-lock.json`
- 참조: 없음(의존성 올리기)
- 검증: typecheck, build, 검사 스크립트 6개, `npm --prefix web audit` 결과를 그대로 적음, dev 띄워 첫 화면 200과 헤드리스로 홈이 뜨는지. 우회 재현은 하지 않는다(`.env`를 읽게 되므로).
- 안 하는 것: vite 7, `dev`에서 `--host` 빼기(폰 시험에 쓰므로 유지), audit의 다른 지적 고치기(나오면 목록만 적음)
- 멈춤 조건: vite-plugin-pwa 등과 맞지 않아 build가 깨지면.

### [x] 87. 검사 스크립트 묶기(npm run check)와 판정 검사 추가
- 완료(2026-12-04): `web/src/lib/dur-judge.ts`(새, 판정 순수 함수 `judgeBeforeFetch`·`querySeqsFor`·`judgeWithMeds`·`pairsAmong`) — `dur.ts`에서 옮긴 블록 5개가 원래 코드와 글자 그대로 같음을 스크립트로 확인. `dur.ts`는 자료 받기 + 호출만(바깥 함수·반환 그대로, `AmongResult`·`PairConflict`는 다시 내보냄). `web/src/lib/med-rules.ts`(새) `normName`(healthfood-api에서 옮김)·`matchBarcode`·`isDuplicateMed`, `db.ts addMedication`·`nedrug-api.ts searchDrugByBarcode`가 사용. `check-judge.mjs` 37건(판정 갈래 전부 + 영양제 확인 금기, 내 약끼리 4건, 바코드 3건, 같은 제품 4건), `run-checks.mjs` + `npm --prefix web run check`(7개). 검사 하나를 일부러 틀리게 해 exit 1 확인 후 되돌림. CLAUDE.md 검증 3번·README 검증 절 갱신. 헤드리스(운영 중계): 결과 화면 빨강, 타이레놀 DUR만 500일 때도 빨강 유지(같은 시각 정부 서버 504가 섞여 한 번은 회색 "지금은 확인할 수 없어요" — 서버 쪽, 다시 돌려 2회 정상), 내 약 탭 빨강·실패 안내·다시 확인 정상.
- 목표: `npm --prefix web run check` 하나로 네트워크 없이 도는 검사가 모두 돌고, 하나라도 실패하면 exit 1. 새 `check-judge.mjs`가 약 하나 확인 판정 갈래 전부(등록약 없음, 비교할 다른 약 없음, 빨강, 노랑 효능군, 노랑 성분 겹침, 전부 못 받음, 일부 못 받음 + 받은 자료에 빨강이면 빨강 유지, 영양제끼리 성분 대조만, 영양제끼리 자료 없음, 못 찾음)와 내 약끼리 짝 찾기(같은 제품 건너뛰기, 같은 짝 빨강·노랑 둘 다, 못 받은 약 수), 바코드 정확 일치, 같은 제품 등록 막기를 검사한다. CLAUDE.md 검증 명령 3번이 `npm --prefix web run check`가 된다.
- 맥락: 테스트 P1 13·14번. 핵심 판정이 db(Dexie)·fetch와 한 파일이라 Node 검사가 import하지 못하고, 검사 스크립트는 사람이 기억할 때만 돈다.
- 변경할 파일:
  - `web/src/lib/dur-judge.ts`(새) — `dur.ts`의 "자료를 받은 뒤 판정" 부분(`compareWithMeds` 후반, `findConflictsAmong`의 짝 돌기, `receivedFor`, `toSide`)을 순수 함수로 옮김. 문구·순서 그대로. import는 `./dur-match.ts`·`./ingredient-alias.ts`(확장자 붙임)와 `import type`만
  - `web/src/lib/dur.ts` — 자료 받기 + `dur-judge` 호출만 남김. 바깥 함수 이름·인자·반환 그대로
  - `web/src/lib/med-rules.ts`(새) — `matchBarcode(items, code)`(지금 `nedrug-api.ts:32-35`의 걸러내기), `isDuplicateMed(list, med)`(지금 `db.ts:101-112`의 같은 제품 판단). 둘 다 Node에서 못 읽는 파일에 있어 따로 둔다
  - `web/src/lib/nedrug-api.ts`, `web/src/lib/db.ts` — 위 함수 쓰기(db.ts의 `this.version` 블록은 건드리지 않음)
  - `scripts/gate-search/check-judge.mjs`(새), `scripts/gate-search/run-checks.mjs`(새, 검사들을 차례로 돌리고 실패 이름을 모아 exit 1)
  - `web/package.json` — `"check": "node ../scripts/gate-search/run-checks.mjs"`
  - `CLAUDE.md` 검증 명령 3번, `README.md` 검증 절
- 참조: `scripts/gate-search/check-efficacy.mjs`(dur-match를 Node로 읽는 방식), `web/src/lib/dur-match.ts`(순수 모듈)
- 검증: typecheck, build, `npm --prefix web run check`. 기대값은 지금 문구를 그대로 써서 옮기기 전과 같은 판정임을 보인다. 검사 하나를 일부러 틀리게 해서 check가 exit 1인지 한 번 보고 되돌림. dev 헤드리스: 내 약 시드로 결과 화면 빨강, 일부 못 받음이 전과 같은지.
- 안 하는 것: 판정 규칙·문구 바꾸기, CI 만들기(저장소에 CI 없음), `healthFoodResults` 검사(89에서 옮긴 뒤), 가족 서버 권한 검사(P2)
- 멈춤 조건: 순수 함수로 떼려면 판정 결과가 바뀌어야 하는 곳이 나오면.

### [x] 88. 덮는 화면이 열리면 초점을 그 안에, 닫으면 연 버튼으로
- 완료(2026-12-04): `web/src/lib/modal-focus.ts`(새) `useModalFocus(ref, open, autoFocus)` — 연 요소 기억(누르면 잠기는 버튼은 마지막 focusin 요소로), 첫 버튼으로 초점, 화면에서 body까지 형제에 `inert`(내가 붙인 것만 떼기, 알림 영역 제외). **계획과 다른 점 2가지(사용자 보고함)**: (1) 덮는 화면(`.sheet`)은 아래 탭 막대 위에서 끝나고 탭을 누르면 닫히며 옮겨 가는 구조라 탭 막대는 막지 않음 — Tab이 화면과 탭 막대 사이만 돎. 확인 창은 탭 막대도 막음. (2) 원래부터 Esc가 위 화면(원문 전체, 빼기 확인 창)과 아래 상세를 같이 닫던 것을 `isTopModal`로 맨 위 하나만 닫게 고침(상세·결과·바코드·사용법·TV·그룹 관리 Esc, 원문 전체에 Esc 추가). 확인 창 2곳은 `autoFocus=false`로 원래 "취소에 테두리 없이" 유지. 헤드리스(412px, 라이트·다크, 진짜 마우스 누르기 + Tab 키 15번 + Esc): 사용법·TV·바코드·상세·원문 전체·빼기 확인 창·약 궁합 결과 모두 열면 "뒤로"(확인 창은 "취소")에 테두리 없이 초점, 화면·탭 막대 밖으로 Tab 0, 닫으면 연 버튼으로, 남은 inert 0. 원문 전체 Esc → 상세 남고 초점 "원문 전체 보기", 확인 창 취소 → "빼기" 버튼, 덮는 화면 열린 채 탭 누르기 → 닫히고 내 약 탭. 그룹 관리·다른 그룹 참여 창은 가족 로그인이 필요해 확인 안 함(같은 훅·같은 연결).
- 목표: 상세, 원문 전체, 약 궁합 결과, 바코드, 사용법, TV 성분, 그룹 관리, 확인 창, 다른 그룹 참여 창이 열리면 초점이 그 화면 안(제목 또는 뒤로)으로 가고, Tab이 화면 뒤로 나가지 않으며(뒤에 `inert`), 닫으면(뒤로·Esc·버튼) 초점이 연 버튼으로 돌아간다. 화면 위에 또 화면(상세 → 원문 전체, 상세 → 빼기 확인 창)이 열렸다 닫혀도 아래 화면이 다시 움직인다.
- 맥락: 접근성 P1 5번. 지금은 초점이 뒤에 남아 Tab이 안 보이는 뒤 버튼 7개를 지나고, Esc로 닫으면 초점이 BODY로 간다. 읽어 주기·키보드를 쓰는 어르신에게 영향.
- 변경할 파일:
  - `web/src/lib/modal-focus.ts`(새) — `useModalFocus(ref, open)`: 열 때 연 요소 기억 → 화면 안 제목/뒤로에 초점(테두리는 키보드일 때만) → 화면에서 `body`까지 올라가며 형제 요소에 `inert`(내가 붙인 것만 기억) → 닫을 때 떼고 연 요소로 초점(문서에 남아 있을 때만)
  - `DetailModal.tsx`(상세·원문 전체), `ResultSheet.tsx`, `ScanSheet.tsx`, `GuideModal.tsx`, `TvIngredientSheet.tsx`, `GroupManageSheet.tsx`, `ConfirmDialog.tsx`, `JoinElsewhereDialog.tsx` — 훅 연결
- 참조: `web/src/lib/back-close.ts`(덮는 화면 공통 훅을 lib에 두는 방식), `ConfirmDialog.tsx:27-43`(열 때 초점, `focusVisible: false`)
- 검증: typecheck, build, check. dev 헤드리스(CDP): 화면마다 열기 → `document.activeElement`가 화면 안, Tab 15번 동안 화면 밖으로 안 나감, Esc·뒤로로 닫기 → 연 버튼에 초점. 상세 → 원문 전체 → 닫기 → 상세 안에서 Tab이 됨. 412px 라이트·다크 스크린샷으로 터치로 열 때 초점 테두리가 생기지 않는지.
- 안 하는 것: 화면을 portal로 옮기기, 화면 모양 바꾸기, `SearchScreen`의 "카메라를 준비하고 있어요" 잠깐 화면(곧 바코드 화면으로 바뀜)
- 멈춤 조건: 형제 `inert` 방식으로 안 되는 구조가 나와 portal이 필요해지면.

### [x] 89. SearchScreen.tsx 나누기 (동작 그대로)
- 완료(2026-12-04): `SearchScreen.tsx` 717 → 337줄. 뗀 곳: `web/src/lib/search-results.ts`(adaptDrug·adaptHealthFood·healthFoodResults·결과 타입 + `groupSameName`을 healthfood-api에서 옮김, 83줄), `web/src/lib/use-search.ts`(검색 상태·검색 실행·바코드 결과 보이기·지우기 훅, 143줄), `web/src/components/SearchResults.tsx`(결과 목록 + 검색 위 안내 띠 `SearchNotices`), `HomeMedsCard.tsx`, `ConflictWarning.tsx`(`useConflictWarning` — `pairLabel`이 components에 있어 lib가 아닌 components에 둠). 계획에 없던 `SearchNotices`·`ConflictWarning`은 350줄을 넘어(415줄) 계획의 "넘으면 훅으로"에 따라 뗌. `check-search-results.mjs` 7건 추가(검사 8개). 안전망: 정부 서버 대신 고정 응답(가짜 의약품 3·영양제 4·DUR 금기 행)으로 12장면(홈, 검색 결과, 상세, 약 궁합 결과, 등록 뒤 금기 경고, 등록 후, 결과 없음, 서버 오류, 다시 찾기, 지우기, 바코드, TV 성분)을 고치기 전 2회 찍어 글자·픽셀이 같음을 확인한 뒤, 단계마다(5단계) 비교 → 글자 차이 0, 픽셀 차이 0. 바코드 숫자 넣기로 찾음/없음 따로 확인, 88 초점 검사 재실행 통과. 첫 JS 461.14kB(458→460→461, 88·89에서 +2.8kB).
- 목표: `web/src/components/SearchScreen.tsx`가 350줄 아래(지금 717줄)이고 화면·동작이 전과 같다. 떼어 낸 `healthFoodResults`(옛 이름 뒤로, 같은 이름 묶기)를 검사가 덮고 `npm run check`에 들어간다.
- 맥락: 코드 구조 P1 10번. 한 컴포넌트가 검색·바코드·등록·충돌 경고·결과·홈을 다 맡고, 최근 한 달 커밋 17번으로 가장 자주 바뀐다.
- 변경할 파일:
  - `web/src/lib/search-results.ts`(새) — `adaptDrug`, `adaptHealthFood`, `healthFoodResults`, 결과 타입, `groupSameName`(`healthfood-api.ts`에서 옮기고 import 고침. Node에서 읽히게)
  - `web/src/lib/use-search.ts`(새) — 검색어·결과·오류·영양제 늦게 오기 상태와 검색 실행 훅
  - `web/src/components/SearchResults.tsx`(새) — 의약품·영양제 구역과 결과 줄(`renderResult`)
  - `web/src/components/HomeMedsCard.tsx`(새) — 홈 내 약 요약 카드와 `homePairName`
  - `web/src/components/SearchScreen.tsx` — 위를 조합. 등록·충돌 경고는 남기거나, 350줄을 넘으면 훅으로
  - `scripts/gate-search/check-search-results.mjs`(새), `run-checks.mjs` 목록
- 참조: `/cc-ready-extras:refactor`(안전망 먼저, 단계마다 검증), `web/src/lib/med-name.ts`(순수 함수 + 검사)
- 검증: 단계마다 typecheck·build·check. dev 헤드리스로 고치기 전·후 같은 장면 스크린샷 비교(홈, 검색 결과 의약품·영양제, 검색 오류, 바코드 열기, 등록 뒤 충돌 경고, 결과 화면; mock 'pass'·오류 모드). 첫 화면 JS가 458kB에서 크게 늘지 않음.
- 안 하는 것: 짝 이름 함수 하나로 합치기, 안 쓰는 `info` 상태 지우기(둘 다 P2, 따로), 문구·모양 바꾸기
- 멈춤 조건: 나누다가 동작을 바꿔야 하는 곳이 나오면.

> **71~78: 시안 E 개편 (2026-11-28 승인 대기).** 아버님(60대, 폰 글자 크게) 사용에서 나온 문제: 약 이름·설명이 두세 줄로 꺾여 읽기 어렵고, 바코드가 흐리고 안 읽히고, 등록한 약은 상세를 못 본다. 디자인 시안 A~E 중 E(교차검증 반영안, KRDS 규칙 + NHS 건강 정보 표현)로 결정. 캔버스: https://claude.ai/artifact/Hsx8YfMiR9h63s94FAgMcX (보드 `E-Verified`).
>
> 순서: 기능(71 바코드 인식 → 72 못 찾음 안내 → 73 등록약 상세) → 글자 체계(74) → 화면(75 상세 → 76 내 약 → 77 검색 결과 → 78 홈). 기능이 먼저인 이유는 화면 개편 없이도 아버님이 바로 쓰는 문제라서. 상세를 화면 중 먼저 하는 이유는 73에서 내 약이 상세로 이어지기 때문. 작업마다 따로 검증한다. 브랜치는 `feat/redesign-e` 하나에서 작업별로 커밋하고, 71~73을 먼저 PR로 올린다.
>
> 조사로 확인한 것(2026-11-27~28):
> - 크롬 안드로이드는 폰 "글자 크기"를 웹에 적용하지 않는다. 따르게 하려면 `<meta name="text-scale" content="scale">`(크롬 146+)와 rem 글자를 같이 써야 하고 `:root`에 px 글자 크기를 두면 안 된다. 지금 글자 토큰은 전부 px(`web/src/App.css:17-23`, 큰 글씨 `:133-140`), 하드코딩 px 글자 2곳(`:1264`, `:1297`).
> - 바코드: html5-qrcode 2.3.8은 BarcodeDetector를 이미 기본으로 쓴다. 인식 실패의 주원인은 `qrbox: 280x160`(`web/src/components/BarcodeScanner.tsx:29`)로 그 칸만 잘라 그 크기로 디코딩하는 것. 해상도·렌즈 지정 없음(`facingMode`만), 포맷 17개 전부 시도. 라이브러리는 2023-04 이후 갱신 없음.
> - 바코드 앞자리(880 등)는 원산지가 아니다. "해외 제품"이라고 단정하지 않는다.
> - 영양제 바코드 API(식품안전나라 C005·I2570)는 활용신청이 필요하고 자료가 2018~2021년쯤에서 멈춤. 71~78 범위 밖.
> - 아버님 폰이 "더 크게" 보이는 진짜 원인은 아직 모름(앱 큰 글씨 / 크롬 기본 확대 / 삼성 화면 크기). 74 시작 전에 확인한다.

### [ ] 71. 바코드 인식 개선 (흐림·안 읽힘)
- 구현(2026-11-28), **실기기 확인 남음**: `BarcodeScanner.tsx` qrbox 제거, 형식 4개(EAN-13·EAN-8·UPC-A·CODE-128), `videoConstraints`(후면·1920×1080 희망·연속 초점), torch 지원 시 `ScanSheet.tsx` "손전등 켜기/끄기"(56px), 안내 문구. **계획과 달라진 점**: 라이브러리 소스를 보니 qrbox를 빼도 해상도는 그대로였다 — 카메라 칸의 *배치 폭*(폰 400px 안팎) 크기 캔버스에서 읽는다(`html5-qrcode/src/html5-qrcode.ts` `setupUi`·`createVideoElement`). 그래서 칸을 3배 폭으로 배치하고 `transform: scale(1/3)`로 보이게 했다(`LAYOUT_SCALE`). 안드로이드는 라이브러리가 이 큰 그림을 내장 BarcodeDetector로 넘긴다. 따로 내장 인식기 반복을 붙이는 안은 이것으로 필요 없어져 뺐다.
  - 측정(헤드리스 크롬 + 가짜 카메라 y4m 1280×720, EAN-13, 412px, 회당 초): 바코드가 영상 폭의 15%·22%·30%·37%·44%·74%일 때 — 고치기 전 `X·?·X·X·0.17·X`(74%는 가운데 칸 밖으로 잘림, 15·22%는 안 잼), 고친 뒤 모두 0.16~0.40. 운영 빌드(preview)도 같음. 개발 모드는 StrictMode로 영상이 두 개 생기지만 운영 빌드는 하나. 열고 닫기 10번(0~3초 간격) 앱 정상, 남은 영상 0, 다시 열면 켜짐. 콘솔에 라이브러리의 `play() interrupted` AbortError 1건(앱 영향 없음). typecheck·build 통과.
  - 남은 것: 가짜 영상은 초점·흔들림이 없다. 실제 흐림 개선과 손전등은 폰에서만 확인된다 → 71~73 끝나고 미리보기 배포로 아버님 폰 확인.
- 목표: 갤럭시(412dp)에서 의약품 상자 바코드(EAN-13)를 15cm 안팎 거리에서 지금보다 빨리 읽는다. 카메라 화면 전체에서 찾고(가운데 칸만 자르지 않음), 후면 주 렌즈·높은 해상도·연속 초점으로 연다. 손전등은 폰이 지원할 때만 버튼이 보인다. 카메라를 못 켰을 때·닫을 때 앱이 죽지 않는다(2026-11-13 재현 사례 유지).
- 맥락: 아버님 폰에서 화면이 흐리고 인식이 안 됨. 원인은 위 조사(qrbox 축소, 해상도·렌즈 미지정).
- 변경할 파일:
  - `web/src/components/BarcodeScanner.tsx` — `qrbox` 빼기(또는 화면 대부분 크기), `formatsToSupport`를 EAN-13·EAN-8·UPC-A·CODE-128로, `videoConstraints`에 `facingMode: 'environment'`·`width: { ideal: 1920 }`·`height: { ideal: 1080 }`·`advanced: [{ focusMode: 'continuous' }]`, 켜진 뒤 `getRunningTrackCapabilities()`로 torch 지원 여부 확인해 부모에 알림
  - `web/src/components/ScanSheet.tsx` — 손전등 켜기/끄기 버튼(지원할 때만, 56px), 안내 문구 "바코드를 화면에 크게 비춰 주세요"
  - `web/src/App.css` — 스캔 화면 버튼 모양(`--pc-*` 토큰)
- 참조: 지금 `BarcodeScanner.tsx`의 시작·정리 순서(`started.then(...)`), `ScanSheet.tsx`의 다시 켜기
- 검증: typecheck, build. 데스크톱 dev에서 카메라 시작·닫기 반복 10회 오류 없음. **아버님 폰 또는 갤럭시 실기기**에서 의약품 상자 5개를 고치기 전·후 각각 인식 시간(초)을 재 표로 남긴다(dev LAN 주소는 HTTPS가 아니라 카메라가 안 열릴 수 있음 → 배포 미리보기 주소 `wrangler pages deploy --branch feat-redesign-e`로 확인).
- 안 하는 것: 라이브러리 교체(네이티브 BarcodeDetector + `barcode-detector` 폴리필), 확대(zoom) 슬라이더, 여러 렌즈 중 고르기 화면
- 멈춤 조건: 실기기에서 고친 뒤에도 5개 중 2개 이상이 10초 안에 안 읽히면, 라이브러리 교체(안 B)로 갈지 묻는다. `deviceId`로 렌즈를 골라야 할 만큼 렌즈 문제가 확인되면 방법을 보여 주고 묻는다.

### [x] 72. 바코드 못 찾았을 때 안내 + 숫자 직접 넣기
- 완료(2026-11-28): `ScanSheet.tsx`가 조회 결과(`ScanOutcome`: found·not-found·invalid·error)에 따라 그 자리에서 안내(카메라 → 찾는 중 → 못 찾음/형식 아님/오류, 숫자 넣기 화면). 찾았을 때만 `SearchScreen.tsx` `handleScan`이 화면을 닫고 결과를 보여 준다. "제품 이름으로 찾기"는 닫고 검색칸에 초점. 손으로 넣은 번호가 8~14자리 숫자가 아니면 그 자리에서 알림(띄어쓰기·줄표는 빼고 찾음). 고정 문구 "영양제는 아직…" 제거. 안내가 바뀌면 제목에 초점(숫자 넣기는 입력칸). 검증: typecheck, build. 헤드리스 412px + 식약처 응답 가짜로 끼움(그 시각 실제 서버 504): 가짜 카메라로 찍기 → 못 찾음, 4자리 → 알림, 서버 500 → "식약처 서버가 잠시 응답하지 않아요…" + 다시 찾기 → 찾음(검색칸에 제품명, 화면 닫힘), 제품 이름으로 찾기 → 검색칸 초점. 라이트·다크+글자 크게 스크린샷, 가로 넘침 없음, 오류 없음. "형식 아님"은 카메라가 QR을 읽을 때만 나와 헤드리스로 화면을 띄우지는 않았다(코드 경로만 확인).
- 목표: 찍은 바코드가 식약처 자료에 없으면 "이 바코드는 식약처 자료에 없어요" 화면이 뜨고, ① 영양제·해외 제품은 바코드로 찾을 수 없다는 설명, ② "상자 뒷면 한글 표시의 제품 이름으로 찾아 보세요" + 이름 검색칸으로 가는 버튼, ③ 다시 찍기, ④ 바코드 숫자 직접 넣기가 있다. 바코드 형식이 아닌 것(QR 등)은 "약 상자의 바코드가 아니에요"로 따로 안내. 숫자 직접 넣기(13자리 등)도 같은 조회를 탄다. 스캔 화면 맨 아래 고정 문구 "영양제는 아직…"은 이 안내로 대신한다.
- 맥락: 지금은 형식 오류와 0건이 같은 문구(`web/src/components/SearchScreen.tsx:229-259` `handleScan`)라 왜 안 되는지 모른다. 해외 영양제는 원래 자료에 없는데 안내가 없다.
- 변경할 파일:
  - `web/src/components/SearchScreen.tsx` — `handleScan`에서 형식 오류 / 0건 / 요청 실패(`friendlyError`) 셋을 나눠 상태로
  - `web/src/components/ScanSheet.tsx` — 못 찾음 화면(시안 E ⑤), 숫자 넣기 칸(`inputmode="numeric"`)
  - `web/src/App.css` — 못 찾음 화면 모양
- 참조: 시안 E 보드 ⑤, `web/src/lib/errors.ts` `friendlyError`, `ResultSheet.tsx`의 안내 상자 모양
- 검증: typecheck, build. dev 헤드리스 412px: 숫자 넣기로 있는 의약품 바코드(조회 성공), 없는 번호(못 찾음 화면), 7자리 숫자(형식 안내), 라이트·다크·글자 크게 스크린샷, 뒤로 가기로 닫힘.
- 안 하는 것: 영양제 바코드 조회(C005·I2570 활용신청과 적중률 측정이 먼저), 바코드 앞자리로 원산지 추정
- 멈춤 조건: 없음(문구는 시안 E 그대로, 바꾸고 싶으면 리뷰 때)

### [x] 73. 등록한 약 상세 보기
- 완료(2026-11-28): `nedrug-api.ts` `getDrugBySeq`(item_seq는 일부 일치로도 걸려 "2021060" → 17건, 정확 일치만), `healthfood-api.ts` `getHealthFoodByReportNo`(PRDLST_REPORT_NO는 정확 일치만 옴, 일부 번호 → 0건). 운영 중계로 직접 호출해 확인: `item_seq=202106092` → 타이레놀정500 1건, `PRDLST_REPORT_NO=200400150831149` → 1건. `RegisteredList.tsx` 줄 전체가 버튼(꺾쇠), 누르면 상세를 바로 열어 "불러오고 있어요" → 받으면 식약처 상세로 바꿈. 받는 사이 닫았거나 다른 약을 열었으면 바꾸지 않는다(`setDetail` 함수형 갱신). 못 찾으면 저장된 이름·제조사·성분 + "다시 찾지 못했어요", 요청 실패면 `friendlyError` 문구 + "다시 불러오기". `DetailModal.tsx`: `SavedMedTarget`, `DetailActions.onCheck` 선택 사항으로, `onRemove`면 본문 맨 아래 빨간 테두리 "이제 안 먹어요 (내 약에서 빼기)"(`.btn--danger-outline`, 고정 바에 두지 않음 — 실수 방지). 확인 창 문구는 "내 약에서 뺄까요? / 빼기"로 통일. 줄 오른쪽 "지우기" 제거. `App.tsx`가 `setDetailTarget`을 넘김. 검증: typecheck, build. 헤드리스 412px, 요청을 운영 중계로 돌려(이 PC에서 dev 프록시 → 정부 서버가 연결 시간 초과) 실제 자료로: 의약품·영양제 상세 열림(아래 고정 바 없음, 빼기 버튼 있음), 예전 영양제(itemSeq 20190528) 대체 화면, 서버 500 → 오류 + 다시 불러오기 → 상세, 불러오기 전에 닫기 → 다시 안 열림, 빼기 → 확인 → 목록 3→2. 라이트·다크+글자 크게 스크린샷, 가로 넘침 없음, 오류 없음.
- 목표: 내 약 탭에서 약 줄을 누르면 검색 결과에서 여는 것과 같은 상세 화면이 열린다. 의약품은 `itemSeq`로, 영양제는 신고번호로 한 건을 다시 불러온다. 불러오지 못하면(예전 영양제는 `itemSeq`가 허가일자 `PRMS_DT`였음, 네트워크 실패) 저장된 이름·성분·제조사만 보여 주는 화면 + "식약처에서 최신 정보를 불러오지 못했어요" + 다시 시도. 상세 맨 아래에 "이제 안 먹어요 (내 약에서 빼기)" 버튼(확인 창을 거쳐 지움). 줄 오른쪽 "지우기" 버튼은 없앤다.
- 맥락: 지금 내 약 줄은 누르는 동작이 없다(`web/src/components/RegisteredList.tsx:123` `<div className="row">`). 오른쪽 "지우기"가 이름 폭을 줄여 두 줄 꺾임의 원인 중 하나.
- 변경할 파일:
  - `web/src/lib/nedrug-api.ts` — `getDrugBySeq(itemSeq)` (내부 `fetchDrugs`에 `item_seq=` 필터, 응답 `ITEM_SEQ` 정확 일치만)
  - `web/src/lib/healthfood-api.ts` — `getHealthFoodByReportNo(no)` (`fetchServicePage`에 `PRDLST_REPORT_NO=` 필터, 정확 일치만)
  - `web/src/components/DetailModal.tsx` — `DetailActions`에 `onRemove` 추가, 상세 맨 아래 빼기 버튼. 불러오기 실패용 대체 표시(새 target 종류 `{ kind: 'saved', med }` 또는 화면 안 분기 — 구현 때 작은 쪽)
  - `web/src/components/RegisteredList.tsx` — 줄을 `<button>`으로, 누르면 불러와 상세 열기, 줄 "지우기" 제거, 꺾쇠
  - `web/src/App.tsx` — 내 약 탭에서도 `setDetailTarget` 전달(지금은 SearchScreen만, `:154`)
- 참조: `searchDrugByBarcode`(정확 일치로 거르는 모양, `nedrug-api.ts:32-35`), `SearchScreen.tsx:528` 상세 열기, `RegisteredList.tsx:60-75` 지우기 확인 창
- 검증: typecheck, build. **첫 단계로** 운영 중계에 `item_seq=`·`PRDLST_REPORT_NO=` 필터 호출이 한 건을 정확히 돌려주는지 확인(안 되면 멈춤). dev 헤드리스: 의약품·영양제·예전 영양제(itemSeq를 날짜로 넣은 시드) 상세, 빼기 → 목록에서 사라지고 DUR 다시 대조, 뒤로 가기, 412px 라이트·다크·글자 크게.
- 안 하는 것: 예전 영양제 키를 신고번호로 바꾸는 이전 작업(스키마·데이터 변경), 상세 화면 디자인 개편(75)
- 멈춤 조건: 식약처·식품안전나라가 한 건 조회 필터를 지원하지 않으면 묻는다(이름 검색 후 거르기로 갈지). DB 스키마 변경이 필요해지면 묻는다.

### [ ] 74. 글자 체계: 폰 글자 설정 따르기 + 큰 글씨에서 안 깨지기
- 순서 변경(2026-11-29 사용자 결정): 아버님 폰 설정값을 받을 때까지 75~78(화면)을 먼저 한다.
- 목표: (1) `web/index.html`에 `<meta name="text-scale" content="scale">`, 글자 토큰을 rem으로(18px → 1.125rem 등, 하드코딩 2곳 포함). 크롬 146+에서 폰 글자 크기를 바꾸면 앱 글자도 따라 바뀐다. (2) 앱 설정은 "보통 · 크게" 그대로 두되 "크게"는 폰 설정 위에 곱해진다는 걸 설정 설명에 쓴다. (3) 아래 큰 글씨 깨짐 8곳을 고쳐, 폰 글자 최대 + 앱 "크게"에서 412px 가로 넘침·글자 잘림·겹침이 없다.
  - 하단 버튼 반 폭 2개 → 넘치면 위아래로(`App.css:332-337`)
  - `.compare-row .status` nowrap(`:470-478`, `:923`)
  - `.tag` 높이 26px 고정·nowrap(`:518-529`)
  - `.tabbar` 64px 고정(`:30`, `:239`) → 최소 높이
  - 입력+버튼 한 줄(`:1009`, `:1128`) → 넘치면 아래로
  - `.doc-table th` nowrap(`:974`)
  - `.family-meds` 70px 들여쓰기(`:1185`)
  - 내 약 지우기(`:1073-1085`, 73에서 없어지면 생략)
- 맥락: 아버님 폰은 글자를 크게 해 두셨는데 앱은 그 설정과 따로 논다. 앞으로는 폰 설정 하나로 맞춘다(토스 방식).
- 변경할 파일: `web/index.html`, `web/src/App.css`, `web/src/components/SettingsPage.tsx`(설명 문구), `DESIGN.md`(글자 단위 rem)
- 참조: `App.css:133-140` 큰 글씨 토큰, `DESIGN.md` 글자 단계
- 검증: typecheck, build. dev 헤드리스 412px에서 루트 글자 16px·20.8px(1.3배)·25.6px(1.6배)로 바꿔 홈·검색 결과·내 약·상세·설정·가족 화면 스크린샷, 가로 스크롤 여부를 `document.documentElement.scrollWidth`로 숫자 확인. 아버님 폰에서 폰 글자 크기를 바꿔 따라오는지.
- 안 하는 것: `env(preferred-text-scale)`(meta와 같이 쓰면 두 번 커짐), 앱 "쉬운 모드", 간격 토큰 rem 전환
- 멈춤 조건: **시작 전에 아버님 폰 설정값을 받는다**(폰 글자 크기 단계, 크롬 버전·접근성 "기본 확대", 삼성 "화면 크기", 앱 "큰 글씨" 켜짐). 폰 배율이 1.17보다 크면 rem 전환 후 앱이 지금보다 더 커지므로, 기준 본문 크기(18px 유지 / 16px로 내림)를 보여 주고 묻는다.

### [x] 75. 화면 E: 약 상세
- 완료(2026-11-29): 새 `web/src/lib/med-name.ts` `splitMedName`(끝 괄호를 뒤에서 벗겨 "수출용"·"수출명:…"은 notes, 성분 하나, 끝 용량 "500밀리그람"·"5/50밀리그램"·"2.5mg"). `DetailModal.tsx`: `DrugHead`(이름 크게 / 용량 / 성분·구분·notes, 성분 괄호가 없으면 식약처 주성분), `HealthFoodHead`, 내 약에서 열면 맨 위 `CautionCard`(빨강 "함께 드시면 안 되는 내 약이 있어요" / 노랑 "같은 종류의 내 약이 있어요", 짝 이름은 이름+용량), 한눈에 보기를 질문마다 카드로 나눠 "어디에 먹나요" → 빨간 "…하지 말 것"(5줄, 나머지는 '원문 전체 보기'에 있다고 안내 — 접지 않음) → "어떻게 먹나요". 접던 "식약처 원문 전체"는 한 줄 "식약처 원문 전체 보기 ›" + 펼친 채로 보이는 덮는 화면(`FullTextSheet`, 뒤로 가기로 닫힘). 제조사는 "더 알아보기"로, 주성분 칸은 제목 셋째 줄로 합침. 영양제 주의할 점도 첫 줄만이 아니라 앞부분 전체. `RegisteredList.tsx`가 내 약끼리 대조 결과에서 이 약의 짝을 넘김. 검증: typecheck, build, `node scripts/gate-search/check-med-name.mjs` 18건 통과 + 실제 이름 52개 눈으로 확인(엉뚱하게 나뉜 것 0). 헤드리스 412px(운영 중계로 실제 자료): 노비르정 → 빨간 카드에 심바로드정 20밀리그램, 타이레놀정 → "타이레놀정 / 500밀리그람 / 아세트아미노펜 · 일반의약품" + 노란 카드 써스펜(해열진통소염제), 오메가3 → 카드 없음. 원문 전체 열기 → 뒤로 가기로 상세로 복귀. 라이트·다크+글자 크게 스크린샷, 가로 넘침 없음, 오류 없음.
- 목표: 시안 E ④대로. 맨 위 제목 세 줄(제품명 크게 / 용량 보통 / 성분 작게), 그 아래 내 약과 충돌이 있으면 주의 카드(색 + "~하세요" 제목, NHS 방식), "어디에 먹는 약인가요", "주의 · 먹지 말아야 할 때"는 접지 않고 펼쳐 둔다. 식약처 원문 전체는 "식약처 원문 전체 보기"로 따로 연다. 맨 아래 빼기 버튼은 테두리 빨강(73). 면책 문구 유지.
- 맥락: 지금은 요약 + 원문 접기(`DetailModal.tsx:165-184`, `:397-400` `details.fold`). KRDS·GOV.UK·NHS 모두 꼭 봐야 할 내용은 접지 말라고 한다.
- 변경할 파일: `web/src/components/DetailModal.tsx`, `web/src/App.css`, 이름 나누기 순수 함수는 `web/src/lib/`에 새로(예: `med-name.ts` — "아모디핀에스정5/50밀리그램(암로디핀…)" → 이름·용량·성분)
- 참조: 시안 E ④, `MedsDurNotice.tsx` `shortMedName`·`pairLabel`, `DetailModal.tsx:502` `disclosure`
- 검증: typecheck, build. 이름 나누기 검사 스크립트 `scripts/gate-search/check-med-name.mjs`(실제 제품명 15건 안팎). dev 헤드리스 412px: 의약품·영양제·충돌 있는 약 상세, 라이트·다크·글자 1.3배·1.6배 스크린샷.
- 안 하는 것: 원문을 쉬운 말로 바꾸기, AI 해설 위치 바꾸기
- 멈춤 조건: 이름 나누기가 실제 제품명 15건 중 3건 이상 엉뚱하게 나뉘면 규칙을 보여 주고 묻는다.

### [x] 76. 화면 E: 내 약
- 완료(2026-11-29): `MedsDurNotice.tsx` 내 약 탭(`page`)일 때 케어 카드(`MedsCareCards`: 빨강 "같이 드시면 안 되는 약이 있어요" / 노랑 "같은 종류의 약이 겹쳐요", 짝은 "노비르정 + 심바로드정 20밀리그램" 굵게, 효능군, 할 일), 줄 배지 `MedBadge`("같이 드시면 안 됨 N건" / "같은 종류 겹침 N건", 높이 고정 없음). `RegisteredList.tsx` `MedRowBody`: 의약품 이름(22px) / 용량 / 성분·notes, 영양제 이름 / "영양제". 제조사는 줄에서 빼고 상세(더 알아보기)로. 가족 탭은 기존 모양 그대로(`page` 아닐 때, `MedFlag`). 검증: typecheck, build. 헤드리스 412px(운영 중계로 실제 DUR): 5개(노비르·심바로드 빨강, 타이레놀·써스펜 노랑, 오메가3 배지 없음), 1개(카드·배지 없음), 라이트·다크+글자 크게 스크린샷, 가로 넘침 없음, 오류 없음.
- 목표: 시안 E ③대로. 맨 위 케어 카드(충돌 짝 이름 + "의사나 약사에게 물어보세요"), 줄은 이름 세 줄 나누기 + 글자 배지("같이 주의 1건" 등) + 꺾쇠, 줄 전체가 누르는 영역(73).
- 맥락: 지금 `MedsDurNotice`(위 안내)와 `MedFlag`(줄 끝 "확인 필요")가 있지만 줄 오른쪽 공간을 써서 이름이 꺾인다.
- 변경할 파일: `web/src/components/RegisteredList.tsx`, `web/src/components/MedsDurNotice.tsx`, `web/src/App.css`
- 참조: 시안 E ③, `MedsDurNotice.tsx:17` `pairLabel`, `:30` `MedFlag`
- 검증: typecheck, build. dev 헤드리스: 20개 시드(68의 노비르·심바로드 빨강, 아세트아미노펜 노랑), 0개, 1개, 라이트·다크·글자 1.3배·1.6배.
- 안 하는 것: DUR 요청 방식(70), 목록 정렬·검색
- 멈춤 조건: 없음

### [x] 77. 화면 E: 검색 결과
- 완료(2026-11-29): `SearchScreen.tsx` 결과를 의약품·영양제 구역으로("의약품 7개", "영양제 0개" + "이 이름의 영양제는 찾지 못했어요", 영양제 받는 중이면 그 구역에 "영양제도 찾고 있어요"), 줄은 `renderResult`로 빼서 의약품 이름(22px) / 용량 / 성분, 영양제 이름 / 제조 / 같은 이름 신고 N건, 등록한 제품은 "이미 내 약" 배지. 줄 아래 버튼 둘은 그대로(계획에 없던 변경은 안 함). `--pc-chevron` 라이트 #BCB1A3(2.11:1) → #8A7E70(흰 바탕 3.96:1, 바탕색 3.62:1), 다크 #6B635A(2.68:1) → #8F857A(4.37:1). 덮는 화면 7곳 뒤로 버튼에 "뒤로" 글자(진한 보라, aria-label 대신 보이는 글자). `DESIGN.md` 꺾쇠 색·뒤로 버튼. 검증: typecheck, build. 헤드리스 412px(운영 중계): "타이레놀" 의약품 7·영양제 0, 타이레놀정에 "이미 내 약", "비타민D" 의약품 1·영양제 9 + 일부만 보여요, 없는 이름 → 결과 없음 안내. 상세 뒤로 버튼 "‹ 뒤로" 81px(글자 크게 86px). 라이트·다크+글자 크게 스크린샷, 가로 넘침 없음, 오류 없음.
- 목표: 시안 E ②대로. 의약품·영양제를 위아래 구역으로 나누고(구역 제목), 줄은 이름 세 줄 나누기 + 꺾쇠, 꺾쇠 색 대비 3:1 이상(`--pc-chevron` 라이트 `#BCB1A3`(약 2.1:1) → `#8A7E70`, 다크도 재계산), 이미 등록한 제품은 "이미 내 약" 배지, 뒤로 버튼은 "‹ 뒤로"처럼 글자를 같이.
- 맥락: NN/g(누를 수 있다는 표시), WCAG 1.4.11(그래픽 대비 3:1).
- 변경할 파일: `web/src/components/SearchScreen.tsx`(결과 부분 `:509-560`), `web/src/App.css`(`:51`, `:100` 꺾쇠 토큰, `.row`), 뒤로 버튼을 쓰는 덮는 화면들(`ScanSheet.tsx`, `DetailModal.tsx` 등 `topbar__back`), `DESIGN.md`(꺾쇠 색)
- 참조: 시안 E ②, `SearchScreen.tsx:522` `isRegistered`
- 검증: typecheck, build. 대비는 계산값을 적는다. dev 헤드리스: "타이레놀"(의약품만), "비타민D"(둘 다), 결과 없음, 라이트·다크·글자 1.3배·1.6배.
- 안 하는 것: 검색 정렬·필터, 결과 개수 늘리기
- 멈춤 조건: 없음

### [x] 78. 화면 E: 홈
- 완료(2026-11-29): 제목 "새로 산 약, 같이 먹어도 될까요?"(설명 줄 뺌), 칸 밖에 보이는 라벨 "약 이름으로 찾기" + 예시 "예: 타이레놀, 오메가3", 입력칸 테두리 `--pc-input-border`(라이트 #8A7E70 3.96:1, 다크 #8F857A, 모든 `.field`에 적용), 전체 폭 "상자 바코드 찍기"(보라 테두리), 내 약 요약 카드(`HomeMedsCard`, 누르면 내 약 탭: 짝이 있으면 빨강/노랑 "내 약 3개 중 같이 드시면 안 되는 짝 1개" + "노비르정 + 심바로드정 20밀리그램", 없거나 아직 모르면 "내 약 N개" + 이름 2개, 0개면 등록 안내), "TV에서 들은 성분 확인" 한 줄. 인사 카드·바로가기 타일·내 약 미리보기 줄과 그 CSS 제거. 사용법 문구도 "상자 바코드 찍기"로. **멈춤 조건 처리**: 홈에서 따로 대조하지 않고, 내 약 탭이 계산한 결과를 App이 갱신 신호와 함께 받아 같은 신호일 때만 쓴다(`RegisteredList` `onAmongResult`). 그래서 첫 화면 식약처 요청은 늘지 않고, 내 약 탭을 열기 전에는 짝 대신 개수만 보인다. 검증: typecheck, build. 헤드리스 412px(운영 중계): 0개 → 등록 안내, 3개 첫 열기 → "내 약 3개 / 노비르정, 심바로드정 외 1개"이고 DUR 캐시를 비운 상태에서 DUR 요청 0건, 내 약 탭 다녀오면 빨간 카드 + 짝, 카드 누르면 내 약 탭, 바코드 버튼 → 스캔 화면·카메라. 라이트·다크+글자 크게 스크린샷, 가로 넘침 없음, 오류 없음.
- 목표: 시안 E ①대로. 보이는 라벨 "약 이름으로 찾기" + 테두리 대비 3:1 이상 입력칸, 그 아래 전체 폭 "상자 바코드 찍기", 그 아래 케어 카드 요약(내 약 개수 + 충돌 있으면 짝 이름, 누르면 내 약 탭), TV 성분 찾기는 한 줄. 지금의 바로가기 타일 두 개(`SearchScreen.tsx:436-457`)와 인사 카드(`:361-370`)를 이 구성으로 바꾼다.
- 맥락: 고령자에겐 검색을 주된 이동 수단으로, 단계는 얕게(조사 근거). 쉬운 모드(D)는 버리고 한 가지 모양으로.
- 변경할 파일: `web/src/components/SearchScreen.tsx`, `web/src/App.css`. 홈 요약에 내 약끼리 대조 결과가 필요하면 `RegisteredList.tsx`의 `checkAmong`(`:27`)을 홈에서도 쓰도록 꺼낸다(`findConflictsAmong`은 캐시가 있어 두 번 불러도 요청이 겹치지 않는지 확인).
- 참조: 시안 E ①
- 검증: typecheck, build. dev 헤드리스: 내 약 0개·충돌 없음·충돌 있음, 라이트·다크·글자 1.3배·1.6배. 홈에서 내 약 대조 요청이 내 약 탭과 중복으로 나가지 않는지 네트워크 기록으로 확인.
- 안 하는 것: 하단 탭 구성 바꾸기, 가족 화면·설정 화면 개편(이번 범위는 아버님이 쓰는 네 화면)
- 멈춤 조건: 홈 요약 때문에 첫 화면 열 때 식약처 요청이 늘어나면(캐시 없을 때) 요약을 "내 약 N개"만으로 줄일지 묻는다.

> 66~69는 60~65 뒤 다시 매긴 사용 평가(2026-11-21, 74/100)에서 남은 감점이다. 순서는 작은 버그부터: 67(검색어 특수문자) → 66(노인주의 상자) → 68(내 약 개수) → 69(처리방침, 사용자 입력 필요). 각각 따로 검증한다. 60~65는 PR #14로 올렸고 운영 배포는 사용자 폰 확인 뒤에 한다.
>
> 조사(2026-11-21, 운영 중계에 직접 요청):
> - 영양제(I0030, 조건이 주소 경로에 들어감): `/`(`%2F`)는 404 또는 12초 뒤 504, `%`(`%25`)는 406, `?`(`%3F`)는 12초 뒤 504. `&`·`+`·`#`·`\`는 그 글자에서 잘린 것처럼 동작("비타민D&K" = "비타민D" 1305건). `(`·`,`는 글자 그대로 찾음.
> - 의약품(`item_name=` 쿼리): `/`·`?`는 0건(정상 응답), `%`는 12초 뒤 504.
> - 노인주의 자료 중 식약처 문구(`PROHBT_CONTENT`)가 있는 행은 약 5%(65 조사). 아스피린·이부프로펜 같은 흔한 진통소염제도 대상이라 상자가 자주 뜬다.
> - 내 약 10개 상한의 근거는 "60대 평균 복용약 5~7개, UI 안정성"(`docs/product-design.md:118`, 출처 없음). 같은 값이 서버 `web/functions/api/family/[[path]].ts:117` `MAX_MEDS`에도 있다(부모님 약 올리기 상한).
> - 처리방침에 들어갈 사실(코드 기준): 내 약·설정·판정 캐시는 기기 안(IndexedDB)에만. 가족 연결 시 서버(Cloudflare D1)에 표시 이름·약 목록(이름·성분·제조사)·마지막 사용 시각·토큰 해시, 함께 보는 가족은 Google 계정 고유 ID·메일·이름·세션 해시. AI 해설은 내 약 이름·성분과 확인한 제품을 Google Gemini로 보냄(이름·기기 정보는 안 보냄, `web/src/lib/promptBuilder.ts`). AI 해설 횟수 제한에 IP를 KV에 이틀 보관(`web/functions/api/llm.ts:45-50`). 분석·광고 도구 없음. 배포 번들에 Gemini 키 없음(`web/dist` 검색).
> - 법령(법률 자문 아님): 복용 약 목록은 제23조 민감정보로 보는 게 안전, 국외 보관·위탁은 처리방침에 이전 국가·받는 자·항목·시기·방법을 적어야 함(제28조의8, 제30조). 자세한 근거는 `research_notes/약똑똑 다음 개선 아이디어/regulation_risks.md` 3절. Gemini 무료 사용분은 보낸 내용을 Google이 제품 개선에 쓸 수 있고 유료(결제 계정 연결)는 안 씀(Gemini API 추가 약관 보관본) — 지금 어느 쪽인지 확인 안 함.

### [x] 66. 노인주의 상자를 짧게 접기
- 완료(2026-11-21): `ResultSheet.tsx` 노인주의 상자에 제목·"드시기 전에…"만 두고 성분과 원문은 `details.disclosure` "왜 그런지 보기" 안으로(원문 앞에 "식약처 안내 원문:"), `App.css` `.elderly-box__more`. 색은 그대로(`DESIGN.md:213` Caution Amber는 경고 안내 띠에도 씀). 검증: typecheck, build. dev + 헤드리스 412px 운영 자료: 에나폰정 접힘 156px → 펼침 357px(라이트), 접힘 236px(다크·글자 크게), 펼침 버튼 56px·18px(글자 크게 64px·21px), Enter로 펼침, 초점 테두리 보임, 가로 넘침 없음. 페니라민정은 성분만, 노비르정은 상자 없음.
- 목표: 결과 화면의 노인주의 상자가 기본으로 두 줄("65세 이상 어르신은 주의가 필요한 약이에요" + "드시기 전에 약사나 의사에게 물어보세요.")만 보이고, "왜 그런지 보기"를 누르면 성분 이름과 식약처 문구(있으면 "식약처 안내 원문" 표시를 붙여)가 펼쳐진다. 펼침 버튼은 터치 영역 56px, 18px, 키보드로 열린다. 412px 라이트·다크·글자 크게에서 넘침 없음.
- 맥락: 흔한 약에도 자주 떠서 판정 카드 아래가 길어지고, 원문에 "신중투여" 같은 전문 용어가 섞여 있다. 정보는 남기되 처음 보이는 양을 줄인다.
- 변경할 파일:
  - `web/src/components/ResultSheet.tsx` — 노인주의 상자 안 성분·원문을 `<details>`로 감싸기
  - `web/src/App.css` — 필요하면 `.elderly-box` 안 펼침 모양
- 참조: `web/src/components/DetailModal.tsx:502-503`의 `details.disclosure`(접기 모양), `:397-400`의 `details.fold`
- 검증: typecheck, build. dev + 헤드리스 412px로 에나폰정(원문 있음)·페니라민정(성분만)·노비르정(상자 없음) 확인, 펼치기 전후 스크린샷(라이트·다크·글자 크게), Tab·Enter로 펼침.
- 안 하는 것: 원문을 쉬운 말로 바꾸기(AI·용어표), 나이 설정으로 상자 숨기기(자녀가 부모님 약을 볼 때도 써서), 색 바꾸기
- 멈춤 조건: `DESIGN.md`가 노랑 상자를 판정 노랑과 따로 쓰지 말라고 하면 색을 어떻게 할지 묻는다.

### [x] 67. 검색어에 `/`·`%`·`?`가 있어도 검색되게
- 완료(2026-11-21): 새 `web/src/lib/search-query.ts`(`healthFoodQuery` `/ % ?`, `drugQuery` `%` — 나눈 조각 중 가장 긴 것, 비면 요청 안 함), `searchHealthFood`·`searchDrug`에서 사용. 검증: typecheck, `scripts/gate-search/check-search-query.mjs` 13건 통과. dev(5174) + 헤드리스, 운영 중계: "비타민D/K" 2.7초 9줄(영양제 "비타민D"로 요청), "100%" 2.2초 19줄, "오메가3?" 2.6초 9줄, 오류 없음. 고치기 전 같은 검색어는 504·406(위 조사).
- 목표: 영양제 검색에서 `/`·`%`·`?`가 든 검색어(예: "비타민D/K", "100%")가 오류나 12초 대기 없이 결과를 보여 준다. 그 글자로 나눈 조각 중 가장 긴 것으로 찾는다("비타민D/K" → "비타민D"). 조각이 모두 비면 요청하지 않고 결과 없음. 의약품 검색도 `%`를 같은 방식으로 처리해 504가 나지 않는다(`/`·`?`는 지금도 0건으로 정상 응답이라 그대로 둔다).
- 맥락: 지금은 영양제 `/`·`?`가 12초 뒤 "응답이 늦어요", `%`는 오류로 보여 어르신이 서버 문제로 오해한다.
- 변경할 파일:
  - `web/src/lib/healthfood-api.ts` — `searchHealthFood`에서 검색어 다듬기
  - `web/src/lib/nedrug-api.ts` — `searchDrug`에서 `%` 다듬기
  - (다듬는 함수는 둘이 같이 쓰면 `web/src/lib/` 안 작은 순수 함수로)
- 참조: `web/src/lib/dur-match.ts`(Node로 바로 검사하는 순수 함수), `scripts/gate-search/check-efficacy.mjs`(검사 스크립트 모양)
- 검증: typecheck, build. 새 `scripts/gate-search/check-search-query.mjs`(다듬기 규칙 6건 안팎). 운영 중계에 다듬은 검색어로 요청해 200 확인. dev 헤드리스에서 "비타민D/K"·"100%" 검색 결과 화면.
- 안 하는 것: `&`·`+`·`#`(지금도 응답은 옴), 바코드 검색, 검색 결과 정렬
- 멈춤 조건: 가장 긴 조각 규칙이 흔한 제품 이름에서 엉뚱한 결과를 내면 규칙을 묻는다.

### [x] 68. 내 약 등록 상한 10개 → 20개
- 완료(2026-11-22): `web/src/lib/db.ts` `MAX_MEDICATIONS`·`web/functions/api/family/[[path]].ts` `MAX_MEDS` 20(함수는 타입체크 대상이 아니라 직접 읽어 확인, 값 한 줄만 바뀜), `docs/product-design.md:49,118`·`PRODUCT.md:33`, `family.ts` 주석. `MAX_BODY_BYTES` 32KB는 그대로 — 실제 영양제 690건으로 잰 결과 가장 긴 20개를 모아도 약 6,500자. 검증: typecheck, build. dev + 헤드리스: 20개 시드 → "등록한 약 20/20", 노비르·심바로드 빨강과 아세트아미노펜 두 개 노랑, "최대 20개까지" 안내, 21번째 등록 시 "내 약은 20개까지 등록할 수 있어요…" 알림, 412px 라이트·다크·글자 크게 넘침 없음. **멈춤 조건에 걸림**: 첫 대조 12.6초. 그러나 10개도 12.6초(4회 번갈아 측정)였고, DUR 요청의 15~30%가 중계 시간 제한(6초×2)에 걸려 504 — 개수와 무관한 기존 문제. 사용자 결정(2026-11-22): 20개 유지, 요청 나눠 보내기는 70으로.
- 목표: 내 약을 20개까지 등록할 수 있고, 21번째에 지금과 같은 안내가 나온다. 부모님(가족 구성원)이 20개를 서버에 올려도 거절되지 않는다. 내 약 탭 20개에서 충돌 안내와 줄 표시가 나온다.
- 맥락: 약이 많은 어르신은 10개를 넘을 수 있다. 10개 근거는 출처 없는 추정이다.
- 변경할 파일:
  - `web/src/lib/db.ts` — `MAX_MEDICATIONS` 값만 (`this.version(N)` 블록은 안 건드림, 스키마 변경 없음)
  - `web/functions/api/family/[[path]].ts` — `MAX_MEDS` 같은 값 (`MAX_BODY_BYTES` 32KB 안에 드는지 계산)
  - `docs/product-design.md:118`, `PRODUCT.md:33` — 상한 숫자
- 참조: 문구는 `MAX_MEDICATIONS`를 이미 씀(`RegisteredList.tsx:118,152`, `errors.ts:51`)
- 검증: typecheck, build. 함수는 타입체크 대상이 아니라 직접 읽어 확인. dev 헤드리스: 20개 시드 → 표시 "20/20", 21번째 등록 안내, 첫 대조 시간(식약처 요청 최대 40건) 측정, 412px 목록 스크린샷. 운영 배포 때 함수와 앱을 같이 올린다(앱만 먼저 가면 11~20개째 부모님 약 올리기가 서버에서 거절됨).
- 안 하는 것: 상한 없애기, 목록 검색·정렬
- 멈춤 조건: 20개 첫 대조가 10초를 넘거나 식약처 요청이 거절되면 숫자를 다시 묻는다.

### [ ] 70. 식약처 DUR 요청을 나눠 보내 시간 초과 줄이기
- 목표: 내 약 20개 첫 대조(캐시 없음)에서 DUR 요청 실패(504)가 지금보다 줄어 "확인하지 못했어요"가 덜 나온다. 같은 시간대에 고치기 전·후를 번갈아 3회 이상 재서 실패 건수와 걸린 시간을 표로 남긴다. 결과 화면(약 하나 확인)이 느려지지 않는다.
- 맥락: 68 검증에서 첫 대조 12.6초, DUR 요청 15~30%가 중계 시간 제한(6초×2)에 걸려 504. 노비르·심바로드 금기 짝이 이 때문에 빨강 대신 "확인 못 함"이 된 회차가 있었다. 지금은 약마다 금기·효능군 요청을 한꺼번에 보낸다(`web/src/lib/dur.ts:196-199` `fetchDurAll`, 20개면 40건 동시).
- 조사(2026-11-22 0시 무렵, 운영 중계에 node로 직접): 동시 40건 → 실패 40/40, 16/40. 6건씩 → 25/40. 4건씩 → 4/40(66.6초·57.9초 걸림). 한 건 중앙값도 4~12초라 **정부 서버 자체가 느린 시간대였고, 동시 요청이 원인인지는 확인 안 됨**. 낮 시간에 다시 재는 것이 첫 단계.
- 승인(2026-11-22 00:30). 그 시각 DUR 한 건씩 3번도 모두 12초 뒤 504라 측정을 미룸. 측정 스크립트 `scripts/gate-search/measure-dur-concurrency.mjs`(A 동시 40, B 6건씩, C 동시 40 + 실패만 다시, D 6건씩 + 실패만 다시)를 넣었다. 00:31 실행: A 실패 40/40(12.2초), B 16/40(58.1초) — 같은 방향이지만 서버가 느린 때라 결론으로 쓰지 않는다. 다음 세션은 낮에 이 스크립트를 2~3번 돌리는 것부터.
- 변경할 파일:
  - `web/src/lib/dur.ts` — `fetchDurAll`에서 동시 요청 수 제한(예: 6), 실패한 약만 한 번 더 부르기 중 측정으로 고른 것
- 참조: `web/functions/api/nedrug/[[path]].ts`의 재시도(6초×2), `dur.ts`의 `inflight`(같은 요청 합치기)
- 검증: typecheck, build, 기존 `scripts/gate-search/check-dur-*.mjs`. scratchpad의 측정 스크립트로 낮 시간 동시 40건·6건씩·실패만 다시 부르기 비교. dev 헤드리스: 20개 첫 대조 시간·확인 못함 여부, 결과 화면 한 건 확인 시간.
- 안 하는 것: 중계 함수 시간 제한 바꾸기, 식약처 자료를 미리 받아 두기, 화면 문구
- 멈춤 조건: 낮 시간 측정에서 동시 요청 수와 실패가 관계없으면(한 건씩도 비슷하게 실패) 고칠 방향을 다시 묻는다. 나눠 보내서 첫 대조가 20초를 넘으면 묻는다.

### [ ] 69. 개인정보 처리방침 페이지
- 목표: 설정 "알아 두세요"와 가족 연결 동의 창에서 "개인정보 처리방침"을 누르면 앱 안 페이지가 열린다. 페이지에 쉬운 말로: 무엇을 어디에 저장하나(기기 안 / 가족 연결 시 서버), 왜, 얼마나 보관하나(연결을 끊거나 그룹을 지울 때까지, AI 횟수용 IP 이틀), 누구에게 맡기나·해외 이전(Cloudflare, Inc. 미국 — 저장, Google LLC 미국 — AI 해설, 항목·시기·방법), 지우는 법(약 삭제, 연결 끊기, 브라우저 데이터 지우기), 문의처, 시행일. 18px, 다크·글자 크게, 뒤로 가기로 닫힘.
- 맥락: 공개 출시 전 필수이고, 가족 기능은 이미 다른 사람의 약 목록을 해외 서버에 둔다. 리서치 보고서가 공개 전 과제로 꼽았다.
- 변경할 파일:
  - `web/src/components/PrivacyPage.tsx` (새) — 처리방침 본문
  - `web/src/components/SettingsPage.tsx` — "알아 두세요"에 링크
  - `web/src/components/FamilySettings.tsx` — 동의 창에 링크
  - `web/src/App.tsx` — 페이지 열기(기존 덮는 화면 방식에 맞춰)
  - `web/src/App.css` — 필요하면 본문 모양
- 참조: `web/src/components/SettingsPage.tsx`(페이지 구성), 사용법 창(설정 "도움말")이 여는 방식, 동의 창 문구 `FamilySettings.tsx:60-93`
- 검증: typecheck, build. dev 헤드리스: 설정·동의 창에서 열기, 뒤로 가기, 412px 라이트·다크·글자 크게 스크린샷. 본문의 사실(저장 항목·보관·전송 항목)을 코드와 한 줄씩 대조해 결과를 적는다.
- 안 하는 것: 민감정보 별도 동의 체크 바꾸기, 자동 삭제 규칙, 부모님의 특정 자녀 내보내기, 법률 검토(본문 끝에 "검토 전 초안"이라고 내부에만 적고 화면엔 안 씀)
- 멈춤 조건: 사용자에게 받아야 할 것 — (1) 문의처로 화면에 보일 이름·연락 수단, (2) Gemini를 결제 계정으로 쓰는지(무료면 "Google이 서비스 개선에 쓸 수 있음"을 적어야 함), (3) 시행일. 받기 전에는 이 항목을 시작하지 않는다.

> 12~17은 재디자인 배포 후 사용자 확인에서 나온 것이다(2026-11-12). 결정: 바코드는 의약품부터, TV 성분은 20개 정도 + 표 밖 성분 글자 찾기, 정보 줄 구분은 줄 나누기, 앱 업데이트 즉시 반영. 디자인 점검은 이 작업 뒤에 사용자가 따로 한다.

> 18~21은 디자인 점검(2026-11-12, `.impeccable/critique/2026-11-12T13-43-44Z__web-src-app-tsx.md`, 26/40)의 P0과 P1이다. 사용자 결정: 판정 정확도 먼저, 상세 요약은 식약처 원문 발췌, 범위는 P0과 P1 4건. 18번부터 순서대로 하고, 각각 따로 검증한다.

> 22~23은 전체 점검(2026-11-13, `.impeccable/critique/2026-11-13T03-10-57Z__web-src-app-tsx.md`, 진단 24/40, 기술 점검 14/20, 기능 점검)의 P0 2건이다. 사용자 결정: 틀은 유지하고 다듬기, P0 2건 먼저. 22번부터 하고 각각 따로 검증한다.

> 24~27은 사용자 확인(2026-11-13)에서 나온 것이다: "신고 정보와 기준규격 보기 위에 여백이 많다", "한눈에 보기가 딱딱해서 어르신이 안 읽을 것 같다", "'내 약과 확인'이 음식 '약과'처럼 읽힌다, 전체를 쉬운 말로", "영양제끼리 '비교할 수 없어요'면 어떻게 하나". 대부분 50대 이상이 쓸 것으로 본다. 결정은 아래 각 항목에 적는다.

> 29~31은 배포를 Vercel에서 Cloudflare Pages로 옮기고 `pill.hgko.dev`를 붙이는 작업이다(2026-11-13 사용자 결정). 이유: 광고 계획이 있는데 Vercel Hobby는 비상업용만 허용(https://vercel.com/docs/limits/fair-use-guidelines), 아직 쓰는 사람이 없어 주소가 바뀌어도 등록약 데이터 이전이 필요 없음, 부모님께는 옮기고 도메인까지 붙인 뒤 드린다. `hgko.dev` DNS는 이미 Cloudflare에 있다. 방법 비교: (A) Cloudflare Pages + GitHub 연결 — 지금처럼 push하면 자동 배포, 브랜치 미리보기 있음 **(추천)** / (B) Pages 직접 올리기(wrangler) — 배포를 손으로 해야 하고 wrangler 설치 필요 / (C) Vercel Pro 유지 — 코드 그대로지만 유료. 29 → 30 → 31 순서로, 각각 따로 검증한다.

> 32~33은 AI 해설 서버 함수 `/api/llm`에 서버 쪽 호출 제한을 넣는 작업이다(2026-11-14 사용자 승인 "추천대로"). 이유: 지금은 기기 브라우저 안 하루 5회 제한(`web/src/lib/llm.ts:15`)뿐이라 주소를 아는 사람이 직접 계속 부르면 모두가 함께 쓰는 Gemini 무료 한도를 혼자 다 쓸 수 있다. 조사: Cloudflare Rate Limiting 바인딩은 Workers 전용이고 Pages는 지원 안 함(cloudflare-docs `workers/static-assets/migration-guides/migrate-from-pages.mdx` 호환표 ❌, Pages 설정 키 목록에도 `ratelimits` 없음). `pill.hgko.dev`가 DNS only라 zone WAF 속도 제한 규칙도 못 쓴다. 방법 비교: (A) Pages KV에 IP별 하루 횟수 저장 + 출처(Origin) 확인 — 설정 파일 하나와 함수 수정으로 끝, KV 무료 등급 안(쓰기 하루 1,000, 읽기 10만), 다만 KV는 반영이 최대 60초 늦어 한꺼번에 몰아 부르면 몇 번 더 통과할 수 있음 **(추천)** / (B) Durable Object로 정확히 세기 — 정확하지만 Worker를 따로 만들어 묶어야 해서 이 규모엔 과함 / (C) 출처 확인만 — 가장 단순하지만 curl처럼 헤더를 꾸미면 그대로 뚫림 / (D) Turnstile 사람 확인 — 60대에게 단계가 늘어 제외. 32 → 33 순서로, 각각 따로 검증한다.

#### 전체 점검에서 남은 것 (이번 범위 밖, 다음 계획 후보)
- P1 검색: 종류별 10건에서 말없이 잘림(`nedrug-api.ts:26`, `healthfood-api.ts:157`), 실패와 "검색 결과가 없어요"가 함께 뜸(`SearchScreen.tsx:186-190`), ~~요청 시간 제한 없음~~ (58에서 해결), 검색 중 X나 새 검색어가 이전 검색을 취소하지 않음.
- P1 등록과 판정: 등록할 때 내 약끼리 금기를 알리지 않음. 약 0개일 때 진한 버튼이 "내 약과 확인". 새 동작이라 설계부터.
- P1 뒤로 가기: ~~기기 뒤로 가기가 덮는 화면을 닫지 않고 앱을 벗어남~~ (40에서 해결). 탭을 오가면 검색이 사라짐(`App.tsx:47`).
- 기술 점검 P1: 덮는 화면 초점 관리, 목록 줄 초점 테두리 잘림(`App.css:415-422`), 다크 주 버튼 hover 1.86:1(`App.css:353`).
- 대비 부족 3건: `.dont-box__title` 4.35:1, `.recall__title` 4.35:1, 성분 입력칸 안내 글씨 4.34:1.
- 그 밖: 읽는 문장 15~16px 여러 곳, 앱 아이콘이 초록 체크, AI 해설 답이 버튼 줄 아래 화면 밖에 생김, 등록 한도 안내가 화면 밖에 뜸, 검색어의 `/`와 `%`로 영양제 검색 실패, AI 하루 횟수가 UTC 기준, 바코드 라이브러리가 첫 화면 묶음의 48%.
- 22번에서 미룬 것: 식약처 응답에 `body`가 없거나 오류 코드일 때 0행으로 보고 24시간 저장하는 문제(`dur.ts`의 `fetchDurPage`). 접속이 돌아오면 0건 응답과 오류 응답의 실제 모양을 확인한 뒤 고친다. 그때 `check-dur.mjs`도 다시 돌린다.
- 의심(원자료나 기기가 있어야 확인): 복합제 가짜 빨강(`dur-match.ts:66-69`), iOS 16.4 미만에서 lookbehind 정규식(`ingredient-alias.ts`), `DUR_SEQ` 중복 시 행 합쳐짐.

> 아래 4개는 `docs/designs/tv-claim-check.md` 추천안 B(TV 말 확인)를 나눈 것이다. 위에서부터 순서대로 한다.

> 아래 7~11은 앱 전체 재디자인이다. 방향: 앱 표준(토스·카카오뱅크·애플 건강·네이버 앱 수준). 확인용 시안 `.impeccable/mocks/canon-app.html`, 방향 계약 `.impeccable/surfaces/web-src-app-tsx.md`, 제품 정의 `PRODUCT.md`. 모든 작업 공통: 기능·문구 의미·결과 4색 의미·면책 문구는 그대로, 문장이 단어 중간이나 "안 / 돼요"처럼 어색하게 끊기지 않게(구절은 줄바꿈 안 되는 공백으로 묶음), 말줄임으로 결과를 자르지 않는다. 본문 18px 이상, 터치 56px 이상, AA 대비, 라이트·다크, 412px 폭.

#### 결정 (2026-11-11 승인 시 추천안으로 확정)
- 성분 기능성 문구 출처(설계 미결 1): 추천은 **데이터에서 뽑기**(그 성분이 대표 품목인 제품들의 `PRIMARY_FNCLTY` 중 가장 흔한 문구)다. 고시·인정 원문을 찾는 안은 출처 조사가 따로 필요하다.
- 별칭표 범위(설계 미결 2): 추천은 **시험한 5개로 시작**하는 것이다. 홍삼·프로바이오틱스·콘드로이친·MSM·코엔자임Q10은 정규식을 데이터로 검증한 뒤 따로 추가한다.

#### 따로 발견한 것
- 1~4번 중 발견한 4건은 위 5·6번 작업으로 옮겼다.

> 45~48은 가족 연결의 관리자 키를 **Google 로그인 계정**으로 바꾸는 작업이다(2026-11-15 사용자 결정: "관리자 키 말고 계정으로, 내 계정으로 들어가면 관리자로 보이게, 다른 계정에 관리자 권한도 주게"). 결정: Google 로그인만(아이디·비밀번호·카카오 없음), **부모님(구성원)은 로그인 없이 초대 코드 그대로**, 관리자·보는 사람(자녀·아내)만 로그인, 아내와의 첫 테스트는 이 작업 뒤. 관리자 키 방식(41~44, 커밋 `7571afb`)은 운영 배포 전이라 없앤다. 운영 D1 `pill-check-family`(APAC)에는 0001만 적용돼 있고 데이터는 없다.
> 조사: Google Identity Services(GIS) 버튼을 누르면 브라우저 콜백으로 ID 토큰(JWT, `credential`)이 오고, 서버는 Google 공개키(JWKS)로 서명을 확인하고 `iss`가 `accounts.google.com`/`https://accounts.google.com`, `aud`가 우리 클라이언트 ID, `exp`가 지나지 않았는지 본다. 사용자 식별은 이메일이 아니라 `sub`로 한다(developers.google.com/identity/gsi/web/reference/js-reference, /identity/openid-connect/openid-connect). ID 토큰 수명은 1시간이라 세션은 우리가 따로 만든다. 리다이렉트 방식(`ux_mode: redirect`, `login_uri` POST + `g_csrf_token` 쿠키 확인)도 있다. **iOS 홈 화면 앱에서 GIS 팝업이 제대로 돌아오는지는 확인 안 함** — 46의 멈춤 조건.
> 방법 비교: (A) GIS 버튼(팝업·콜백) + Pages Function에서 직접 ID 토큰 검증(WebCrypto RS256) + 우리 세션 토큰(지금처럼 `Authorization: Bearer`, `localStorage`) — 새 서비스 없음, 기존 토큰 방식과 같음 **(추천)** / (B) GIS 리다이렉트 방식 + 쿠키 세션 — 인앱 브라우저·iOS에 더 강할 수 있으나 CSRF 쿠키 처리와 쿠키·Bearer 두 방식이 섞임. (A)에서 iOS가 안 되면 그때 검토 / (C) Firebase Auth·Supabase·Clerk 같은 인증 서비스 — 검증 코드는 줄지만 서비스·SDK가 늘고 사용자 정보가 또 다른 해외 서비스에 저장됨 / (D) 아이디·비밀번호 직접 가입 — 사용자 결정으로 제외.
> 첫 관리자 정하기: 배포 후 사용자가 `pill.hgko.dev/?admin`에서 Google로 한 번 로그인 → 운영 DB의 계정 목록을 조회해 사용자 본인임을 확인받은 뒤 그 행의 역할을 `admin`으로 바꾸는 명령을 1회 실행. 다른 안(이메일을 Pages 변수로 두기)은 사용자가 설정할 값이 하나 더 늘어 제외. 그 뒤로는 관리자가 화면에서 다른 계정에 관리자를 준다.
> 리서치 보고서(`reports/약똑똑 다음 개선 아이디어.md`)의 공개 전 보완점 중 **연결 전 안내·동의**(무엇이·어디에·누가·마지막 사용 시각·관리자 열람·끊는 법)는 부모님 설치 전에 필요해 47로 넣는다. 부모의 특정 자녀 내보내기, 마지막 사용 시각 끄기, 자동 삭제 기간, 처리방침 페이지는 공개 출시 전 과제로 미룬다.
> 45 → 46 → 47 → 48 순서로, 각각 따로 검증한다. 실제 Google 로그인은 자동화 브라우저로 할 수 없어(구글이 막음) 서버 검증은 로컬 테스트 키로, 실제 로그인은 사용자가 폰·PC에서 확인한다.

### [x] 45. 가족 서버: Google 로그인·세션·계정 역할, 관리자 키 없애기
- 완료(2026-11-15, 로컬): 함수 임시 tsconfig 타입체크 통과. 로컬 D1에 0002 적용 후 `wrangler pages dev dist` + scratchpad 시험용 JWKS 서버(:8799, 테스트 RSA 키)로 시나리오 47개 통과 — 정상 토큰 로그인, 위조 서명·aud·iss·만료·없는 kid·HS256·서명 없음·모양 틀림 거절, 일반 계정 관리자 경로 403·세션 없음 401·예전 `X-Admin-Key` 안 통함, 관리자 지정(DB 1회) 후 200, 관리자 주기·빼기·마지막 관리자 보호, 초대 미리보기(코드 안 씀), 보는 사람 초대 로그인 없음 → `login_required`(코드 그대로) → 로그인 후 연결, 같은 계정 중복 없음, 그룹 격리, 구성원은 로그인 없이 기기 토큰, 기기 토큰·세션 토큰 섞어 쓰기 거절, 다시 잇기(구성원만), 로그아웃·세션 만료 401, 관리자가 뺀 보는 사람. 실제 Google 공개키 주소에서 받는 것은 48에서 운영으로 확인. 계획과 달라진 점: 응답 오류 코드 `bad_session`(세션)·`bad_credential`(ID 토큰)·`last_admin` 추가, 관리자 그룹 목록의 보는 사람 행에 계정 메일(`accountEmail`)을 붙임, 다시 잇기 초대는 구성원만 허용. 로컬 `.dev.vars`에서 `FAMILY_ADMIN_KEY`를 지우고 시험용 Google 값으로 바꿈.
- 목표: 로컬(`wrangler pages dev`)에서 시나리오 스크립트가 모두 통과한다 — 테스트 키로 서명한 ID 토큰으로 로그인하면 세션 토큰을 받는다 → 서명·`aud`·`iss`·`exp`가 틀린 토큰은 401 → 일반 계정은 관리자 경로 403, 관리자 계정은 그룹·초대·빼기 가능 → 관리자가 다른 계정에 관리자를 주고 뺄 수 있고 마지막 관리자는 못 뺀다 → 보는 사람 초대 코드는 로그인 없이 쓰면 `login_required`(코드는 쓰이지 않음), 로그인하고 쓰면 그 계정이 그룹의 보는 사람이 된다 → 보는 사람 계정은 자기 그룹들만 본다 → 구성원(부모님) 초대는 지금처럼 로그인 없이 된다 → 초대 미리보기(역할·그룹 이름)는 코드를 쓰지 않고 볼 수 있다 → 로그아웃한 세션은 401 → `X-Admin-Key`는 더 이상 통하지 않는다.
- 맥락: 위 메모. 관리자 키 대신 계정 역할로 권한을 정한다.
- 변경할 파일:
  - `web/migrations/0002_auth.sql` (새 파일) — `auth_users`(id, google_sub UNIQUE, email, name, role `admin`|`user`, created_at, last_login_at), `auth_sessions`(token_hash PK, user_id, created_at, expires_at), `family_members`에 `user_id` 열 추가(보는 사람은 계정으로, 구성원은 지금처럼 기기 토큰). 0001은 고치지 않는다
  - `web/functions/api/family/[[path]].ts` — 같은 파일에 `auth/config`(클라이언트 ID 돌려줌), `auth/google`(ID 토큰 검증 → 계정 만들기·갱신 → 세션), `auth/me`, `auth/logout` 추가. 관리자 경로를 `X-Admin-Key` 대신 세션의 `role = 'admin'`으로 확인. `admin/users`(목록)·`admin/users/:id`(역할 바꾸기, 마지막 관리자 보호) 추가. `join`: 보는 사람 초대는 세션 필수(없으면 400 `login_required`, 코드 사용 처리 안 함), 같은 계정이 이미 그 그룹 보는 사람이면 다시 만들지 않음. `view`: 세션으로 내가 보는 사람인 그룹 전부. `invite`(GET, 코드 미리보기: 역할·그룹 이름·표시 이름, 연결 시도 횟수 제한에 같이 셈). Google 공개키는 응답의 `Cache-Control`만큼 메모리에 보관. 세션 90일, 쓸 때마다 연장
  - `web/wrangler.toml` — `[vars] GOOGLE_CLIENT_ID`(공개값이라 파일에 둠, 최상위와 `env.production` 둘 다). 값은 48에서 사용자가 만든 뒤 넣고, 그 전엔 비워 둔다
  - `CLAUDE.md` — 서버 전용 키 목록에서 `FAMILY_ADMIN_KEY` 빼기, 가족 연결 설명을 "Google 로그인(관리자·보는 사람) + 초대 코드(구성원)"로
- 참조: 지금 함수의 `findByToken`·`sha256Hex`·`safeEqual`·KV 횟수 제한(`[[path]].ts`), Google 문서의 ID 토큰 검증 절차(위 메모)
- 검증: typecheck, build, 함수 임시 tsconfig 타입체크. 로컬 마이그레이션 0002 적용 후 `wrangler pages dev dist` + scratchpad의 작은 JWKS 서버(테스트 RSA 키) — `web/.dev.vars`에 `GOOGLE_JWKS_URL`(로컬 테스트용, 운영엔 없음 → Google 주소 사용)과 테스트 `GOOGLE_CLIENT_ID`. 위 목표 시나리오를 Node 스크립트로.
- 안 하는 것: 화면(46), 연결 전 동의(47), 운영 배포(48), 카카오·아이디 로그인, 부모님 로그인, 리다이렉트 방식
- 멈춤 조건: Pages Functions에서 WebCrypto RS256 검증이나 Google 공개키 받기가 안 되면 멈추고 방법을 묻는다. 0002가 기존 0001 테이블을 고쳐야만 하는 상황이 되면 알린다.

### [x] 46. 가족 화면: Google 로그인, 보는 사람 초대 로그인 연결, 관리자 권한 주기
- 완료(2026-11-15, 로컬): typecheck·build 통과. 헤드리스 Chromium(412px) 시나리오 24개 통과(세션은 45의 시험용 키로 받아 `localStorage`에 넣음) — `?admin` 로그인 카드, 로컬 클라이언트 ID로 **Google 버튼이 실제로 그려짐**, 저장된 역할이 낡아도 서버 역할로 맞춰 관리 화면, 관리자 묶음(나 표시)·계정 줄, 관리자 키 입력칸 없음, UI로 그룹·초대 3개, 부모님 기기 탭 3개·로그인 화면 없음, 보는 사람 링크 → 가족 탭 로그인 화면(그룹 이름) → 로그인 후 자동 연결, 설정 코드 입력도 로그인 화면으로·"연결 그만두기", 관리자 화면 보는 사람 줄에 계정 메일, 관리자 주기 → 상대 화면이 관리 화면 → 관리자 빼기, 로그아웃(저장 세션 삭제, 서버도 401), 페이지 오류 0. 스크린샷 라이트·다크 확인. 계획과 달라진 점: 세션 저장·로그인 요청은 순환 import를 피하려고 `auth.ts`가 아니라 `family.ts`에 두고, `auth.ts`는 Google 스크립트 로딩·버튼 그리기만 맡음. 로그인 전 화면 구분용 `adminEntry` prop은 없앰(세션이 없으면 늘 로그인 카드). 실제 Google 계정 로그인은 48에서 확인.
- 목표: `?admin` 또는 가족 탭에서 "Google로 로그인" 버튼이 보이고, 로그인하면 관리자 계정은 지금의 관리 화면(그룹·초대·빼기·다시 연결)을, 일반 계정은 자기가 보는 그룹만 본다. 관리 화면에 "관리자" 묶음이 생겨 로그인한 계정 목록과 "관리자 주기/빼기"가 있다. 보는 사람 초대 링크·코드를 로그인 없이 열면 "Google로 로그인하면 연결돼요" 화면이 뜨고, 로그인하면 자동으로 연결된다. 가족 탭에 "OO(메일)로 로그인됨 · 로그아웃"이 있다. 부모님 기기는 지금처럼 탭 3개, 로그인 화면이 전혀 안 보인다. 관리자 키 입력 화면은 없다.
- 맥락: 위 메모.
- 변경할 파일:
  - `web/src/lib/auth.ts` (새 파일) — GIS 스크립트를 필요할 때만 불러오기(`https://accounts.google.com/gsi/client`), `/api/family/auth/config`로 클라이언트 ID 받기, 로그인(받은 `credential`을 서버에 보내 세션 받기), 세션 저장(`localStorage` `pillcheck.auth`), `getMe()`, 로그아웃. 스크립트를 못 불러오면 전용 `GoogleSignInError`
  - `web/src/lib/family.ts` — 관리자 키·보는 사람 기기 토큰 제거, 보기·관리자 요청은 세션 토큰으로, `previewInvite(code)`, `adminListUsers()`·`adminSetRole()`, 가족 탭 표시 조건은 "로그인돼 있음"
  - `web/src/lib/errors.ts` — `GoogleSignInError`, `login_required`·`forbidden` 문구 연결
  - `web/src/components/GoogleSignInButton.tsx` (새 파일) — GIS 버튼 그리기(`renderButton`), 콜백 처리
  - `web/src/components/FamilyPage.tsx`·`web/src/components/FamilyAdmin.tsx` — `AdminKeyForm` 제거, 로그인 카드, 계정 줄·로그아웃, 관리자 묶음(계정 목록·역할 바꾸기)
  - `web/src/components/FamilySettings.tsx`·`web/src/App.tsx` — 보는 사람 초대면 코드를 잠시 보관하고 가족 탭 로그인 화면으로 보냄, 로그인 후 이어서 연결. `?admin`은 가족 탭 로그인 화면으로 가는 입구로 유지
  - `web/src/App.css` — 로그인 카드 등 필요한 만큼만
- 참조: 지금의 `FamilyPage.tsx`·`FamilyAdmin.tsx`·`FamilySettings.tsx`(`finishFamilyJoin`), `web/src/lib/family.ts`의 요청 함수, `DESIGN.md`
- 검증: typecheck, build. 헤드리스 Chromium(412px): GIS 버튼은 실제 구글 로그인을 자동화할 수 없으므로, 45의 테스트 키로 받은 세션을 `localStorage`에 넣어 로그인 상태를 만든 뒤 — 관리자 화면·역할 바꾸기·로그아웃, 일반 계정은 자기 그룹만, 보는 사람 링크를 로그인 없이 열면 로그인 화면 → 세션 넣고 새로 열면 자동 연결, 부모님 기기에 로그인 화면이 없는지, 스크린샷(라이트·다크). 로그인 전 화면에 GIS 버튼 자리가 그려지는지는 로컬 클라이언트 ID로 확인(확인 안 되면 그렇게 적음). 실제 Google 로그인은 48에서 사용자가 확인.
- 안 하는 것: 연결 전 동의(47), 운영 배포(48), 프로필 사진, 계정 탈퇴 화면
- 멈춤 조건: 48에서 iOS 홈 화면 앱의 GIS 로그인이 안 되면 (가) 자녀·관리자는 Safari 탭으로 쓰기 (나) 리다이렉트 방식 추가 중에서 묻는다.

### [x] 47. 부모님 연결 전 안내·동의
- 완료(2026-11-15, 로컬): typecheck·build 통과. 헤드리스 시나리오 16개 통과 — 설정 코드 입력 시 동의 창(제목 "OO에 '아버지'(으)로 연결할까요?", 보이는 것·보는 사람·저장하는 곳(해외 클라우드 Cloudflare)·그만두는 법), 글자 크게에서도 창이 화면 안, 취소하면 연결 안 되고 코드는 그대로 쓸 수 있음, 동의하면 연결, 링크(`?join=`)도 같은 창, 보는 사람 초대는 창 없이 로그인 화면, 서버에 두 분 연결 확인. 스크린샷 라이트·다크·글자 크게 확인. 46 시나리오를 다시 돌려 24개 통과(부모님 링크에 동의 단계 추가). 구현: 연결 흐름을 `FamilySettings.tsx`의 `joinWithConsent`(미리보기 → 구성원이면 동의 → 연결 → 보는 사람이면 로그인 화면) 하나로 모아 App과 설정이 같이 씀. 참고: 이제 한 번 연결에 미리보기+연결로 연결 시도 횟수가 2회씩 쌓인다(같은 IP 하루 30회) — 로컬 시험을 많이 돌리다 한도에 걸려 카운터를 지우고 다시 돌림. 가족 설치 규모에서는 문제없을 것으로 봄.
- 목표: 부모님이 초대 코드나 링크로 연결할 때 바로 연결되지 않고, 먼저 "OO 그룹에 '아버지'로 연결할까요?" 확인 창이 뜬다. 창에 공유되는 것(내 약 이름·성분·제조사, 마지막 사용 시각), 볼 수 있는 사람(그 그룹 가족과 관리자), 저장 위치(해외 클라우드 서버), 그만두는 법(설정 → 가족 연결 끊기)이 쉬운 말로 있고, "동의하고 연결"을 눌러야 연결된다. "취소"면 코드는 쓰이지 않는다. 보는 사람 초대에는 이 창이 안 뜬다.
- 맥락: 리서치에서 복용 약 목록은 민감정보로 보는 게 안전하고 해외 보관 고지가 필요하다고 나왔다(`reports/약똑똑 다음 개선 아이디어.md` "가족 연결은 공개 전에…"). 가족이라도 부모님께 미리 보여 드린다. 법률 검토는 아님.
- 변경할 파일:
  - `web/src/components/FamilySettings.tsx` — `finishFamilyJoin` 앞에 미리보기(45의 `invite`) → 구성원이면 동의 창 → 연결
  - `web/src/App.tsx` — 링크(`?join=`)도 같은 흐름
  - `web/src/App.css` — 동의 창 안 목록 모양이 필요하면
- 참조: `web/src/lib/dialog.tsx`의 `confirm`(본문에 목록 넣기), `FamilySettings.tsx`의 기존 연결 안내 문구
- 검증: typecheck, build. 헤드리스: 코드 입력 → 동의 창 문구 확인 → 취소하면 코드가 그대로 쓸 수 있음(다시 넣으면 다시 창) → 동의하면 연결, 링크도 같음, 보는 사람 초대는 창 없이 로그인 흐름. 스크린샷(라이트·다크, 글자 크게).
- 안 하는 것: 처리방침 페이지, 부모의 특정 자녀 내보내기, 마지막 사용 시각 끄기, 자동 삭제 기간(공개 출시 전 과제)
- 멈춤 조건: 동의 문구가 화면 한 번에 안 들어가 확인 창으로 부족하면 덮는 화면으로 바꿀지 묻는다.

### [ ] 48. 운영 준비와 배포, 첫 관리자 정하기
- 진행(2026-11-15): 1 완료 — 사용자가 Google Cloud 프로젝트 `moabom`에 웹 클라이언트 생성, 클라이언트 ID를 `web/wrangler.toml` `[vars]`(최상위·production)에 넣음. 2 완료 — 운영 D1에 0002 적용. 3 완료 — 빌드·배포(`https://2fe629c1.pill-check.pages.dev`), 운영 스모크: `auth/config`가 클라이언트 ID 반환, 세션 없이 `admin/groups`·`view` 401 `bad_session`, 모양 틀린 ID 토큰 401 `bad_credential`, 다른 출처 403, 홈 200. 실제 Google 공개키로 검증하는 경로는 4(사용자 로그인)에서 확인. 4 완료 — 사용자가 PC에서 실제 Google 로그인 성공(운영 `auth_users`에 계정 1건 생성 = 실제 Google ID 토큰 검증 통과). 5 완료 — 유일한 계정(방금 생성)을 `admin`으로 1회 변경(changes 1). 남은 것: 6 사용자가 새로 고침해 관리 화면 확인, iPhone 홈 화면 앱·Safari 탭 로그인 시험.
- 목표: 운영 `https://pill.hgko.dev`에서 사용자가 Google로 로그인하고 관리자가 된 뒤, 그룹을 만들고 초대를 만들 수 있다. 아내 테스트를 시작할 수 있는 상태.
- 맥락: 위 메모. 사용자 손이 필요한 단계가 있다.
- 순서:
  1. (사용자) Google Cloud 콘솔에서 프로젝트 → OAuth 동의 화면(외부, 앱 이름 "약똑똑", 범위 openid·email·profile) → OAuth 클라이언트 ID(웹 애플리케이션), 승인된 JavaScript 원본 `https://pill.hgko.dev`, `https://pill-check.pages.dev`, `http://localhost:5173`, `http://localhost:8788`. 테스트 모드면 아내 등 로그인할 계정을 테스트 사용자로 추가(테스트 모드 사용자 수 한도와 게시 시 검증 필요 여부는 확인 안 함 — 이때 콘솔 화면 보고 확인). 클라이언트 ID는 공개값이라 알려 주면 된다(클라이언트 보안 비밀번호는 필요 없음)
  2. `web/wrangler.toml`에 `GOOGLE_CLIENT_ID` 넣기, `npx wrangler d1 migrations apply pill-check-family --remote`(0002)
  3. 빌드·배포(CLAUDE.md 배포 명령), 운영 스모크: `auth/config`가 클라이언트 ID를 주는지, 로그인 없이 관리자 경로 401
  4. (사용자) 폰이나 PC에서 `pill.hgko.dev/?admin` → Google 로그인
  5. 운영 DB 계정 목록 조회 → 사용자 본인 확인 → 그 계정 역할을 `admin`으로 바꾸는 명령 1회
  6. (사용자) 새로 고침 → 관리 화면 확인. iPhone이면 홈 화면 앱과 Safari 탭 둘 다 로그인 시험
- 검증: 위 3·5·6의 실제 결과를 plan에 적는다.
- 안 하는 것: 부모님 설치, 공개 출시 준비
- 멈춤 조건: 1에서 콘솔 화면이 안내와 다르거나 게시 검증이 필요하다고 나오면 화면을 보고 다시 정한다. 6에서 iOS 홈 화면 앱 로그인이 안 되면 46의 멈춤 조건대로 묻는다.

### [x] 49. 가족 탭 다시 디자인 (처음 쓰는 사람도 따라 하게)
- 맥락: 사용자 확인(2026-11-15, 운영 화면 캡처 2장 "왜 디자인을 안 해 주는 거야", "예시 우리 집·처가 빼 줘", "어떻게 사용하는지 모르겠다"). 문제: 빈 상태가 회색 한 줄, 그룹 이름 칸 예시 placeholder, 초대 폼이 무엇을 하는지 설명 없음, "부모님 초대/보는 사람 초대" 차이가 안 보임, 큰 "새로 고침" 버튼, 관리자 칸과 계정 칸에 같은 사람이 두 번, 내 계정에 빨간 "관리자 빼기"가 바로 보임.
- 변경: `DESIGN.md` 패턴(흰 묶음 목록, 아이콘 타일 줄, 단계 목록 `steps`, 빈 상태 `empty-box`)으로 `FamilyPage.tsx`·`FamilyAdmin.tsx`·`App.css` 가족 블록을 다시 짬. 처음 화면 "세 단계면 시작할 수 있어요" + "그룹 만들기" 주 버튼, 그룹 이름은 라벨("그룹 이름")만 두고 예시 없음, 그룹마다 초대 줄 두 개("약 드시는 분 초대 — 로그인 없이 코드만" / "함께 볼 가족 초대 — Google 로그인 필요"), 초대 패널에 3단계 안내와 "가족에게 보일 이름" 라벨, 공유 버튼 "카톡 등으로 보내기", 구성원 줄은 역할·마지막 사용·약 목록, 관리 버튼은 "폰 바꿨을 때 다시 연결"·"빼기"로 설명형, 새로 고침은 머리의 원형 아이콘 버튼, "관리자 권한"에는 내 계정을 빼고 다른 계정만(없으면 안내), "내 계정" 칸 하나로 합침, 메일은 따로 한 줄. 역할 이름을 화면에서 "약 드시는 분"·"함께 보는 가족"으로 통일(`ROLE_TEXT`).
- 검증(로컬, 시험 DB 가족 데이터 비우고 처음부터): typecheck·build 통과, 헤드리스 시나리오 22개 통과 — 세 단계 안내, 계정 칸 하나·(나) 없음, 다른 계정 없을 때 안내, 예시 placeholder 0개, 새로 고침 아이콘 버튼, 그룹 만들기 패널, 빈 그룹 안내와 초대 줄, 초대 패널 단계·라벨, 함께 볼 가족 패널 Google 안내, 로그인 화면 그룹 이름, 로그인 후 연결, 함께 보는 가족 화면에 관리 줄 없음, 관리자 화면 줄 문구, 내 계정은 관리자 권한 목록에 없음, 412px·글자 크게 가로 넘침 없음, 화면 안 버튼 모두 56px 이상, 그룹 더 만들기·취소, 페이지 오류 0. 스크린샷 라이트·다크·글자 크게 확인. 운영 배포(2026-11-15, `https://a51dd044.pill-check.pages.dev`, 사용자 "배포해"), 홈 200·`auth/config` 정상.

> 50~53은 가족 연결을 **"전체 관리자 한 명" → "그룹별 관리자"** 구조로 바꾸는 작업이다(2026-11-15 사용자 결정: "공개·스토어 배포 때를 생각하면 지금 하는 김에 확장"). 결정: 누구나 Google로 로그인해 자기 가족 그룹을 만들고, 만든 사람이 그 그룹의 관리자가 된다. 그룹 관리자는 그 그룹의 함께 보는 가족에게 관리 권한을 줄 수 있다. **서비스 운영자(전역 `admin`)는 남의 그룹 약을 볼 수 없다.** 부모님(약 드시는 분)은 지금처럼 로그인 없이 초대 코드. 초대 보내기는 폰 공유 창 + 코드 유지(카카오 공유 카드 안 함). 스토어 포장(TWA·Capacitor)·애플 로그인·처리방침·앱 링크(App Links/Universal Links)는 공개 때로 미룬다 — 이번 구조가 그것들을 막지 않게만 한다. 가족 탭 디자인은 **시안을 먼저 보고 고른 뒤** 구현한다(`impeccable` 디자인 도구).
> 운영 데이터(2026-11-15 조회): 그룹 1(사용자가 만든 "우리집"), 구성원 0, 함께 보는 가족 0, 남은 초대 0, 계정 1(사용자, `admin`). 옮길 것은 "우리집"의 관리자를 사용자 계정으로 정하는 것뿐이다.
> 데이터 구조 비교: (A) `family_members`의 보는 사람(계정) 행에 `is_manager` 열을 더하고, 그룹을 만든 사람도 그 그룹의 보는 사람 행(관리자)으로 넣는다 — 지금 "그룹 ↔ 계정" 연결이 이미 이 행이라 테이블이 늘지 않고, "볼 수 있는 사람" 목록·빼기·나가기가 한 곳에서 처리됨 **(추천)** / (B) `family_group_managers(group_id, user_id)` 테이블을 따로 — 관리자와 보는 사람 연결이 두 곳에 나뉘어 둘을 맞춰야 함 / (C) 계정 역할(`auth_users.role`)에 그룹 ID를 넣기 — 그룹이 여러 개면 표현이 안 됨.
> 50 → 51 → 52 → 53 순서. 50(서버)은 지금 배포된 화면이 쓰는 `/admin/*` 경로를 없애므로 **52(화면)와 함께 53에서 한꺼번에 배포**한다.

### [x] 50. 가족 서버: 그룹별 관리자 구조와 0003 마이그레이션
- 완료(2026-11-15, 로컬): 함수 임시 tsconfig 타입체크 통과. 로컬 시험 DB를 운영과 같은 모양(관리자 1명이 만든 그룹 1개, 보는 사람 행 없음)으로 만든 뒤 0003 적용 → 그 그룹에 기존 관리자 계정의 보는 사람 행(`is_manager = 1`)이 생기고 `created_by`가 채워짐. `wrangler pages dev dist` + 시험용 JWKS로 시나리오 42개 통과 — 0003으로 옮겨진 관리자 화면, 누구나 그룹 만들기·만든 사람이 관리자, 운영자(admin)에게도 남의 그룹 안 보임, 남의 그룹·없는 그룹 요청 403, `/admin/*` 404, 함께 보는 가족은 메일·초대 목록 안 받음·관리 요청 403, 관리 권한 주기·빼기, 나가기, 마지막 관리자 보호(나가기·권한 빼기·자기 빼기 `last_manager`), 부모님 연결·약 올리기·`me`의 볼 수 있는 사람·다시 잇기, 구성원에게 관리 권한 400, 그룹 10개 상한 `too_many_groups`, 그룹 20명 상한 `group_full`(초대·연결 둘 다), 그룹 지우기와 행 삭제. 아직 운영 배포 안 함(지금 운영 화면이 `/admin/*`을 써서 52와 함께 53에서). 계정 역할 `admin`은 이제 데이터 접근에 안 쓰인다(운영자 표시로만 남음).
- 목표: 로컬에서 시나리오 스크립트가 모두 통과한다 — 로그인한 아무 계정이나 그룹을 만들면 그 그룹의 관리자가 된다 → 관리자는 자기 그룹에만 초대 만들기·빼기·관리자 주기/빼기·그룹 지우기를 할 수 있고, 남의 그룹 요청은 403 → 함께 보는 가족(관리자 아님)은 보기만 되고 관리 요청은 403 → 그룹의 마지막 관리자는 빼거나 나갈 수 없다 → 함께 보는 가족은 "그룹 나가기"를 할 수 있다 → 전역 `admin` 계정이어도 자기가 속하지 않은 그룹의 약은 안 보인다 → 계정당 그룹 수·그룹당 인원에 상한이 있다 → 0003을 적용하면 기존 그룹(관리자가 만든 것)에 기존 `admin` 계정이 그 그룹의 관리자 행으로 들어간다 → 부모님 초대 코드 연결·약 올리기·연결 끊기·다시 잇기는 그대로 된다.
- 맥락: 위 메모.
- 변경할 파일:
  - `web/migrations/0003_group_managers.sql` (새 파일) — `family_members`에 `is_manager INTEGER NOT NULL DEFAULT 0`, `family_groups`에 `created_by TEXT`. 기존 데이터 옮기기: 각 그룹에 기존 `admin` 계정의 보는 사람 행이 없으면 넣고(`is_manager = 1`), `created_by`를 채운다. 0001·0002는 고치지 않는다
  - `web/functions/api/family/[[path]].ts` — `/admin/*` 경로 제거. 새 경로: `POST groups`(그룹 만들기 → 만든 사람이 관리자 행), `GET view`(내가 속한 그룹들 + 그룹마다 내가 관리자인지, 관리자면 초대 중인 목록·보는 사람 메일 포함), `POST groups/:id/invites`, `DELETE groups/:id/members/:mid`, `PUT groups/:id/members/:mid`(`isManager`), `POST groups/:id/leave`, `DELETE groups/:id`. 모두 세션 + 그 그룹 관리자 여부 확인. 상한: 계정당 그룹 10개, 그룹당 구성원·보는 사람 합 20명(값은 상수로, 확인 안 함 — 가족 규모 추정). `GET me`(부모님)의 "볼 수 있는 사람"은 그 그룹의 보는 사람(관리자 포함) 이름
  - `CLAUDE.md` — 가족 연결 설명을 "그룹별 관리자, 운영자는 남의 그룹 데이터 못 봄"으로
- 참조: 지금 함수의 `handleAdmin`(권한 확인·마지막 관리자 보호 `last_admin` 패턴), `findSessionUser`
- 검증: 함수 임시 tsconfig 타입체크, typecheck, build. 로컬 D1에 0003 적용 후 `wrangler pages dev dist` + 시험용 JWKS로 위 목표 시나리오를 Node 스크립트로. 0003 옮기기 쿼리는 로컬에 운영과 같은 모양(관리자 1명이 만든 그룹 1개, 보는 사람 행 없음)을 만들어 적용해 본다.
- 안 하는 것: 화면(52), 운영 배포(53), 운영자용 관리 화면, 카카오 공유 카드, 스토어·애플 로그인
- 멈춤 조건: 옮기기 쿼리가 D1에서 안 돌거나(`randomblob` 등) 기존 행을 고쳐야만 하면 멈추고 묻는다.

### [x] 51. 가족 탭 디자인 점검과 시안 (사용자가 고름)
- 완료(2026-11-15): `impeccable` 컨텍스트·기존 화면 설명서 확인 후 `concept-seed --scope surface --mode operate`(seed:a1ac5ef3916ee29b)로 구성 후보 3개(① 그룹 목록 → 그룹 화면, ② 가족 약 | 관리 두 칸, ③ 그룹 칩 + 한 그룹씩)를 폰 첫 화면 HTML 스케치로 만들어 결정 페이지에 올림(`.impeccable/mocks/decision/`). 페이지가 답 없이 닫혀 같은 세 안을 질문 창으로 다시 물었고, 사용자가 추천을 물어 ③을 추천(열자마자 약이 보임, 가족 규모 2~3그룹, 관리 메뉴는 관리자 그룹에만) → 사용자 "③으로 진행". 방향 계약은 `.impeccable/surfaces/web-src-components-familypage-tsx.md`. 점검 요약: 지금 화면은 "관리자 한 명" 전제, 한 화면에 그룹·초대·관리·계정이 모두 쌓여 "핵심 3개 이하" 원칙을 넘음, 자주 보는 약과 가끔 쓰는 관리가 같은 무게.
- 목표: 지금 운영 중인 가족 탭을 `impeccable` 디자인 도구로 점검한 결과와, 새 구조(그룹별 관리자)에 맞춘 가족 탭 시안 2~3안을 사용자에게 보여 주고 사용자가 하나를 고른다. 시안은 상태별로: 로그인 전, 그룹 없음(처음), 내가 관리자인 그룹, 함께 보는 가족으로만 속한 그룹, 초대 만들기·초대 코드, 그룹 관리(관리자 주기·빼기·나가기·지우기). 부모님 기기에서 가족 탭에 들어가는 입구(지금은 `?admin`)를 어떻게 둘지도 시안에 포함한다.
- 맥락: 사용자 요청("가족 페이지 디자인도 개선해 줘", "시안 먼저 보고 고르기").
- 변경할 파일: `.impeccable/` 아래 시안·점검 기록(도구가 정하는 위치). 앱 코드는 고치지 않는다.
- 참조: `DESIGN.md`, `PRODUCT.md`, `.impeccable/surfaces/web-src-app-tsx.md`, 지금 `web/src/components/FamilyPage.tsx`
- 검증: 시안을 사용자에게 보여 주고 선택을 받는다.
- 안 하는 것: 구현(52)
- 멈춤 조건: 시안을 보여 준 뒤 사용자 선택을 기다린다.

### [x] 52. 가족 화면: 그룹별 관리자 + 고른 시안으로 구현
- 완료(2026-11-16, 로컬): 시안 ③대로 `FamilyPage.tsx`(그룹 칩 + 한 그룹, 관리자 그룹에만 초대·그룹 관리 줄, 함께 보는 그룹은 관리자 이름과 "그룹 나가기"만), 새 `GroupManageSheet.tsx`(관리 권한 주기·빼기, 새 폰으로 다시 연결, 그룹에서 빼기, 아직 연결 안 된 초대, 나가기·지우기 — 관리자가 혼자면 나가기 막고 이유를 그대로 보임), `FamilyAdmin.tsx`(전체 관리자 계정 목록 제거, 그룹 단위 함수), `FamilySettings.tsx`(설정 → 가족 연결 아래 "가족 약 함께 보기" 입구, 동의 창 "그룹 관리자 포함", "앱을 관리하는 가족도…" 삭제), `App.tsx`(`?family`·설정 입구로 가족 탭), `lib/family.ts`(그룹 단위 요청), `errors.ts`(`last_manager`·`group_full`·`too_many_groups`). 함께 고친 것: 가족 화면 전체의 가운뎃점·`을(를)`·`(으)로` 표기(plan 14 규칙)를 없앰. 디자인 마무리 검토(impeccable finish reviewer) 판정 "고친 뒤 배포" → 7건 반영: 막힌 나가기 이유 문장 대비, 18px 미만 문장(관리 줄 부제를 짧은 조각으로, 빈 약 안내·그룹 관리 안내 18px), 빈 상태 안내를 버튼 아래로, 약 드시는 분 줄에 역할("약 드시는 분, 3일 전 사용"), 버튼 이름("새 폰으로 다시 연결", "그룹에서 빼기"), 메일 줄바꿈(로그아웃을 따로 줄, 줄바꿈 없는 하이픈), 칩 줄을 `aria-pressed` 버튼 묶음으로. 검증: typecheck·build 통과, 헤드리스 시나리오 34개 통과(설정 입구, 처음, 그룹 만들기·칩 전환, 부모님 동의·설정 문구, 함께 보는 가족 화면, 서로 다른 계정의 그룹 격리, 관리 시트·권한 주기·다시 연결·뒤로, 나가기·지우기, 56px, 예시 없음, 이유 문장 불투명도 1, 메일 하이픈, 페이지 오류 0), impeccable detector 0건, 스크린샷 라이트·다크·글자 크게·초대 폼·초대 결과·동의 창·설정 입구 확인. `DESIGN.md`에 가족 탭(4번째)·그룹 칩 줄 규칙 추가, 방향 계약 `.impeccable/surfaces/web-src-components-familypage-tsx.md`.
- 목표: 51에서 고른 시안대로 가족 탭이 바뀐다. 로그인한 누구나 그룹을 만들 수 있고, 내가 관리자인 그룹에만 초대·빼기·관리자 주기/빼기·그룹 지우기가 보이며, 함께 보는 가족으로 속한 그룹에는 보기와 "그룹 나가기"만 보인다. 전역 관리자 전용 화면("관리자 권한" 전체 목록)은 없어진다. 부모님 설정의 연결 안내·동의 창 문구가 "그룹 관리자"로 바뀐다("앱을 관리하는 가족도 볼 수 있어요" 삭제).
- 맥락: 50의 화면 쪽.
- 변경할 파일: `web/src/lib/family.ts`(관리자 함수를 그룹 단위로), `web/src/components/FamilyPage.tsx`·`web/src/components/FamilyAdmin.tsx`(시안대로), `web/src/components/FamilySettings.tsx`(동의 창·연결 상태 문구), `web/src/App.tsx`(가족 탭 입구), `web/src/App.css`
- 참조: 51에서 고른 시안, 49의 구현
- 검증: typecheck, build. 헤드리스(412px): 두 계정이 각자 그룹을 만들고 서로의 그룹이 안 보이는지, 관리자 주기 후 상대에게 관리 줄이 생기는지, 함께 보는 가족은 관리 줄 없이 나가기만, 마지막 관리자 보호 안내, 부모님 동의 창 문구, 스크린샷(라이트·다크·글자 크게).
- 안 하는 것: 운영 배포(53), 카카오 공유 카드
- 멈춤 조건: 시안이 앱 구조와 크게 달라 탭·덮는 화면 패턴을 새로 만들어야 하면 알리고 진행 여부를 묻는다.

### [x] 53. 운영 반영: 0003 적용과 배포
- 완료(2026-11-16, 사용자 "진행해 배포해"): 브랜치 `feat/group-managers` 커밋 `8ed8941`. (1) 적용 전 기록: 그룹 1("우리집", 구성원 0), 계정 1(`admin`). (2) 운영 D1에 0003 적용 → 구성원 행 1개 생성(보는 사람, `is_manager = 1`, 사용자 계정), `created_by` 채움 — 기대와 같음. (3) 빌드·배포(`https://f4fb5d54.pill-check.pages.dev`). (4) 스모크: 홈 200, `auth/config` 정상, `/admin/groups` 404, 세션 없이 `view`·`groups` 만들기·남의 그룹 지우기 401. (5) 사용자 화면 확인은 남음.
- 목표: 운영에서 사용자 계정이 "우리집"의 관리자로 보이고, 그룹 만들기·초대가 새 구조로 동작한다.
- 순서: (1) 운영 D1 백업 성격으로 그룹·계정 행을 조회해 기록 (2) `npx wrangler d1 migrations apply pill-check-family --remote`(0003) (3) 빌드·배포(사용자 "배포해" 확인 후) (4) 스모크: `/admin/*` 404, 세션 없이 `view` 401 (5) 사용자가 새로 고침해 "우리집" 관리자 화면 확인.
- 검증: 위 결과를 plan에 적는다.
- 안 하는 것: 스토어 배포·공개 준비
- 멈춤 조건: 0003이 운영에서 기대와 다른 행 수를 바꾸면 배포하지 않고 멈춘다.

> 54~56은 가족 연결 코드 점검(2026-11-16, 사용자 "더 개선할 내용을 추출해봐" → 추천 순서 ①→②→④에 "응 진행해줘")에서 나왔다. 54가 가장 급하다 — 아내·부모님 테스트에서 바로 겪을 수 있다. 54 → 55 → 56 순서로, 각각 따로 검증한다. 이름 바꾸기(③), 새로 추가한 약 표시, 오래 안 쓰심 표시, 돌아오면 새로 고침은 이번 범위 밖(다음 후보).

### [x] 54. 초대 링크가 홈 화면 앱이 아닌 곳에서 열릴 때 막기
- 완료(2026-11-16, 로컬): 새 `web/src/lib/display-mode.ts`(`isStandaloneApp`, `InstallHint.tsx`도 이걸 씀), 새 `web/src/components/JoinElsewhereDialog.tsx`(코드 크게, 코드 복사, 닫기, 보조 "이 화면에서 연결"), `App.tsx`(standalone이 아니면 미리보기 → 부모님 초대만 안내 창, 함께 보는 가족 초대는 Google 계정에 묶이므로 그대로 연결), `FamilySettings.tsx`(`joinWithConsent`가 미리보기 결과를 받아 다시 부르지 않음), `FamilyAdmin.tsx`(보내는 문구·초대 폼·결과 안내를 "홈 화면의 약똑똑 → 설정 → 가족 연결" 먼저로). 계획과 다른 점: 막는 대상을 부모님 초대로 좁힘(보는 사람 연결은 계정 기준이라 브라우저가 달라도 앱에서 같은 계정으로 보임). 검증: typecheck·build, 헤드리스 23개 통과(안내 창·코드 안 쓰임·복사·Esc·이 화면에서 연결 → 동의 → 연결·standalone 흉내는 바로 동의 창·보는 사람 초대는 로그인 화면·문구·56px·18px·다크 글자 크게 넘침 없음). 실제 카톡·아이폰은 확인 안 함.
- 목표: (1) 부모님용 초대 문구가 "휴대폰 홈 화면의 약똑똑 → 설정 → 가족 연결에 코드 넣기"를 먼저 안내하고, 링크는 "앱이 없으면" 보조로 둔다. (2) `?join=` 링크가 홈 화면 앱(standalone)이 아닌 곳(카톡 안 브라우저, 아이폰 Safari, PC 브라우저 등)에서 열리면 **바로 연결하지 않고** 안내 창을 띄운다: 코드 크게, "코드 복사", "홈 화면의 약똑똑 앱을 열고 설정 → 가족 연결에 넣어 주세요", 보조 버튼 "이 화면에서 연결"(누르면 지금 흐름 `joinWithConsent` 그대로). 코드는 이 창에서 쓰지 않는다(미리보기만). (3) 홈 화면 앱에서 링크가 열리면 지금처럼 바로 동의 창 → 연결.
- 맥락: 링크를 누르면 카톡은 안의 브라우저로, 아이폰은 Safari로 연다. 그 저장 공간은 홈 화면 앱과 따로라서, 지금은 연결 정보가 그 브라우저에 저장되고 홈 화면 앱의 약은 올라가지 않는다. 코드도 이미 써 버려 새 코드를 받아야 한다(`web/src/App.tsx:88-102`가 묻지 않고 바로 연결, `web/src/components/FamilyAdmin.tsx:158` 문구가 링크를 먼저 누르게 함). 실제 폰으로는 확인 안 함 — 코드 흐름과 플랫폼 저장 방식에서 나온 판단.
- 방법 비교: (A) standalone이 아니면 항상 안내 창 + "이 화면에서 연결" 보조 버튼 — 판별이 확실하고 PC·안드로이드 Chrome 사용자도 한 번 더 누르면 됨 **(추천)** / (B) 카톡 등 앱 안 브라우저만 골라 막기(UA에 `KAKAOTALK` 등) — 아이폰 Safari 문제를 못 막고 UA 목록을 따라가야 함 / (C) 문구만 바꾸기 — 링크를 누르는 습관은 그대로라 같은 사고가 남.
- 변경할 파일: `web/src/App.tsx` — `?join=` 처리에서 standalone 판별 후 분기, `web/src/components/FamilyAdmin.tsx` — `inviteMessage`·초대 폼 안내·`InviteResult` 안내 문구, 새 `web/src/components/JoinElsewhereSheet.tsx`(또는 `useDialog`의 확인 창으로 충분하면 그걸 씀 — 구현 때 정하고 알림), `web/src/lib/` — standalone 판별 함수를 `InstallHint.tsx`에서 꺼내 같이 쓰기(작은 함수 하나), `web/src/App.css` — 필요하면.
- 참조: standalone 판별 `web/src/components/InstallHint.tsx:10-15`, 코드 크게 보이기·복사 `web/src/components/FamilyAdmin.tsx` `InviteResult`, 미리보기 `previewInvite`(`web/src/lib/family.ts:322`)
- 검증: typecheck, build. 헤드리스(412px, 로컬 `wrangler pages dev`): 일반 브라우저로 `?join=코드` → 안내 창이 뜨고 코드가 쓰이지 않음(같은 코드로 미리보기 다시 성공), "코드 복사", "이 화면에서 연결" → 동의 창 → 연결. standalone 흉내(`display-mode: standalone` 에뮬레이션) → 바로 동의 창. 초대 문구 확인. 실제 폰(카톡·아이폰)은 사용자 확인으로 남긴다.
- 안 하는 것: 카톡 "다른 브라우저로 열기" 자동 전환, 앱 설치 유도 화면 새로 만들기, 카카오 공유 카드.
- 멈춤 조건: standalone 에뮬레이션이 헤드리스에서 안 되면 판별 함수만 따로 확인하고 그렇다고 보고한다.

### [x] 55. 만든 초대 취소하기
- 완료(2026-11-16, 로컬): 서버 `groupView`의 `pendingInvites`에 `id`(rowid), `DELETE groups/:id/invites/:inviteId`(관리자, 같은 그룹, 안 쓴 초대만, 숫자 아니면 404). `family.ts` `cancelInvite`, `GroupManageSheet.tsx` "초대 취소" 버튼·확인 창("그대로 두기"), `errors.ts`에 `not_found` 안내. 마이그레이션 없음. 검증: typecheck·build, `functions/`는 직접 읽어 확인, API·헤드리스 18개 통과(남의 그룹 403, 남의 초대 id 404, 관리자 아닌 가족 403, 세션 없음 401, 쓴 초대 404, 취소 뒤 미리보기·연결 `invalid_code`).
- 목표: 그룹 관리 화면의 "아직 연결 안 된 초대" 줄마다 "초대 취소" 버튼이 있고, 누르면 확인 창 → 그 코드가 더 이상 쓰이지 않는다(미리보기·연결 모두 `invalid_code`). 그룹 관리자만 할 수 있다.
- 맥락: 지금은 코드를 잘못 보냈거나 새로 만들어도 예전 코드가 7일 동안 살아 있고 지울 길이 없다(`web/src/components/GroupManageSheet.tsx:286-306`은 보이기만, 서버에 초대 삭제 경로 없음, `INVITE_TTL_MS` `web/functions/api/family/[[path]].ts:119`).
- 방법 비교: 초대 행을 가리킬 값이 필요하다(`family_invites`는 `code_hash`가 키, `web/migrations/0001_family.sql`). (A) SQLite 숨은 `rowid`를 초대 id로 내보내기 — 마이그레이션 없음, 삭제할 때 `group_id`도 같이 맞춰 남의 그룹 초대는 못 지움 **(추천)** / (B) 0004 마이그레이션으로 `id` 칸 추가 — 깔끔하지만 운영 D1 적용이 하나 더 / (C) `code_hash`를 그대로 내보내기 — 8자리 코드의 해시라 되돌려 찾을 여지가 있어 제외.
- 변경할 파일: `web/functions/api/family/[[path]].ts` — `groupView`의 `pendingInvites`에 `id`(rowid) 추가, `DELETE groups/:id/invites/:inviteId`(관리자 확인, `group_id` 일치, 안 쓴 초대만), `web/src/lib/family.ts` — `PendingInvite.id`, `cancelInvite(groupId, inviteId)`, `web/src/components/GroupManageSheet.tsx` — 취소 버튼·확인 창·토스트, 목록 key를 `id`로.
- 참조: 같은 파일의 `DELETE groups/:id/members/:mid` 처리(관리자 확인·그룹 일치), `GroupManageSheet`의 `remove`(확인 창 → `run`)
- 검증: typecheck, build. `web/functions/`는 타입체크 대상이 아니라 직접 읽어 확인. 로컬 `wrangler pages dev` + 시험용 JWKS: 초대 만들기 → 취소 → 그 코드 미리보기 `invalid_code`, 다른 계정이 남의 그룹 초대 취소 시 403, 함께 보는 가족(관리자 아님) 403. 헤드리스로 버튼·확인 창·목록에서 사라짐 확인.
- 안 하는 것: 초대 코드 다시 보기(서버에 해시만 있어 불가), 초대 기한 바꾸기.
- 멈춤 조건: D1에서 `rowid`가 조회되지 않거나 값이 흔들리면 (B) 0004 마이그레이션으로 바꿀지 묻는다.

### [x] 56. 가족 탭에 부모님 약끼리 충돌 표시
- 완료(2026-11-16, 로컬): `dur.ts` `findConflictsAmong`(짝마다 `findDurConflicts`, 자료 못 받은 약 수) + 같은 품목을 받는 중이면 같이 기다리기(`inflight`, 여러 분이 같은 약을 드실 때 요청이 겹치던 것을 시험에서 발견). `FamilyPage.tsx` 카드 안 빨간 안내("함께 드시면 안 되는 약이 있어요", 짝 이름은 괄호 뺌·와/과 받침 맞춤, "식약처 자료 기준 참고용이에요. 약사에게 물어봐 주세요."), 해당 약 줄 "확인 필요", 못 받으면 회색 안내, 충돌 없으면 안 띄움. 검증: typecheck·build, 헤드리스 16개 통과. 로컬에서 식약처 서버에 닿지 않아(ETIMEDOUT) `/api/nedrug` 응답을 `dur-match.ts` 머리 주석의 실제 응답 구조로 흉내 냄 — 실제 식약처 자료로는 확인 안 함(배포 뒤 노비르정+심바로드정20으로 확인 필요).
- 운영 반영(2026-11-16, 사용자 "응 진행해줘"): 커밋 `fc05a2d`, 배포 `https://ea9a9d17.pill-check.pages.dev`. 스모크: 홈·`auth/config` 200, 세션 없이 초대 취소 401, 틀린 코드 미리보기 400, 번들에 새 문구 있음. 운영 프록시로 실제 DUR 확인: 노비르정(201106064) 427행 중 상대 `MIXTURE_ITEM_SEQ` = 심바로드정20(200200173) 병용금기 1행, 반대 방향 275행 중 1행 — 시험에서 흉내 낸 행 모양과 같다. 화면에서 실제 짝 표시는 사용자 확인으로 남음.
- 목표: 가족 탭의 약 드시는 분 카드마다, 그분 약 목록 안에서 DUR 병용금기가 있으면 약 목록 위에 빨간 안내("함께 드시면 안 되는 약이 있어요: A와 B")가 보이고 해당 약 줄에 표시가 붙는다. 자료를 못 받은 약이 있으면 회색 안내("일부 약은 확인하지 못했어요"). 충돌이 없으면 따로 띄우지 않는다(초록으로 "안전" 단정하지 않음). 서버는 바꾸지 않는다.
- 맥락: 자녀가 가족 탭을 여는 가장 큰 이유가 "부모님 약이 괜찮은가"인데 지금은 이름과 의약품/영양제 구분만 보인다(`web/src/components/FamilyPage.tsx:400-407`). 앱의 DUR 대조(`web/src/lib/dur.ts`)를 그대로 쓸 수 있다. DUR API는 병용금기만 준다(노랑 병용주의 자료 없음, `dur.ts` 주석).
- 방법: 하나. `web/src/lib/dur.ts`에 `findConflictsAmong(meds)`를 추가 — 의약품 `itemSeq`마다 기존 `fetchDurForItemSeq`(24시간 캐시)로 행을 받고, 약 하나씩을 기준으로 `findDurConflicts`(`web/src/lib/dur-match.ts:112`)를 나머지와 돌려 짝을 중복 없이 모은다. 받은 품목/못 받은 품목 수도 돌려준다.
- 변경할 파일: `web/src/lib/dur.ts` — `findConflictsAmong`, `web/src/components/FamilyPage.tsx` — 고른 그룹의 구성원 약으로 대조(그룹을 바꾸거나 다시 불러올 때), 카드 안 안내·약 줄 표시, `web/src/App.css` — 안내 모양(기존 빨강·회색 토큰 `--pc-*`).
- 참조: `checkInteraction`(`web/src/lib/dur.ts:141`)의 받기·대조 흐름, 결과 색과 문구는 `web/src/components/InteractionResultCard.tsx`·`DESIGN.md`
- 검증: typecheck, build. 헤드리스(412px, 로컬 `wrangler pages dev`): 병용금기 짝이 있는 두 의약품(테스트 데이터로 고름)을 부모님 기기에 등록 → 자녀 가족 탭에 빨간 안내와 약 이름 짝, 충돌 없는 목록은 안내 없음, `/api/nedrug`를 막았을 때 회색 안내. 라이트·다크·글자 크게 스크린샷. 면책 문구 유지.
- 안 하는 것: 영양제끼리 성분 겹침 표시, 노랑 병용주의(자료 없음), 충돌 상세 화면, AI 해설, 노인주의·효능군 중복(리서치 추천 1순위, 따로 계획).
- 멈춤 조건: 구성원이 많아 DUR 요청이 한꺼번에 몰려 `/api/nedrug`가 429를 내면 동시에 부르는 수를 줄이는 방법을 정하고 알린다. 병용금기 짝을 가진 테스트 의약품을 못 찾으면 그렇다고 보고하고 대조 함수만 따로 확인한다.

## 완료

> **79~85: 전체 점검 P1 고치기 (2026-11-30 계획, 완료. PR #16 병합·운영 배포 2026-12-02).** 근거 `.audit/20261130T1318Z-audit.md`(78/100, P0 없음). 사용자에게 바로 보이는 것부터: 79 검색 오류 문구 → 80 용량표 → 81 빼기 안내 → 82 영양제 오류 → 83 대조 중 표시 → 84 첫 화면 번들 → 85 문서. 같은 브랜치 `feat/redesign-e`(PR #16)에 작업별 커밋. 74(글자 체계)는 아버님 폰 설정값을 받을 때까지 그대로 대기. 다 끝나면 같은 대상을 `/cc-ready-extras:audit`로 다시 재서 되풀이 목록이 줄었는지 본다.

### [x] 79. 검색이 오류로 끝나면 "결과가 없어요"를 띄우지 않기
- 완료(2026-11-30): `SearchScreen.tsx` `drugFailed`·`hfFailed` 상태. 의약품 실패 + 결과 0이면 결과 영역을 그리지 않고 오류 띠에 "다시 찾기", 영양제만 실패면 경고 띠에 "다시 찾기"와 영양제 구역 "영양제 정보를 불러오지 못했어요"(구역 제목에 개수 안 붙임). 진짜 0건만 "검색 결과가 없어요". `App.css` `.notice__retry`. 검증: typecheck. 헤드리스 412px(요청을 서비스별로 504·오프라인·운영 중계로): 의약품 504 → 오류 띠 + 다시 찾기만, 둘 다 504 → 같음, 오프라인 → "인터넷 연결이 불안정해요…" + 다시 찾기, 영양제 504("비타민D") → 의약품 1개 + 영양제 "불러오지 못했어요" + 경고 띠, 정상 "타이레놀" 7개, 없는 이름 → 결과 없음 안내, 오류 뒤 다시 찾기 → 7개. 콘솔 오류 없음.
- 목표: 의약품 검색이 서버 오류·오프라인으로 실패하면 오류 띠(`friendlyError` 문구)와 그 안의 "다시 찾기" 버튼만 보이고, "검색 결과 0개"·"검색 결과가 없어요. 이름이나 띄어쓰기를 바꿔서…"는 나오지 않는다. 영양제 결과가 있으면 영양제 구역은 그대로 보인다. 진짜 0건(오류 없음)일 때는 지금처럼 결과 없음 안내.
- 맥락: 점검 화면 문구 P1. 서버가 느린 때 어르신이 철자를 고치는 엉뚱한 행동을 하게 된다(이 PC에서 자주 재현, `scan/audit-err-search.png`).
- 변경할 파일:
  - `web/src/components/SearchScreen.tsx` — `handleSearch`(:168-226)가 의약품 실패를 따로 기억(`drugFailed`), 결과 영역(:520 근처)에서 실패면 결과 없음 안내·의약품 "0개" 구역 대신 오류 띠 + 다시 찾기. 오류 띠는 지금 `error` 띠 재사용
  - `web/src/App.css` — 오류 띠 안 버튼 자리(필요하면)
- 참조: `MedsDurNotice.tsx`의 "다시 확인" 버튼(`family-dur__retry`), `ResultSheet.tsx`의 "지금은 확인할 수 없어요 + 다시 확인"
- 검증: typecheck, build. 헤드리스 412px + `scan/mock.mjs` 'error' 모드(의약품만 500 / 둘 다 500 / 오프라인)와 'pass' 모드(정상, 없는 이름 → 결과 없음 안내 그대로). 다시 찾기 누르면 같은 검색어로 다시. 라이트·다크 스크린샷.
- 안 하는 것: 자동 재시도, 영양제만 실패할 때의 경고 띠 모양(82에서 문구만)
- 멈춤 조건: 없음

### [x] 80. 식약처 용량표가 표로 보이게 (어린이 타이레놀 등)
- 완료(2026-11-30): 원인이 둘이었다. ① `parseDoc`이 모든 문단을 읽자마자 `paragraphToReadable`로 글자로 풀어 버려 원문 전체 화면의 표 그리기(`DocTable`)가 사실상 한 번도 안 쓰였다(계획에 없던 발견). ② 표가 `<table>` 없이 `<tbody>`부터 와서 표 감지를 못 했다. `xmlDoc.ts`: `isTableParagraph`(`<tr` 있음), 표 문단은 HTML 그대로 보관, `wrapBareTable`로 `<tbody>`/`<tr>` 조각을 `<table>`로 감쌈, `docLines`·`findDontArticle`은 표 문단을 건너뜀, `docHasTable`. `DetailModal.tsx`: 한눈에 보기 "어떻게 먹나요?"에 표가 있으면 "나이·몸무게별 용량표는 아래 '식약처 원문 전체 보기'에 있어요."(`.glance__tip`), 한 줄뿐인 표는 머리 없이 본문으로. `App.css` `.doc-table` 머리 줄 nowrap 해제 + 칸 `keep-all`(큰 글씨에서 4번째 열이 밀려나던 것). `check-glance.mjs` 9건 추가(표 감지, `<tbody>`·`<tr>`만 있는 표, `<table>` 그대로, docLines·하지 말 것에 표 조각 없음). 검증: typecheck, build, check-glance 41건 통과. 헤드리스 412px(운영 중계): 어린이타이레놀산 한눈에 보기에 " | " 조각 0, 안내 줄 보임, 원문 전체에 표 2개(용량표 5줄: 연령/몸무게/아세트아미노펜/이 약 1회 권장용량, 만 7~8세 2포 … 만 12세 4포), 라이트·다크+글자 크게 모두 표 가로 넘침 0px. 타이레놀정500·노비르정 한눈에 보기는 전과 같음. 콘솔 오류 없음.
- 목표: `<table>` 없이 `<tbody>`/`<tr>`로 시작하는 원문 표(예: 어린이타이레놀산 202005623 용법용량, `PARAGRAPH tagName="table"`)가 "식약처 원문 전체" 화면에서 표(`doc-table`)로 보인다. 한눈에 보기("어떻게 먹나요?")에는 "| 몸무게" 같은 표 조각이 나오지 않고, 표가 있으면 "연령·몸무게별 용량표는 아래 '식약처 원문 전체 보기'에 있어요" 한 줄이 나온다.
- 맥락: 점검 기능 P1. 아이 약 용량은 틀리면 위험한데 지금은 머리 줄만 세 줄로 보이고 연령별 줄이 빠진다. 원인 확인(2026-11-30, 운영 중계): 원문 표가 `<![CDATA[<tbody> <tr> <td>…`로 와서 `paragraphToNodes`의 `/<table[^>]*>/` 검사(`web/src/lib/xmlDoc.ts:218`)를 통과 못 하고 `paragraphToReadable`(:295 `</td><td>` → " | ")로 떨어진다.
- 변경할 파일:
  - `web/src/lib/xmlDoc.ts` — 표 감지를 `<table|<tbody|<tr`로 넓히고 `<table>` 없는 조각도 `parseTableRows`로. `docLines`(:79)는 표 문단을 줄로 풀지 않고 건너뛰되 "표가 있었다"를 알 수 있게(예: 반환값에 표시 줄 또는 별도 함수)
  - `web/src/components/DetailModal.tsx` — 한눈에 보기 "어떻게 먹나요?"에 표 안내 한 줄
  - `scripts/gate-search/check-glance.mjs` — `<tbody>`로 시작하는 표 문단 사례 추가(표로 나뉘는지, docLines에 " | "가 안 나오는지)
- 참조: `xmlDoc.ts` `paragraphToNodes`·`parseTableRows`, `DetailModal.tsx` `DocTable`, 기존 `check-glance.mjs` 32건
- 검증: typecheck, build, `node scripts/gate-search/check-glance.mjs`(기존 32건 + 새 사례 통과). 헤드리스로 어린이타이레놀산 상세(한눈에 보기, 원문 전체 표) 라이트·다크·글자 크게, 타이레놀정500·노비르정 상세가 전과 같은지.
- 안 하는 것: 표를 한눈에 보기 안에 그리기, 표 머리 자동 추정 개선(첫 줄을 머리로 보는 지금 방식 유지)
- 멈춤 조건: 다른 품목에서 `<tbody>` 없이 `<tr>`만 오는 등 형태가 더 갈라지면 사례를 보여 주고 묻는다.

### [x] 81. "빼기" 안내 맞추기 (사용법·설정·조사)
- 완료(2026-11-30): 사용법 "내 약 탭에서 그 약을 눌러 맨 아래 **내 약에서 빼기**를 눌러요.", 설정 "하나씩 빼려면 내 약 탭에서 그 약을 눌러 맨 아래 '내 약에서 빼기'를 눌러 주세요.", 20개 안내(`errors.ts`)·내 약 아래 안내 "뺀 뒤/빼면", "약 궁합 보기**를**" 두 곳. 남은 "지우기"는 판단해 그대로 둠: 설정 "등록한 약 모두 지우기"(기기 초기화), 가족 "그룹 지우기"·서버 정보 "지워져요"(다른 동작), 검색칸 "지우기"(글자 지우기), 코드 주석. 검증: typecheck. 헤드리스: 설정·사용법 화면에 새 문장 확인.
- 목표: 사용법 화면의 "내 약 탭에서 그 약 오른쪽의 지우기를 눌러요"(`GuideModal.tsx:82`)가 "내 약에서 그 약을 눌러 맨 아래 '내 약에서 빼기'를 눌러요"로, 설정의 "하나씩 지우려면 내 약 탭에서 지워 주세요"(`SettingsPage.tsx:160`)가 같은 안내로, 20개 초과 안내(`errors.ts` MedicationLimitError "지운 뒤")가 "뺀 뒤"로 바뀐다. "약 궁합 보기을" → "를"(`GuideModal.tsx:65`, `RegisteredList.tsx:163`). 앱 전체에서 약 하나를 내리는 동작 이름은 "빼기"(설정의 "등록한 약 모두 지우기"는 기기 초기화 성격이라 그대로).
- 맥락: 점검 사용성 P1(일관성 2점). 73에서 버튼을 옮기고 안내는 그대로 뒀다.
- 변경할 파일: `web/src/components/GuideModal.tsx`, `web/src/components/SettingsPage.tsx`, `web/src/components/RegisteredList.tsx`, `web/src/lib/errors.ts`
- 참조: `RegisteredList.tsx` 확인 창 "내 약에서 뺄까요? / 빼기"
- 검증: typecheck, build. `grep -rn "지우기\|지워\|지운" web/src`로 남은 곳을 보고 하나씩 판단해 결과를 적는다. 헤드리스로 사용법 화면 스크린샷.
- 안 하는 것: 가족 화면 문구(가족 탭 약 빼기는 다른 동작)
- 멈춤 조건: 없음

### [x] 82. 영양제 서버 오류를 알아듣게 (전용 오류 클래스)
- 완료(2026-11-30): `healthfood-api.ts` `FoodSafetyRequestError(status)`(응답 실패, 시간 초과는 504), `errors.ts`: 식품안전나라 → "영양제 정보 서버가 잠시 응답하지 않아요. 조금 뒤에 다시 해 보세요.", 400(식약처·식품안전나라) → "약 이름에 쓸 수 없는 글자가 있어요. 그 글자를 빼고 다시 찾아 주세요.", 식약처 그 밖의 오류에서 "(오류 N)" 번호 제거. 계획의 "의약품 결과는 그대로 볼 수 있어요"는 빼었다 — friendlyError는 검색 밖(상세 다시 불러오기 등)에서도 쓰여 그 말이 틀릴 수 있어서. 검증: typecheck. 헤드리스: 영양제 504("비타민D") → 경고 띠 새 문구 + 의약품 1개, 영양제 오프라인 → 인터넷 안내, 식약처·영양제 400 → 글자 안내 + 다시 찾기. 콘솔 오류 없음.
- 목표: 식품안전나라가 500·504·시간 초과면 "영양제 정보 서버가 잠시 응답하지 않아요. 의약품 결과는 그대로 볼 수 있어요." 같은 문구가 나온다(지금은 "문제가 생겼어요"). 400(서버가 거부하는 글자, 예: `<`)이면 의약품·영양제 모두 "(오류 400)" 숫자 대신 "약 이름에 쓸 수 없는 글자가 있어요. 그 글자를 빼고 다시 찾아 주세요."
- 맥락: 점검 화면 문구 P1 + P2(`errors.ts:26`). CLAUDE.md "새 외부 API 클라이언트는 전용 Error 클래스 + friendlyError 연결" 규칙과도 맞춘다.
- 변경할 파일:
  - `web/src/lib/healthfood-api.ts` — `FoodSafetyRequestError(status)` 추가, `fetchServicePage`(:176-186)의 `!res.ok`·시간 초과에서 던짐
  - `web/src/lib/errors.ts` — `FoodSafetyRequestError` 연결, `NedrugRequestError` 400 문구
- 참조: `nedrug-api.ts` `NedrugRequestError`, `errors.ts`의 `NedrugRequestError` 분기
- 검증: typecheck, build. 헤드리스 mock으로 foodsafety 504·500, nedrug 400, 둘 다 정상. 문구가 띠에 맞게 나오는지 스크린샷.
- 안 하는 것: 재시도, 중계 함수 변경
- 멈춤 조건: 없음

### [x] 83. 내 약끼리 확인하는 동안 표시, 실패하면 다시 확인
- 완료(2026-11-30): `RegisteredList.tsx` `durStatus`(idle·checking·failed) + 대조가 겹치면 마지막 것만 반영(`amongSeq`). `MedsDurNotice.tsx` `AmongStatus`, 내 약 탭에서 확인 중이면 "약끼리 같이 드셔도 되는지 확인하고 있어요"(스피너), 대조가 예외로 끝나면 "확인하지 못했어요… + 다시 확인". 참고: 식약처 요청이 실패하는 경우는 `findConflictsAmong`이 예외 대신 "확인 못 한 약 수"(unchecked)로 돌려줘서 기존 "일부 약은 확인하지 못했어요 + 다시 확인"이 뜬다 — 새 "확인하지 못했어요"는 그 밖의 예외(IndexedDB 등)용이고 헤드리스로는 일으키지 못했다(코드 경로만 확인). 검증: typecheck. 헤드리스(DUR 캐시 비움, 내 약 3개): 확인 중 줄이 보였다가 빨간 카드(노비르정 + 심바로드정 20밀리그램), 식약처 500 → "일부 약은 확인하지 못했어요 + 다시 확인" → 다시 확인(정상) → 빨간 카드. 콘솔 오류 없음.
- 목표: 내 약 탭에서 대조가 끝나기 전에는 맨 위에 "약끼리 같이 드셔도 되는지 확인하고 있어요"(스피너) 한 줄이 보이고, 대조 자체가 실패하면 "확인하지 못했어요 + 다시 확인" 안내가 보인다(지금은 아무것도 안 보이다가 카드가 툭 나타남). 결과가 오면 지금의 케어 카드 그대로. 약이 1개 이하면 아무것도 안 보인다.
- 맥락: 점검 성능 P1. 첫 대조는 최대 12초 안팎(plan.md 68)이라 그동안 "문제없다"로 오해할 수 있다.
- 변경할 파일:
  - `web/src/components/RegisteredList.tsx` — `checkAmong`(:27)이 확인 중·실패 상태를 들고, 실패를 조용히 넘기지 않음
  - `web/src/components/MedsDurNotice.tsx` — 내 약 탭(`page`)에 확인 중·실패 표시(기존 `family-dur--unknown` 모양 재사용)
- 참조: `MedsDurNotice.tsx` `unchecked > 0` 안내와 "다시 확인", `.loading-line` 스피너
- 검증: typecheck, build. 헤드리스: DUR 캐시를 비우고 내 약 3개(노비르·심바로드 포함) → 확인 중 줄이 보였다가 빨간 카드로, mock 'error' → 실패 안내 → 다시 확인(pass) → 카드. 라이트·다크.
- 안 하는 것: 가족 탭(같은 문제지만 화면 구조가 달라 따로), DUR 요청 나눠 보내기(70)
- 멈춤 조건: 없음

### [x] 84. 첫 화면 번들 줄이기 (바코드 라이브러리 나중에 받기)
- 완료(2026-11-30, 안 A): `SearchScreen.tsx` `ScanSheet`를 `lazy(() => import('./ScanSheet'))` + `Suspense`(대기 표시 "카메라를 준비하고 있어요"), 첫 화면이 그려진 뒤 `requestIdleCallback`으로 미리 받아 둠(처음 누를 때 기다림 줄이기). 빌드: 첫 JS 803.18kB → **458.35kB**(gzip 244 → 141kB, 500kB 경고 사라짐), `ScanSheet-*.js` 343kB 따로, 첫 번들에 `Html5Qrcode` 0건, PWA precache 44 → 45개(새 조각 포함). Lighthouse 12.8.2 휴대폰, `http://127.0.0.1:4191/`(운영 빌드 미리보기, 3회): 성능 64·71·69 → **87·86·86**, LCP 4.3·3.5·3.8초 → **2.1·2.0·2.1초**, FCP 4.2·3.4·3.4 → 1.8초, CLS 0.23~0.24는 그대로(글꼴, 범위 밖). 헤드리스: 온라인 바코드 버튼 → 스캔 화면·카메라, 오프라인(서비스 워커 설치 뒤)에서도 홈과 스캔 화면·카메라가 열림. 콘솔 오류 없음. 안 B(가족·설정 등)는 500kB 아래라 하지 않음.
- 목표: 바코드 화면(`ScanSheet` → `BarcodeScanner` → html5-qrcode)을 버튼을 누를 때 받는다. 빌드에서 첫 JS가 500kB 아래로 내려가 경고가 사라지고, html5-qrcode가 첫 번들에 없다. Lighthouse(휴대폰) 성능 점수·LCP를 고치기 전(63점, 4.4초)과 같은 방법으로 다시 재서 적는다. 처음 바코드 버튼을 누를 때 짧게 "카메라 준비 중"이 보이고, 앱을 설치해 둔 경우(오프라인)에도 바코드 화면이 열린다(PWA precache에 새 조각이 들어감).
- 맥락: 점검 성능 P1. 동적 `import()`가 0건이라 800kB 한 덩어리를 받아야 첫 화면이 그려진다(렌더 지연 3,977ms).
- 선택지:

  | 안 | 장점 | 단점 | 영향 범위 |
  |---|---|---|---|
  | A. `ScanSheet`만 `React.lazy` (추천) | 가장 큰 덩어리(약 375kB)를 한 곳만 고쳐 뺌 | 가족·설정 코드는 그대로 첫 번들 | `SearchScreen.tsx` 한 곳 + Suspense |
  | B. A + 가족·설정·사용법·TV 성분 화면도 lazy | 첫 번들이 더 작아짐 | 탭을 처음 열 때마다 잠깐 기다림, 고칠 곳 5곳 | `App.tsx`, `SearchScreen.tsx` |

  A로 하고 다시 잰 뒤에도 500kB를 넘으면 B를 묻는다.
- 변경할 파일: `web/src/components/SearchScreen.tsx` — `ScanSheet`를 `lazy(() => import('./ScanSheet'))` + `Suspense`(대기 표시). 필요하면 `web/vite.config.ts`는 건드리지 않는다(기본 분할로 충분한지 먼저 본다)
- 참조: 없음(이 저장소에 lazy 사례 없음)
- 검증: typecheck, build(청크 크기 출력, 경고 유무, precache 목록에 새 조각). `npx lighthouse http://127.0.0.1:4181/ --port=<CDP> --form-factor=mobile`(점검과 같은 방법, **`localhost`가 아니라 127.0.0.1** — 4181 포트를 다른 앱이 ::1로 씀) 전·후 숫자. 헤드리스로 바코드 버튼 → 스캔 화면·카메라, 오프라인 흉내에서 설치본 바코드 화면.
- 안 하는 것: 글꼴(CLS) 손보기, html5-qrcode 교체
- 멈춤 조건: A 뒤에도 첫 JS가 500kB를 넘으면 B로 갈지 묻는다. 오프라인에서 바코드 화면이 안 열리면 멈춘다.

### [x] 85. README·web/README·CLAUDE.md를 지금 상태로
- 완료(2026-11-30): `README.md` 다시 씀(운영 중 상태, 키 두 개 표 — 식품안전나라는 별도 포털·영양제 검색에 필수, 실행·검증 명령, 구조에 functions·migrations·gate-search, Stack에 Pages Functions·D1·KV·Gemini, 색 표 빨강/노랑(효능군 중복·성분 겹침)/회색 + 초록을 내지 않는 이유). `web/README.md` 다시 씀(환경 변수 표, 가족 연결 로컬 실행, 배포 — 미리보기 환경엔 키를 따로 넣어야 함, 폴더 구조, 알려진 제약에 DUR 시간 초과·영양제 바코드 불가·feasibility 페이지). `CLAUDE.md`: 첫 줄 "초록" 제거, 예시 `ResultSheet.tsx`, 검증 명령 3번에 네트워크 없는 검사 스크립트 6개. `docs/api-key-guide.md`: "식품안전나라 가입 불필요"를 정정하고 2️⃣ 절을 "웹앱 영양제 검색에 필요"로. 바꾸지 않은 것: `CLAUDE.md` "하지 말 것"의 "초록도 '충돌이 확인되지 않음(참고용)'이다" 문장(규칙 문장이라 멈춤 조건 — 사용자 확인 필요), 식품안전나라 발급 절차 자체(`.env.example` 설명을 가리키기만, 새 절차는 쓰지 않음). 검증: 문서에 적은 경로 20개 존재 확인, 검사 스크립트 6개 실행 모두 exit 0.
- 목표: 새로 받은 사람이 README대로 하면 의약품·영양제 검색이 dev에서 돈다(식품안전나라 키 `VITE_FOODSAFETY_API_KEY` 발급을 필수로 안내). README의 상태("Week 0 빌드 시작 전"), 구성("Backend 없음", "Vercel"), 색 표("노랑 = DUR 병용주의", "초록" 줄)가 지금 코드와 맞는다(노랑 = 효능군 중복·성분 겹침, 앱은 초록을 내지 않음, Pages Functions·D1·KV). `web/README.md` 기능 목록·폴더 구조가 지금 상태. `CLAUDE.md:3`의 "초록" 제거, `:15` 예시 `InteractionResultCard.tsx` → `ResultSheet.tsx`, 검증 명령에 네트워크 없는 검사 스크립트(`node scripts/gate-search/check-*.mjs`, check-dur·자료 필요 2개 제외) 추가. `docs/api-key-guide.md:8`의 "식품안전나라 가입 안 해도 됨" 정정.
- 맥락: 점검 문서 P1 2건 + 테스트 P1(검사 스크립트가 어디에도 연결 안 됨)의 문서 쪽. 배포해 다른 사람이 볼 때 혼란.
- 변경할 파일: `README.md`, `web/README.md`, `CLAUDE.md`, `docs/api-key-guide.md`
- 참조: `web/.env.example:17-19`(식품안전나라 키 설명은 이미 맞음), `web/src/lib/dur.ts:238`(노랑의 실제 의미), plan.md "현재 상태"
- 검증: 문서에 적은 명령을 실제로 실행(검사 스크립트 목록은 하나씩 돌려 통과 확인), 적은 경로가 다 있는지 확인. 코드 변경 없음.
- 안 하는 것: DESIGN.md 손보기(케어 카드·홈 구성·왼쪽 색띠 예외는 디자인 결정이라 따로), `npm run check` 스크립트 추가(테스트 P1의 코드 쪽, 따로)
- 멈춤 조건: CLAUDE.md의 규칙(하지 말 것 등)을 바꿔야 할 것 같으면 묻는다.

> 60~65는 사용 평가(2026-11-21, 67/100)에서 고른 개선 4건을 나눈 것이다(사용자 "추천 순서대로 진행"). 순서: 판정 신뢰(60) → 내 약끼리 충돌(61) → 검색(62·63) → 새 판정(64·65). 위에서부터 하고 각각 따로 검증한다.
> 조사(2026-11-21, 운영 `/api/nedrug` 중계로 실제 호출):
> - 병용금기 정상 0건: `{"header":{"resultCode":"00",...},"body":{"pageNo":1,"totalCount":0,"numOfRows":1}}` — `items` 칸이 없다.
> - 오류: `{"header":{"resultCode":"11","resultMsg":"...numOfRows maximum is =[500]"},"body":{}}`가 **HTTP 200**으로 온다. 지금 `fetchDurPage`(`web/src/lib/dur.ts:73-85`)는 이것을 0행으로 받아 24시간 저장한다 → 그 약의 금기를 하루 동안 못 본다. 없는 서비스 이름은 HTTP 400 + `OpenAPI_ServiceResponse`(지금도 실패로 처리됨).
> - 노인주의 `getOdsnAtentInfoList03`(전체 2,244행), 효능군중복 `getEfcyDplctInfoList03`(7,096행) 모두 같은 서비스(`DURPrdlstInfoService03`)라 새 활용신청 없이 응답이 온다. 둘 다 `itemSeq`로 거를 수 있다(해당 약 1행, 해당 없는 약 0행). 노인주의 행은 `INGR_NAME`·`PROHBT_CONTENT`(비어 있을 수 있음). 효능군중복 행은 짝이 아니라 **약 하나에 `EFFECT_NAME`(효능군)·`SERS_NAME`(계열)**이 붙는 구조다. 1,000행 표본: 해열진통소염제/비스테로이드성 소염제 501, 정신신경용제/SSRI 145, 호흡기관용약/항히스타민제 90 등. 같은 품목에 같은 계열 행이 2개인 복합제가 있다(중복 제거 필요). 주의 문구에 "…와 기타에 해당하는 성분이 2개 이상인 경우**에도** 효능군 중복에 해당"이 있어, 기본 묶음은 계열(`SERS_NAME`)로 읽힌다 — 식약처 고시 원문은 확인 안 함.

### [x] 60. 식약처 DUR 오류 응답을 "금기 0건"으로 저장하지 않기
- 완료(2026-11-21): `dur-match.ts` `parseDurPage`(결과 코드 `00`과 숫자 `totalCount`가 있어야 성공), `dur.ts` `fetchDurPage`가 사용. 검증: typecheck, build, `check-dur-response.mjs` 8건(실제 응답 모양 4가지 포함), `check-dur-coverage.mjs` 통과. 헤드리스 412px(dev, `/api/nedrug`는 운영 중계로 넘김): 노비르정 등록, 노비르정 DUR만 `resultCode 11` + `body {}` → 타이레놀 확인 결과 "지금은 확인할 수 없어요", `durCache`에 노비르정 없음 → 응답을 되돌리고 "다시 확인" → "식약처 자료에서는 문제를 못 찾았어요, 내 약 1개와 비교했어요", 그때 저장됨.
- 목표: DUR 응답의 `header.resultCode`가 `"00"`이 아니거나 `body.totalCount`가 숫자가 아니면 그 품목은 실패로 처리되어 캐시에 남지 않고, 결과 화면에 "확인 못 함"으로 나온다. 정상 0건(`resultCode "00"`, `totalCount 0`)은 지금처럼 0행으로 받아 저장한다.
- 맥락: 위 조사. 22번에서 "응답 모양을 확인한 뒤 고친다"로 미룬 것. 오류를 0건으로 저장하면 빨강이 나올 조합이 하루 동안 회색으로 나온다.
- 변경할 파일:
  - `web/src/lib/dur-match.ts` — 순수 함수 `parseDurPage(json)` 추가: `{ items, total }`을 돌려주거나, 결과 코드가 정상이 아니면 오류를 던진다. import 없는 파일이라 Node 검사 스크립트가 바로 읽는다.
  - `web/src/lib/dur.ts` — `fetchDurPage`가 `parseDurPage`를 쓴다. 캐시 키는 그대로 둔다(잘못 저장된 0행은 24시간 안에 저절로 사라진다).
  - `scripts/gate-search/check-dur-response.mjs` (새 파일) — 위 조사에서 받은 실제 응답 4가지(정상 행 있음, 정상 0건, `resultCode 11` + `body {}`, `header` 없음)로 `parseDurPage`를 검사한다. 네트워크 없이 돈다.
- 참조: `scripts/gate-search/check-dur-coverage.mjs`(같은 방식의 순수 검사), `medCoverage`(실패 품목을 "확인 못 함"으로 바꾸는 기존 흐름, `dur-match.ts`)
- 검증: typecheck, build, `node scripts/gate-search/check-dur-response.mjs`, 기존 `node scripts/gate-search/check-dur-coverage.mjs`. dev 서버에서 응답을 `resultCode 11`로 바꿔 결과가 "일부 내 약은 확인하지 못했어요"이고 IndexedDB `durCache`에 그 품목이 저장되지 않았는지 본다.
- 안 하는 것: 의약품 검색(`nedrug-api.ts`)의 같은 문제(62에서), 캐시 키 올리기, 영양제 쪽.
- 멈춤 조건: 정상 응답인데 `header`가 없는 경우가 실제로 보이면(조사에서는 못 봄) 기준을 다시 정한다.

### [x] 61. 내 약 탭에 내 약끼리 충돌 표시, 등록할 때 알림
- 완료(2026-11-21): 안내를 `components/MedsDurNotice.tsx`로 옮김(`shortMedName`·`andParticle`·새 `pairLabel`, `page`·`onRetry` prop). `FamilyPage.tsx`는 import만 바꿈(동작 그대로). `RegisteredList.tsx` 불러올 때·지울 때 대조, 안내와 줄 "확인 필요". `SearchScreen.tsx` 등록 뒤 새 약이 낀 짝이 있으면 대화상자 [닫기]/[내 약 보기]. `App.css` `.family-dur--page`·`.family-dur__retry`. 검증: typecheck, build. 헤드리스 412px: 노비르정 등록 상태에서 심바로드정20 등록 → "함께 드시면 안 되는 약이 있어요 / 노비르정과 심바로드정20밀리그램" 대화상자 → 내 약 보기 → 빨간 안내 + 두 줄 "확인 필요" → 노비르정 지우면 안내 사라짐. 노비르정 자료를 막으면(다크·글자 크게) 심바로드정 쪽 자료로 찾은 빨강 + 회색 "다시 확인" 함께 → 되돌리고 다시 확인 → 회색 사라짐. 가족 탭은 실제 가족 자료로 화면 확인 안 함(컴포넌트 이동만, typecheck 통과).
- 목표: (1) 내 약 탭 목록 위에, 내 약끼리 병용금기가 있으면 가족 탭과 같은 빨간 안내("함께 드시면 안 되는 약이 있어요" + 약 이름 짝 + "식약처 자료 기준 참고용이에요. 약사에게 물어봐 주세요.")가 뜨고 해당 약 줄에 "확인 필요"가 붙는다. 자료를 못 받은 약이 있으면 회색 안내와 "다시 확인" 버튼이 뜬다. 충돌이 없으면 아무것도 띄우지 않는다(초록 단정 없음). (2) 검색 결과나 상세에서 "내 약에 등록"을 눌렀을 때 새 약이 기존 내 약과 병용금기면, 등록은 그대로 되고 대화상자("함께 드시면 안 되는 약이 있어요" / 짝 이름 / [내 약 보기] [닫기])가 뜬다. 대조가 실패하면 대화상자를 띄우지 않는다(내 약 탭이 회색 안내로 알린다).
- 맥락: 가족 탭은 부모님 약끼리 충돌을 보여 주는데(56번) 정작 본인 앱의 내 약 탭은 보여 주지 않는다. 지금은 금기인 두 약을 등록해도 아무 말이 없다(`SearchScreen.tsx` `handleRegister`).
- 방법: 대조는 기존 `findConflictsAmong`(`web/src/lib/dur.ts`)을 그대로 쓴다. 안내 모양은 `FamilyPage.tsx`의 `MemberDurNotice`·`shortMedName`·`andParticle`을 새 파일로 옮겨 두 곳에서 같이 쓴다(복사하면 문구가 갈라진다). 회색 안내의 "새로 고침해 다시 확인해 주세요"는 가족 탭에선 그대로 두고, 내 약 탭은 `onRetry`를 넘겨 "다시 확인" 버튼으로 바꾼다.
- 변경할 파일:
  - `web/src/components/MedsDurNotice.tsx` (새 파일) — `FamilyPage.tsx`에서 옮긴 안내 컴포넌트와 이름 도우미, 선택 prop `onRetry`
  - `web/src/components/FamilyPage.tsx` — 옮긴 것을 import로 바꾸기만 한다(동작 그대로)
  - `web/src/components/RegisteredList.tsx` — 목록을 불러오면 `findConflictsAmong` 실행, 안내와 줄 표시. 지울 때 다시 대조
  - `web/src/components/SearchScreen.tsx` — `handleRegister` 성공 뒤 새 목록으로 대조, 새 약이 낀 짝만 골라 `confirm` 대화상자. [내 약 보기]면 `onShowMeds`
  - `web/src/App.css` — 내 약 탭에서 안내 간격이 필요하면 기존 `family-dur` 모양 재사용, 새 색 없음
- 참조: `FamilyPage.tsx:69-100`(안내), `FamilyPage.tsx:214-233`(대조 실행), `FamilyPage.tsx:478-481`(줄 표시), `RegisteredList.tsx`의 `confirm` 사용
- 검증: typecheck, build. 헤드리스 412px(dev 서버): 병용금기 짝(노비르정 201106064 + 심바로드정20 200200173)을 등록 → 두 번째 등록에서 대화상자, 내 약 탭 빨간 안내와 두 줄 "확인 필요". 하나를 지우면 안내 사라짐. `/api/nedrug`를 막으면 회색 안내 + "다시 확인". 가족 탭 안내가 전과 같은지. 라이트·다크·글자 크게 스크린샷.
- 안 하는 것: 등록을 막거나 "그래도 등록할까요?" 묻기(등록은 "이미 먹고 있다"는 뜻이라 막지 않는다), 효능군중복 표시(64에서 같이 붙는다), 가족 서버 변경.
- 멈춤 조건: 내 약 10개 대조가 첫 실행에 눈에 띄게 느리면(약 10건 요청) 표시 방식을 알리고 묻는다.

### [x] 62. 검색: 결과가 잘렸으면 알리기, 식약처 검색 오류를 "결과 없음"으로 보이지 않기
- 완료(2026-11-21): 운영 중계로 확인 — 의약품 `totalCount`(아스피린 76, 비타민 30, 오메가3 10), 영양제 `total_count`는 묶기 전 건수(비타민 4976, 루테인 1238), 의약품 검색도 오류를 HTTP 200 + `resultCode 11` + `body {}`로 보냄. `nedrug-api.ts` `searchDrug`가 `{ items, total }`, 결과 코드가 `00`이 아니면 `NedrugRequestError(502)`(200으로 던지면 "(오류 200)"이 보여서). `healthfood-api.ts` `searchHealthFood`가 `{ items, total }`(회수 목록 `fetchService`는 그대로). `types.ts` `NedrugSearchResponse.header`. `SearchScreen.tsx` `truncated` 상태와 결과 아래 안내 "결과가 많아 일부만 보여요. 찾는 제품이 없으면 제품 이름을 더 자세히 넣어 보세요." 검증: typecheck, build. 헤드리스 412px: "비타민" 19개 + 안내, "노비르" 2개 안내 없음, 의약품 응답 `resultCode 11`(다크) → "식약처 서버가 잠시 응답하지 않아요" + 영양제 결과 유지.
- 목표: 의약품이나 영양제 검색 결과가 응답의 전체 건수보다 적게 보이면 결과 목록 아래에 "결과가 많아 일부만 보여요. 제품 이름을 더 자세히 넣어 보세요."가 뜬다. 의약품 검색 응답의 `resultCode`가 `"00"`이 아니면 "검색 결과가 없어요"가 아니라 오류 안내(`friendlyError`)가 뜬다.
- 맥락: 지금은 종류별 10건에서 안내 없이 잘린다(`nedrug-api.ts` `searchDrug` rows 10, `healthfood-api.ts` `searchHealthFood` rows 10). "타이레놀"처럼 제품이 많은 이름은 찾는 약이 안 보여도 이유를 모른다. 의약품 검색은 60번과 같은 문제(`data.body?.items ?? []`)가 있다.
- 방법 비교:

  | 안 | 장점 | 단점 | 영향 범위 |
  |---|---|---|---|
  | (A) 잘렸다는 안내만 **(추천)** | 작은 변경, 60대에게 "더 자세히 넣기"가 "더 보기"보다 빨리 찾는 길 | 11번째 이후 결과는 여전히 못 봄 | API 두 파일 + `SearchScreen.tsx` |
  | (B) "더 보기" 버튼으로 다음 쪽 받기 | 모두 볼 수 있음 | 종류별 쪽 관리, 영양제 같은 이름 묶기와 쪽이 엇갈림, 로딩 상태 늘어남 | 위 + 목록 상태 구조 |
- 변경할 파일:
  - `web/src/lib/nedrug-api.ts` — `searchDrug`가 `{ items, total }`을 돌려준다(호출하는 곳은 `SearchScreen.tsx` 한 곳). `fetchDrugs`에서 `header.resultCode`가 있고 `"00"`이 아니면 `NedrugRequestError`. 바코드 찾기는 `items`만 쓴다
  - `web/src/lib/healthfood-api.ts` — `searchHealthFood`가 `{ items, total }`을 돌려준다(`total_count`). 회수 목록용 `fetchService`의 기존 동작은 그대로
  - `web/src/components/SearchScreen.tsx` — 잘림 여부를 상태로 두고 결과 아래(면책 문구 위)에 안내
- 참조: `SearchScreen.tsx`의 `info`·`warn` 안내 모양
- 검증: typecheck, build. dev 서버에서 "타이레놀"(10건 넘음) → 안내 보임, 결과가 적은 이름 → 안내 없음, 의약품 응답을 `resultCode 11`로 바꾸면 오류 안내. 412px 스크린샷.
- 안 하는 것: 더 보기(B), 검색어 `/`·`%` 문제, 검색 취소, 실패와 "결과 없음" 동시 표시(점검 P1의 나머지).
- 멈춤 조건: 식품안전나라 `total_count`가 같은 이름 묶기 전 건수가 아니어서 잘림 판단이 틀리면 알린다.

### [x] 63. 탭을 옮겨도 검색 결과 유지
- 완료(2026-11-21): `App.tsx` 확인 탭 묶음을 `<div hidden={view !== 'check'}>`로 늘 그려 둠. 덮는 화면(결과·바코드·TV 성분)은 portal 없이 `SearchScreen` 안이라 같이 숨지만, 열린 채로 남으면 뒤로 가기 기록 칸이 숨은 화면에 남는다 → `SearchScreen`에 `active` prop, 숨겨지면 세 덮개를 닫는다(계획에 없던 prop 하나 추가). 검증: typecheck, build. 헤드리스 412px: 타이레놀 검색 → 내 약 탭(확인 탭 안 보임) → 타이레놀 지우기 → 확인 탭: 검색어·결과 그대로, "(내 약에 등록됨)" 빠짐. 결과 화면이 열린 채 내 약 탭 누름 → 결과 화면 닫힘, 확인 탭 복귀 시 목록 그대로, 그다음 뒤로 가기는 앱 밖으로(남은 기록 칸 없음).
- 목표: 확인 탭에서 검색한 뒤 내 약·설정 탭에 갔다 돌아오면 검색어와 결과, 스크롤 전 상태가 그대로다. 확인 탭을 다시 누르면 지금처럼 결과 화면을 닫는다. 내 약에서 지운 약은 돌아왔을 때 "(내 약에 등록됨)" 표시에서 빠진다.
- 맥락: `App.tsx`가 `view === 'check' && ...`로 확인 탭을 그려서 탭을 옮기면 `SearchScreen`이 사라지고 상태가 지워진다(점검 P1 "탭을 오가면 검색이 사라짐").
- 방법 비교: (A) 확인 탭 묶음을 항상 그려 두고 다른 탭일 때 `hidden`으로 숨기기 **(추천)** — `App.tsx` 몇 줄, 상태가 컴포넌트 안에 그대로 남는다 / (B) 검색 상태를 `App`으로 올리기 — 상태 7~8개를 옮겨야 하고 `SearchScreen` 구조가 바뀐다.
- 변경할 파일: `web/src/App.tsx` — 확인 탭 묶음을 `<div hidden={view !== 'check'}>`로 감싼다. 숨은 동안 바코드·TV 성분 덮개가 열려 있으면 안 되므로 탭이 바뀔 때 닫히는지 확인
- 참조: `App.tsx` `handleTab`, `SearchScreen.tsx`의 `rootSignal` 효과
- 검증: typecheck, build. 헤드리스: 검색 → 내 약 탭 → 확인 탭 → 결과 그대로. 결과 화면(ResultSheet)이 열린 채로 탭을 옮기면 다른 탭 위에 남지 않는지(남으면 탭 이동 때 닫기). 기기 뒤로 가기(40번)가 그대로인지.
- 안 하는 것: 스크롤 위치 복원, 내 약·설정 탭 상태 유지.
- 멈춤 조건: 숨긴 화면의 덮는 시트가 뒤로 가기 기록(`back-close.ts`)과 엉키면 방법을 알리고 묻는다.

### [x] 64. 효능군중복을 노랑으로 알리기
- 완료(2026-11-21): 기준 (A) 효능군+계열. `dur-match.ts` `EfcyRow`·`findEfficacyDuplicates`·`EFFICACY_SOURCE`. `dur.ts` 받기 층을 자료 종류(`taboo`·`efcy`)로 나눔 — 같은 `parseDurPage`·`durCache`(병용금기 키 `itemSeq-v2:` 그대로, 효능군 `efcy-v1:`)·받는 중 합치기. `fetchDurAll`이 둘을 함께 받고, 의약품끼리는 둘 다 받아야 "대조함"(`receivedFor`). `checkInteraction` 노랑 문구 "같은 종류의 약을 겹쳐 드시게 될 수 있어요…", `findConflictsAmong`이 노랑 짝(`group`)도 돌려줌. `MedsDurNotice.tsx` 노랑 상자 "같은 종류의 약이 겹쳐요"와 공용 `MedFlag`("확인 필요"/"주의 필요") — `RegisteredList`·`FamilyPage` 줄 표시를 이것으로 바꿈. `ResultSheet.tsx` "같은 종류의 약이에요: 해열진통소염제", 근거 `"같은 효능의 약 중복"`. 계획과 다른 점: 등록할 때 대화상자(61)는 빨강만 띄운다(노랑은 내 약 탭 안내로만, 알림 피로). 검증: typecheck, build, `check-efficacy.mjs` 10건(실제 행), `check-dur-coverage.mjs`·`check-dur-response.mjs`. 헤드리스 412px 실제 식약처 자료: 바이엘아스피린정500(200008591)+타이레놀 등록 → 애니펜정300(200001368) 확인 = 노랑, 아스피린 줄 "같은 종류의 약이에요: 해열진통소염제", 타이레놀 "문제 못 찾음"(라이트·다크). 애니펜 등록 → 대화상자 없음, 내 약 탭 노랑 상자와 두 줄 "주의 필요". 아스피린 효능군 자료만 `resultCode 11` → "일부 내 약은 확인하지 못했어요". 가족 탭은 실제 가족 자료로 화면 확인 안 함.
- 목표: 확인 제품(의약품)과 내 의약품이 같은 효능군·같은 계열이면 결과가 노랑 "함께 드실 때 주의가 필요해요"이고, 해당 약 줄에 "같은 종류의 약이에요 (해열진통소염제)"처럼 효능군이 보인다. 근거 줄은 "근거: 식약처 "같은 효능의 약 중복" 자료". 빨강 충돌이 있으면 빨강이 우선이다. 내 약 탭·가족 탭의 약끼리 안내(61·56)에도 노랑 짝으로 함께 나온다.
- 맥락: 지금 DUR 자료는 병용금기뿐이라 노랑이 거의 나오지 않는다. 여러 병원에서 같은 계열 약을 겹쳐 받기 쉬운 60대에게 바로 쓸모 있다(리서치 보고서 1순위).
- 방법(묶는 기준) 비교: (A) `EFFECT_NAME`과 `SERS_NAME`이 둘 다 같을 때 **(추천)** — 위 조사의 주의 문구와 맞고 경고가 덜 남발된다 / (B) `EFFECT_NAME`만 같을 때 — 더 많이 잡지만 "정신신경용제"처럼 넓은 효능군에서 SSRI와 치매약이 중복으로 나온다. 같은 품목끼리(`isSameProduct`)는 비교하지 않는다.
- 변경할 파일:
  - `web/src/lib/dur-match.ts` — 효능군 행 타입과 순수 함수 `findEfficacyDuplicates(product, registered, rows)`(결과는 기존 `DurConflict` 모양, severity `warn`, source `효능군중복`)
  - `web/src/lib/dur.ts` — 품목별 효능군 행 받기(`getEfcyDplctInfoList03`, 60의 `parseDurPage`, 같은 `durCache` 표에 `efcy-v1:` 키로 24시간 저장, 받는 중 합치기). `checkInteraction`과 `findConflictsAmong`이 병용금기와 함께 대조한다. 효능군 자료만 못 받은 경우에도 "확인 못 함"으로 센다
  - `web/src/components/ResultSheet.tsx` — `SOURCE_LABEL`에 `효능군중복`, 약 줄의 노랑 상세 문구
  - `web/src/components/MedsDurNotice.tsx` — 노랑 짝("같은 종류의 약이 겹쳐요") 표시
  - `scripts/gate-search/check-efficacy.mjs` (새 파일) — 조사에서 받은 실제 행으로 같은 계열 → 중복, 같은 효능군 다른 계열 → 아님, 복합제 중복 행 → 한 번만, 같은 품목 → 비교 안 함
- 참조: `findDurConflicts`(`dur-match.ts`), `fetchDurForItemSeq`(`dur.ts`), 27번 영양제 같은 성분 겹침의 노랑 처리(`checkInteraction`의 `hasOverlap`)
- 검증: typecheck, build, `node scripts/gate-search/check-efficacy.mjs`, 기존 `check-dur-coverage.mjs`. 운영 중계로 실제 같은 계열 두 약(예: 에어탈정 199400486 + 다른 비스테로이드성 소염제 하나, 구현 때 자료에서 고름)을 dev 서버에서 확인 → 노랑과 효능군 이름. 412px 라이트·다크.
- 안 하는 것: 동일성분중복(이 API에 없음), 서방정분할주의, 효능군 상세 화면.
- 멈춤 조건: 계열 기준(A)으로 해도 흔한 조합에서 노랑이 지나치게 많이 나오면 결과를 보여 주고 묻는다. 일일 호출 한도(품목당 요청이 2배가 됨)에 닿을 조짐이 보이면 알린다.

### [x] 65. 확인한 약이 노인주의 대상이면 안내하기
- 완료(2026-11-21): 멈춤 조건에 걸려 사용자에게 물음 — 표본 1,244행 중 문구(`PROHBT_CONTENT`)가 있는 행은 58행(삼환계 항우울제·벤조다이아제핀·항정신병약 문장 3종). 결정: **성분 이름을 넣고 식약처 문구가 있으면 덧붙임**. "65세 이상"은 식약처 안내로 확인(https://www.mfds.go.kr/webzine/202310/sub02.html). 아스피린·록소프로펜·이부프로펜 같은 흔한 진통소염제도 대상이라 자주 뜬다. `dur.ts` 자료 종류에 `odsn`(`durCache` 키 `odsn-v1:`), `elderlyInfo`, `checkInteraction`은 내 약 비교(`compareWithMeds`)와 노인주의를 함께 받아 싣는다(내 약이 없어도). `types.ts` `elderly: { ingredients, contents }`. `ResultSheet.tsx` 결론 아래 노랑 `notice` 상자 "65세 이상 어르신은 주의가 필요한 약이에요 / 식약처가 어르신께 주의하라고 정한 성분이 들어 있어요: 성분 / (문구) / 드시기 전에 약사나 의사에게 물어보세요." `App.css` `.elderly-box`. 검증: typecheck, build. 헤드리스 412px 실제 자료, 내 약 0개: 에나폰정10(아미트리프틸린) → 상자 + 식약처 문구(라이트, 다크·글자 크게), 페니라민정(클로르페니라민) → 상자, 문구 없음, 노비르정 → 상자 없음.
- 목표: 의약품을 "약 궁합 보기"로 확인했을 때 그 약이 노인주의 대상이면 결과 화면 결론 아래에 "65세 이상 어르신은 주의가 필요한 약이에요" 상자가 뜨고, 식약처 문구(`PROHBT_CONTENT`)가 있으면 함께 보인다(없으면 "드시기 전에 약사나 의사에게 물어보세요"). 결과 색(약 궁합 판정)은 바꾸지 않는다. 등록약이 없어도 상자는 뜬다.
- 맥락: 나이를 묻지 않고도 60대에게 맞는 경고를 줄 수 있는 공공 자료(리서치 보고서 1순위). 약 하나의 속성이라 "약 궁합" 색과 섞으면 뜻이 흐려진다.
- 변경할 파일:
  - `web/src/lib/dur.ts` — 품목별 노인주의 행 받기(`getOdsnAtentInfoList03`, `parseDurPage`, `durCache`에 `odsn-v1:` 키). `checkInteraction` 결과에 실어 보낸다. 못 받으면 상자를 띄우지 않는다(대상이 아니라고도 말하지 않는다)
  - `web/src/lib/types.ts` — `InteractionResult`에 `elderly?: { content?: string }`
  - `web/src/components/ResultSheet.tsx` — 결론 아래 상자, 기존 `.verdict__ask`·주의 상자 모양 재사용
- 참조: `ResultSheet.tsx`의 결론 영역, 21번 "꼭 읽을 문장" 상자
- 검증: typecheck, build. dev 서버: 노인주의 대상(페니라민주사 196000010은 주사제라 구현 때 먹는 약 대상을 자료에서 고름) → 상자 보임, 대상 아닌 약(노비르정 201106064, 0행 확인됨) → 상자 없음. 등록약 0개일 때도 보임. 412px 라이트·다크·글자 크게.
- 안 하는 것: 내 약 탭 줄마다 "어르신 주의" 표시(다음 후보), 사용자 나이 입력, 영양제.
- 멈춤 조건: 노인주의 문구가 대부분 비어 있어 상자가 늘 같은 말만 하면 보여 주고 문구를 정한다.

> 59는 57의 운영 측정에서 나온 다음 후보다(2026-11-19 사용자 "응 진행해"). 식품안전나라 서버가 잠깐 멈추면 함수가 12초 뒤 `504`를 주는데, 검색은 의약품·영양제를 둘 다 기다려(`web/src/components/SearchScreen.tsx:151-153` `Promise.allSettled`) 의약품 결과도 12초 뒤에 나온다. 평소에는 영양제가 먼저 온다(운영 중앙값 영양제 0.2초, 의약품 1.1초).
> 방법 비교: (A) 의약품이 1건 이상 오면 먼저 보여 주고, 영양제는 받는 대로 목록 아래에 붙이기. 의약품이 0건이거나 실패면 지금처럼 둘 다 기다림 — 위에 이미 보이는 줄이 밀리지 않고, "결과가 없어요"가 성급하게 뜨지 않음 **(추천)** / (B) 먼저 온 쪽부터 보여 주기 — 평소 영양제가 먼저 와서, 의약품이 그 위에 끼면서 목록이 거의 매번 아래로 밀림(누르려던 줄이 움직임) / (C) 영양제에만 짧은 시간 제한(예: 5초)을 두고 계속 둘 다 기다리기 — 코드는 가장 작지만 여전히 5초를 기다리고, 다시 불러서 6초쯤에 오는 영양제 결과를 버림.

### [x] 59. 검색: 영양제가 늦어도 의약품 결과 먼저 보여 주기
- 완료(2026-11-19, 로컬, 브랜치 `feat/search-drug-first` — 시작 전 PR #12 병합·브랜치 정리): `SearchScreen.tsx` `handleSearch`가 영양제를 따로 받고(`hfTask`), 의약품이 1건 이상이면 먼저 `results`에 넣고 `loading`을 끝낸 뒤 `hfPending`으로 목록 아래 "영양제도 찾고 있어요" 줄. 검색 번호(`searchSeq`)로 이전 검색 응답을 버림. 영양제 묶기·정렬은 `healthFoodResults` 도우미로 꺼냄(동작 같음). 계획에 없던 것: 바코드 검색(`handleScan`)도 검색 번호를 올려, 받는 중인 이름 검색의 늦은 응답이 바코드 결과를 덮지 않게 함(한 줄). 검증: typecheck·build 통과. dev + 헤드리스 412px, 가짜 응답으로 시간 조절 21/21 통과 — (1) 의약품 0.24초에 보임·찾는 중 줄·검색 버튼 다시 눌림, 영양제 5.2초에 붙고 2개→4개, 의약품 첫 줄 y 그대로(321.6px), 순서 의약품→영양제 (2) 영양제 504 → 노란 경고·의약품 2개 유지 (3) 의약품 0건이면 기다리는 4초 동안 "결과가 없어요" 없음 → 영양제 2개 (4) 의약품 실패 → 빨간 오류+영양제(전과 같음) (5) 검색 A 중 B → A의 늦은 영양제 안 섞임 (6) 둘 다 즉시 → 4개, 안내 없음. 다크·글자 크게 가로 넘침 없음, 스크린샷 확인. 같이 본 것(범위 밖): 영양제 서버 오류(`504`)의 경고 문구가 "문제가 생겼어요. 조금 뒤에 다시 해 보세요."라 무엇이 실패했는지 안 보인다(`healthfood-api.ts`가 일반 `Error`로 던져 `friendlyError`의 마지막 문구로 감 — 이번 변경 전과 같음).
- 목표: 의약품 검색이 1건 이상 돌아오면 영양제 응답을 기다리지 않고 바로 결과 목록이 보인다. 목록 아래에 "영양제도 찾고 있어요" 줄(스피너)이 있다가, 영양제가 오면 그 자리에 영양제 줄이 붙고 "검색 결과 N개"가 바뀐다. 영양제가 실패하면 그 줄이 사라지고 지금과 같은 노란 경고가 뜨며, 의약품 결과는 그대로다. 의약품이 0건이거나 실패하면 지금처럼 둘 다 끝난 뒤에 보인다(영양제를 기다리는 중에 "결과가 없어요"가 뜨지 않음). 영양제를 기다리는 동안 새로 검색할 수 있고, 이전 검색의 늦은 응답은 새 결과에 섞이지 않는다.
- 맥락: 위 메모.
- 변경할 파일:
  - `web/src/components/SearchScreen.tsx` — `handleSearch`를 두 요청을 따로 처리하게 바꿈. 검색 번호(`useRef` 카운터)로 이전 검색의 응답을 버림. `loading`은 첫 결과가 보이면 끝내고, 영양제 대기는 상태 하나(`hfPending`)로 목록 아래 줄을 그림. 의약품 → 영양제 순서와 영양제 묶기·정렬(`groupSameName`, `isOldName`)은 그대로
- 참조: 같은 파일의 기존 로딩 줄(`.loading-line`, 420줄), 안내 상자(`notice--warn`), `useDelayed`. 결과를 받는 중에 이전 결과를 지우지 않는 방식(183줄 주석)
- 검증: typecheck, build. `npm --prefix web run dev` + 헤드리스 Chromium 412px, `/api/nedrug`·`/api/foodsafety`를 가짜 응답으로 바꿔 시간 조절(이 PC는 정부 서버에 연결이 안 됨): (1) 의약품 즉시·영양제 5초 → 1.5초 안에 의약품 줄과 "영양제도 찾고 있어요", 5초 뒤 영양제 줄이 붙고 개수 바뀜, 그동안 의약품 첫 줄 위치가 그대로 (2) 영양제 5초 뒤 `504` → 노란 경고, 의약품 결과 유지 (3) 의약품 0건·영양제 5초 → 그동안 "결과가 없어요" 없음, 5초 뒤 영양제 결과 (4) 의약품 실패·영양제 즉시 → 빨간 오류와 영양제 결과(지금과 같음) (5) 검색 A(영양제 5초) 중 검색 B → A의 영양제가 B 결과에 안 섞임 (6) 평소처럼 둘 다 즉시 → 지금과 같은 화면. 스크린샷 라이트·다크·글자 크게.
- 안 하는 것: 검색 실패와 "결과가 없어요"가 함께 뜨는 문제(따로 후보, 이번 변경으로 늘거나 줄지 않게만), 종류별 10건 잘림, 바코드 검색(의약품만이라 해당 없음), 검색 요청 자체를 취소하기(응답만 버림)
- 멈춤 조건: 영양제 줄이 붙을 때 화면이 크게 흔들리거나 위쪽 줄이 밀리면, 붙이는 방식(예: 영양제를 다 받은 뒤 한 번에)을 다시 정하고 알린다.

> 57~58은 사용자 확인(2026-11-17 "식약처 조회가 너무 느리고 안될 때가 있다")에서 나왔다. 측정(운영 `pill.hgko.dev` 직접 호출 32회): 평소 의약품 검색 약 1초, DUR 약 2.7초(0행이어도), 영양제 0.3초. 그런데 약 8~10번에 1번 정부 서버가 연결을 받지 않아 **약 20초 뒤 `522`**(Cloudflare가 상대 서버와 연결을 못 맺음)이거나 20초 만에 응답했다. 함수는 인천(ICN)에서 돈다(`cf-ray`). 이 PC(한국 회선, VPN 없음)에서는 `apis.data.go.kr`·`openapi.foodsafetykorea.go.kr`·`www.data.go.kr` 모두 TCP 연결부터 안 되고, 경로 추적이 정부망 입구 근처(`210.107.53.202` 다음)에서 끊긴다. 정부 쪽 방화벽이 일부 접속 주소를 막는 것으로 보이나 원인은 확인 안 함. 우리가 고칠 수 있는 것은 "오래 기다리지 않고 다시 부르기"다. 지금은 함수(`web/functions/api/nedrug/[[path]].ts:57`, `web/functions/api/foodsafety/[[path]].ts:51`)와 앱(`web/src/lib/nedrug-api.ts:35`, `web/src/lib/dur.ts:78`, `web/src/lib/healthfood-api.ts:152`) 어디에도 시간 제한이 없다.
> 방법 비교: (A) 중계 함수에서 시도당 6초 제한 + 1번 다시 부르기, 앱에는 안전용 15초 제한 — 다시 부르기가 서버 한 곳에 모이고 폰 망 왕복이 안 늘어남 **(추천)** / (B) 앱에서만 시간 제한 + 다시 부르기 — dev에도 적용되지만 앱 파일 3곳에 재시도가 퍼지고 폰에서 왕복이 늘어남 / (C) 함수에서 응답 캐시 — 같은 검색어 반복에만 효과, 처음 조회 멈춤은 그대로, `pill.hgko.dev`가 DNS only라 Cache API가 동작하는지 확인 안 함(제외).
> 57 → 58 순서로, 각각 따로 검증한다. 57의 효과는 운영 배포 후 같은 측정으로만 확인된다(배포는 사용자 확인 후). 다음 후보(이번 범위 밖): 검색에서 영양제가 늦어도 의약품 결과 먼저 보여 주기(`web/src/components/SearchScreen.tsx:151-153`이 둘 다 기다림), ~~이 PC에서 dev로 식약처 조회가 늘 실패하는 문제(dev 프록시를 배포본 함수 경유로 돌리는 안)~~ (2026-11-18 사용자 결정: 개발 PC에서는 식약처 조회가 필요 없어 안 함), 의약품 검색 응답 크기(7건에 약 120KB, 설명서 본문 칸 포함).

### [x] 57. 중계 함수: 시도당 시간 제한과 1번 다시 부르기
- 운영 반영(2026-11-18, 사용자 "응 배포해"): 커밋 `03d76b3`(브랜치 `fix/api-timeout`), 배포 `https://b9b7ec04.pill-check.pages.dev`. 운영 측정 각 25회(동시에 4종): 의약품 검색 25/25 성공(중앙 1.1초, 최대 7.0초), DUR 0행 약 25/25(중앙 2.8초, 최대 8.7초), DUR 노비르정 427행 25/25(625KB 본문 정상, 중앙 3.4초, 최대 9.7초), 영양제 23/25(중앙 0.2초, 504 2회). 식약처 75회는 10초 넘는 호출 0건, 6회는 다시 불러서 6~10초에 성공. 고치기 전(2026-11-17, 32회 중 4회가 20초 멈춤·실패)과 비교해 목표 충족. 영양제 504 2회는 16·17번째로 연달아 났다 — 식품안전나라 서버가 약 24초 동안 4번 시도 모두 안 받은 것이라 재시도를 늘려도 기다림만 길어진다. 이때 검색은 영양제를 12초 기다린 뒤 의약품 결과와 경고를 함께 보인다(다음 후보 "의약품 결과 먼저 보여 주기"가 이 경우를 줄인다).
- 진행(2026-11-18, 로컬, 브랜치 `fix/api-timeout`): 두 함수에 `fetchWithRetry`(시도당 6초, 머리 받으면 타이머 해제, 예외·시간 초과·`502`/`503`/`504`/`522`면 1번 더, 다시 부를 응답 본문은 버림, 둘 다 실패면 `504 Upstream timeout`). 함수 임시 tsconfig 타입체크·typecheck·build 통과. 로컬 `wrangler pages dev`(가짜 키, 이 PC는 정부 서버 연결 안 됨)에서 식약처 2회·식품안전나라 1회 모두 **12.0~12.1초에 `504`**(고치기 전에는 21초 넘게 걸린 뒤 실패). 정상 응답이 그대로 오는지와 실제 효과는 운영 배포 후 측정으로 확인 — 남음.
- 목표: 정부 서버가 연결을 받지 않을 때 함수가 20초를 기다려 `522`를 돌려주지 않고, 시도당 6초에 끊고 1번 다시 부른다. 두 번 다 실패하면 약 12초 안에 `504`로 끝난다. 운영에서 의약품 검색·DUR·영양제를 각 20회 이상 다시 재면 10초 넘는 호출이 0건이다(있으면 12초 안에 `504`). 정상 호출 속도(1~3초)는 그대로다.
- 맥락: 위 메모. 실패한 호출 바로 다음 호출은 매번 정상이었다(측정 32회 중 실패 4회, 모두 단독).
- 변경할 파일:
  - `web/functions/api/nedrug/[[path]].ts` — `fetch` 대신 작은 함수(시도당 `AbortController` + 6초 `setTimeout`, 응답 머리를 받으면 타이머 해제해 본문 받기는 안 끊음). 시간 초과, 연결 실패 예외, 상태 `502`·`503`·`504`·`522`이면 1번 더. 둘 다 실패면 `504 Upstream timeout`
  - `web/functions/api/foodsafety/[[path]].ts` — 같은 함수(15줄 남짓, 두 파일에 같은 코드. 함수 폴더에서 공용 모듈을 라우트로 안 잡히게 두는 방법은 확인 안 함)
- 참조: `web/src/lib/family.ts:229-240`(`AbortController` + `setTimeout` + `finally clearTimeout`)
- 검증: 함수 임시 tsconfig 타입체크(45와 같은 방식), typecheck, build. 로컬: `npx wrangler pages dev dist --binding NEDRUG_API_KEY=dummy --binding FOODSAFETY_API_KEY=dummy`(`web/`에서, 실제 키는 읽지 않음) — 이 PC는 정부 서버에 연결이 안 되므로 "늘 멈춤"이 그대로 재현된다. 지금 21초 넘게 걸리는 호출이 약 12초에 `504`로 끝나는지 잰다. 운영: 사용자 "배포해" 확인 후 배포, 위 메모와 같은 측정(각 20회 이상)을 다시 해 전후를 plan에 적는다.
- 안 하는 것: 앱 쪽 시간 제한(58), 응답 캐시, 검색 화면 변경, dev 프록시 변경
- 멈춤 조건: 운영에서 다시 불러도 실패 비율이 줄지 않으면(정부 쪽이 계속 막는 경우) 더 고치지 않고 측정 결과를 보고한다. Pages Functions에서 끊은 요청이 이상하게 동작하면(예: 끊어도 계속 기다림) 멈추고 알린다.

### [x] 58. 앱 쪽 요청 시간 제한 (안전용 15초)
- 완료(2026-11-18, 로컬): 새 `web/src/lib/fetch-timeout.ts`(`fetchWithTimeout`, `isTimeoutError`), `nedrug-api.ts`는 시간 초과를 `NedrugRequestError(504)`로, `healthfood-api.ts`는 'timeout' 문구 오류로 바꿔 던짐(브라우저마다 다른 중단 문구 대신 — 계획의 "friendlyError가 'aborted'를 처리"에서 바꿈, `errors.ts`는 안 고침), `dur.ts`는 그대로 실패(그 품목 "확인 못 함"). 검증: typecheck·build 통과. `npm run dev`(이 PC에서 프록시가 늘 멈춤) + 헤드리스 Chromium 412px 5/5 통과 — 검색 15.4초에 로딩 끝·"식약처 서버가 잠시 응답하지 않아요. 조금 뒤에 다시 해 보세요."·영문 기술 문구 없음, 약 궁합 보기(검색은 가짜 응답, DUR은 멈춤) 15.1초에 "지금은 확인할 수 없어요". 스크린샷 확인. 같이 본 기존 문제: 검색 실패 안내와 "검색 결과가 없어요"가 함께 뜸(위 "전체 점검에서 남은 것" P1, 이번 범위 밖).
- 목표: 앱의 식약처·식품안전나라 요청이 15초 넘게 걸리면 끊는다. 의약품 검색·바코드는 "식약처 서버가 잠시 응답하지 않아요. 조금 뒤에 다시 해 보세요."(`friendlyError`의 기존 500대 문구), 영양제 검색은 기존 경고("응답이 늦어요…")가 뜨고, 상호작용 확인은 기존 "확인 못 한 약"·"지금은 확인할 수 없어요" 흐름으로 간다. 로딩 표시가 끝없이 이어지지 않는다.
- 맥락: 57로 함수 쪽 최악이 약 12초가 되지만, 폰 망 자체가 멈추는 경우는 앱에서만 막을 수 있다. plan "전체 점검에서 남은 것"의 "요청 시간 제한 없음"을 이 작업이 해결한다.
- 변경할 파일:
  - `web/src/lib/fetch-timeout.ts` (새 파일) — `fetchWithTimeout(url, ms)`: `AbortController` + `setTimeout`(iOS 16 미만도 되게 `AbortSignal.timeout`은 안 씀)
  - `web/src/lib/nedrug-api.ts` — `fetchDrugs`가 이걸 쓰고, 시간 초과면 `NedrugRequestError(504, …)`
  - `web/src/lib/dur.ts` — `fetchDurPage`가 이걸 씀(실패 처리는 그대로: 그 품목은 "확인 못 함")
  - `web/src/lib/healthfood-api.ts` — `fetchService`가 이걸 씀(`friendlyError`가 'aborted'를 "응답이 늦어요"로 바꿈, `web/src/lib/errors.ts:64`)
- 참조: `web/src/lib/family.ts:229-240`
- 검증: typecheck, build. 이 PC에서 `npm --prefix web run dev`(Vite 프록시가 정부 서버에 못 닿아 늘 멈춤) → 헤드리스(412px)로 검색 시 약 15초 뒤 의약품 오류 문구, 등록약 있는 상태에서 "내 약과 확인" 시 약 15초 뒤 "지금은 확인할 수 없어요". 시간과 문구를 plan에 적는다.
- 안 하는 것: 의약품 결과 먼저 보여 주기, 새 검색어가 이전 검색 취소하기, 앱에서 다시 부르기(57이 함수에서 함)
- 멈춤 조건: 시간 초과 오류가 브라우저마다 달라 `friendlyError`에서 기술 문구가 보이면 `errors.ts`를 고칠지 알리고 진행한다.

> 39~40은 사용자 확인(2026-11-15 "바코드로 찾기나 TV에서 들은 성분 찾기를 누르고 닫으면 깜빡이는 느낌")에서 나왔다. 운영 주소를 헤드리스 Chrome(412×915)으로 재 보니, TV 성분 상자를 열면 아래 "내 약" 칸이 한 프레임에 428px → 947px로 이동해 화면 밖으로 나가고, 닫으면 한 번에 돌아온다(애니메이션 없이 조건부 렌더, `web/src/components/SearchScreen.tsx:388-406`). 바코드는 빈 상자(67px) → 카메라 영상 크기로 두 번 밀린다(두 번째는 실제 폰에서만, 확인 안 함). 카메라를 못 켰을 때 "카메라를 켜지 못했어요"가 홈 알림으로 떠서 바코드를 닫아도 남는다(`SearchScreen.tsx:390`). 방법 비교: (A) 제자리 펼침에 높이 애니메이션 — 범위 작지만 성분 상자가 519px라 열면 "내 약"이 여전히 화면 밖 / (B1) 새 바텀시트 — 앱에 없는 새 패턴(배경 어둡게, 끌어내리기), DESIGN.md "덮는 화면도 탭바 위에서 끝난다"와 맞추는 결정이 따로 필요 / (B2) 이미 있는 덮는 화면(`.sheet`, 오른쪽에서 들어오고 왼쪽 위 뒤로 버튼 — `GuideModal.tsx`·`DetailModal.tsx`·`ResultSheet.tsx`와 같은 방식)으로 띄우기 — 홈은 전혀 안 밀리고 새 패턴이 없으며 카메라를 넓게 씀 **(추천, 사용자 승인 "추천대로")**. 참고: 대화 중 "아래에서 올라오는 창"이라고 설명했으나, 앱의 기존 덮는 화면은 오른쪽에서 들어오는 전체 화면이다 — B2가 그 기존 방식이다. 뒤로 가기는 B2와 함께 걸려(덮는 화면이 늘어남) 40으로 같이 한다. 39 → 40 순서로, 각각 따로 검증한다.

### [x] 39. 바코드·TV 성분 찾기를 덮는 화면으로 띄우기
- 목표: 홈에서 두 타일을 누르면 홈은 그대로 두고 덮는 화면(`.sheet`)이 열린다. 열고 닫을 때 홈의 "내 약" 칸 위치가 바뀌지 않는다(헤드리스 측정으로 열기 전·연 뒤·닫은 뒤 같은 값). 카메라를 못 켰다는 안내는 바코드 화면 안에 뜨고, 닫으면 홈에 남지 않는다. 바코드를 인식하거나 성분을 고르면 화면이 닫히고 지금처럼 검색 결과가 나온다.
- 맥락: 위 메모. 제자리 펼침이 화면을 크게 밀어 깜빡이는 느낌을 준다.
- 변경할 파일:
  - `web/src/components/ScanSheet.tsx` (새 파일) — 덮는 화면 + 뒤로 버튼 + 제목 "바코드로 찾기" + `BarcodeScanner` + 안내 문구. 카메라 오류는 이 화면 안 알림(`notice notice--error`)으로. Esc로 닫기·본문 스크롤 잠금은 `GuideModal`과 같게
  - `web/src/components/TvIngredientSheet.tsx` (새 파일) — 덮는 화면 + 뒤로 버튼 + 제목 "TV에서 들은 성분 찾기" + 성분 칩(`INGREDIENTS`)
  - `web/src/components/SearchScreen.tsx` — 제자리 상자 두 개(`scanner-box`, `tv-box`) 제거, 두 시트를 렌더. 타일은 `aria-expanded` 대신 `aria-haspopup="dialog"`, 라벨 "바코드 닫기" 전환 제거. `onError`로 홈 `setError`를 부르던 것 제거
  - `web/src/App.css` — `.scanner-box`·`.tv-box` 규칙을 시트 안 배치에 맞게 바꾸고, 타일 선택 테두리(`.quick__tile[aria-expanded='true']`)는 더 쓰지 않으므로 지움. 누를 때 회색(`:active`)은 누름 피드백이라 남김
- 참조: `web/src/components/GuideModal.tsx`(덮는 화면 뼈대·Esc·스크롤 잠금), `web/src/components/DetailModal.tsx`(topbar 뒤로 버튼)
- 검증: typecheck, build. dev 서버를 헤드리스 Chrome으로 열어 두 타일 열기·닫기 때 "내 약" 칸 위치 측정(세 값 같음), 시트 스크린샷(라이트·다크·412px), 성분 칩을 누르면 시트가 닫히고 검색이 도는지(결과는 집 회선 사정으로 오류여도 시트가 닫히는 것까지), 카메라 없는 헤드리스에서 오류 안내가 시트 안에만 뜨고 닫으면 홈에 없는지. 실제 폰 카메라는 사용자 확인.
- 안 하는 것: 기기 뒤로 가기(40), 바코드 인식 로직·`BarcodeScanner.tsx` 수정, 성분 목록 바꾸기, 탭 화면 전환 애니메이션
- 멈춤 조건: 덮는 화면에서 카메라가 홈 상자일 때와 다르게 동작하면(예: 시트 열림 애니메이션 중 `html5-qrcode`가 크기를 잘못 잡음) 멈추고 알린다
- 결과(2026-11-15): `ScanSheet.tsx`·`TvIngredientSheet.tsx`를 `GuideModal`과 같은 덮는 화면으로 만들고 홈의 제자리 상자 제거. 카메라를 못 켜면 빈 상자 대신 시트 안에 오류 안내 + "다시 켜기" 버튼(`BarcodeScanner`를 `key`로 새로 붙임) — 계획에 없던 버튼이라 알림. 타일 선택 테두리 CSS 제거, `:active` 회색은 유지. typecheck·build 통과. 헤드리스 Chrome(412×915)으로 dev와 빌드본(`vite preview`) 모두: 홈 "내 약" 칸 위치가 처음·TV 열기·뒤로 버튼·Esc·바코드 열기·닫기 내내 428px(전에는 열면 947px), 카메라 오류는 시트 안에만 있고 닫으면 없음, 성분 칩(루테인)을 누르면 시트가 닫히고 검색으로 넘어감, 콘솔 오류 0. 스크린샷 라이트(TV·바코드)·다크(바코드) 눈으로 확인. 실제 폰 카메라는 확인 안 함(사용자 확인).

### [x] 40. 기기 뒤로 가기로 덮는 화면 닫기
- 목표: 덮는 화면(상세, 사용법, 결과, 바코드, TV 성분)과 확인 창이 열려 있을 때 안드로이드 뒤로 가기(브라우저 뒤로)를 누르면 맨 위 화면 하나만 닫히고 앱은 그대로 있다. 화면을 뒤로 버튼·Esc·탭 누르기로 닫았을 때는 방문 기록에 빈 칸이 남지 않아, 그다음 뒤로 가기가 헛돌지 않는다. 확인 창을 뒤로 가기로 닫으면 "취소"와 같다.
- 맥락: 지금은 `history`를 전혀 쓰지 않아(코드 검색 결과 `popstate`·`pushState` 0건) 뒤로 가기가 덮는 화면이 아니라 앱을 벗어난다(전체 점검 2026-11-13 P1 "뒤로 가기", 아래 "전체 점검에서 남은 것"의 그 항목을 이 작업이 맡는다). 39로 덮는 화면이 둘 늘어난다.
- 방법: `web/src/lib/back-close.ts`에 훅 `useBackClose(open, onClose)`. 열릴 때 `history.pushState`로 칸을 하나 넣고 모듈 안 스택에 쌓는다. `popstate`가 오면 스택 맨 위만 닫는다. 화면 버튼으로 닫힐 때는 스택에서 빼고 넣었던 칸을 되돌린다 — 탭 누르기처럼 여러 개가 한꺼번에 닫힐 수 있어, 같은 순간 닫힌 개수를 모아 `history.go(-n)` 한 번으로 되돌리고 그때 오는 `popstate`는 무시한다. 다른 안: 주소에 `#detail` 같은 해시를 붙이는 방식은 주소가 바뀌고 새로고침 때 처리가 늘어 제외. Navigation API는 iOS Safari 지원 여부를 확인 안 해서 제외.
- 변경할 파일:
  - `web/src/lib/back-close.ts` (새 파일) — 위 훅
  - `web/src/components/DetailModal.tsx`, `web/src/components/GuideModal.tsx`, `web/src/components/ResultSheet.tsx`, `web/src/components/ScanSheet.tsx`, `web/src/components/TvIngredientSheet.tsx` — 훅 연결
  - `web/src/lib/dialog.tsx` — 확인 창이 열려 있을 때 훅 연결(뒤로 가기 = 취소)
- 참조: 각 파일의 기존 Esc 닫기 `useEffect`(같은 자리에 붙인다)
- 검증: typecheck, build. dev 서버를 헤드리스 Chrome으로 열어 화면마다 열기 → `history.back()` → 닫혔는지·주소가 앱 그대로인지·`history.length` 변화, 뒤로 버튼으로 닫은 뒤 `history.back()` 한 번에 앱 밖(about:blank)으로 나가는지(빈 칸 없음), 상세가 열린 채 탭을 눌렀을 때 기록이 맞는지, 결과 화면 위에서 확인 창을 연 뒤 뒤로 가기 두 번. 실제 안드로이드 뒤로 가기와 iOS 쓸어 넘기기는 사용자 확인.
- 안 하는 것: 탭 사이 이동을 방문 기록에 넣기(탭은 뒤로 가기 대상 아님), 탭을 오가면 검색이 사라지는 문제(`App.tsx`), 덮는 화면 초점 관리
- 멈춤 조건: iOS 홈 화면 앱에서 쓸어 넘기기 동작이 브라우저와 달라 화면이 두 번 닫히는 등 기기에서만 재현되는 문제가 나오면 멈추고 알린다. `history.go(-n)`이 기대와 다르게 동작해 단순한 방법으로 안 되면 방법을 다시 묻는다.
- 결과(2026-11-15): `lib/back-close.ts`의 `useBackClose`(모듈 스택 + `pushState`, 화면 버튼으로 닫히면 같은 순간 닫힌 개수를 마이크로태스크로 모아 `history.go(-n)`, 그 popstate는 무시)를 상세·사용법·결과·바코드·TV 성분과 확인 창에 연결. 계획과 다른 점: 확인 창은 `dialog.tsx` 대신 `ConfirmDialog.tsx` 안에 붙임(창이 떠 있을 때만 렌더되는 컴포넌트라 더 단순). typecheck·build 통과. 헤드리스 Chrome으로 dev(StrictMode)와 빌드본 모두 통과: TV 뒤로 가기로 닫힘 → 다음 뒤로 가기는 앱 밖, 바코드 뒤로 버튼·TV Esc로 닫은 뒤 뒤로 가기 한 번에 앱 밖(빈 칸 없음), 사용법 뒤로 가기로 닫히고 설정 탭 유지, 사용법 열린 채 탭 누르기 뒤 뒤로 가기 한 번에 앱 밖. 확인 창(약 1개 넣고 "모두 지우기")은 dev에서만: 뒤로 가기 = 취소(약 그대로), 취소 버튼 뒤 뒤로 가기 한 번에 앱 밖. 테스트 약은 지움. 확인 안 함: 상세·결과 화면(검색 API가 필요해 자동 확인 못 함, 같은 훅), 결과 위 확인 창 겹침, 실제 안드로이드 뒤로 버튼과 iOS 쓸어 넘기기(사용자 확인). 알려진 한계: 덮는 화면이 열린 채 새로고침하면 기록 칸 하나가 남아 뒤로 가기가 한 번 헛돎.

> 41~44는 가족 연결 작업이다(2026-11-15 사용자 요청: "부모님과 장인·장모님께 설치해 드리고, 어떤 약을 드시는지 알고 싶다. 가족이 더 늘어날 수도 있다"). 지금은 등록약이 각 폰의 IndexedDB에만 있어(`web/src/lib/db.ts:30-70`) 다른 사람이 볼 방법이 없고, 설계 문서도 V1을 "인증 없음, 로컬 only, 백업 없음"으로 정했다(`docs/product-design.md:120`, `:176`). 가족 공유는 "인증 필요"라며 미뤄 둔 항목이다(`:298`). 이 작업으로 그 결정을 바꾼다.
> 사용자 결정(대화에서 승인): 로그인 계정은 만들지 않고 **초대 링크·초대 코드**로 기기를 잇는다. 그룹을 여러 개 둘 수 있고(예: 우리 집, 처가), 그룹마다 **구성원**(약을 등록하는 부모님)과 **보는 사람**(자녀)이 있다. 앱은 지금처럼 로컬 우선으로 돌고, 서버에는 등록약 목록 사본과 마지막 사용 시각만 올린다. 검색 기록은 이번 범위 밖. 모르는 사람이 쓰는 공개(정식 계정, 개인정보처리방침)도 이번 범위 밖.
> 저장소 비교: (A) Cloudflare D1 — 그룹·구성원처럼 서로 묶인 자료에 맞고, 이미 쓰는 Pages Functions에 바인딩 하나로 붙음. Pages에서는 로컬 D1로만 개발 가능(cloudflare-docs `d1/best-practices/local-development.mdx`) **(추천)** / (B) 이미 있는 KV — 새 저장소가 없지만 반영이 최대 60초 늦고 목록 조회가 안 돼 "그룹의 구성원 목록"을 키로 따로 관리해야 함 / (C) Supabase — 계정 기능까지 있지만 쓰지 않을 기능이고 서비스가 하나 늘어남.
> 신원 방식: 기기마다 무작위 토큰(256비트)을 받아 `localStorage`에 두고, 서버에는 SHA-256 해시만 저장한다. 그룹·초대를 만드는 것은 **관리자 키**(Pages Secret `FAMILY_ADMIN_KEY`)를 가진 기기만 한다 — 아무나 그룹을 만들지 못하게. Cloudflare Access는 `pill.hgko.dev`가 DNS only라 적용 가능한지 확인 안 해서 제외.
> 알려진 위험(실제 폰에서 확인 필요): 카카오톡 안 브라우저나 iOS 홈 화면 앱은 일반 브라우저와 저장소가 따로라, 초대 링크를 연 곳과 설치한 앱이 다를 수 있다(확인 안 함). 그래서 링크와 함께 **앱 안에서 입력하는 8자리 코드**도 둔다.
> 41 → 42 → 43 → 44 순서로, 각각 따로 검증한다. 운영 D1 만들기·Secret 설정·배포는 사용자 확인 뒤에 한다.

### [x] 41. 가족 서버: D1 테이블과 `/api/family` 함수
- 완료(2026-11-15, 로컬): 함수 타입체크(임시 tsconfig) 통과, `npm run typecheck`·`build` 통과. 로컬 D1 마이그레이션 적용 후 `wrangler pages dev dist`에서 시나리오 스크립트 37개 통과(그룹·초대·연결·약 올리기·그룹 격리·다시 잇기·연결 끊기·관리자 지우기·출처·경로), 만료 코드 400, 같은 IP 31번째 시도 429(다른 IP는 통과). 운영 D1은 아직 없음 — `wrangler.toml`의 `database_id`는 임시값(00000000-…)이라 운영 DB를 만든 뒤 바꿔야 배포할 수 있다. 계획과 달라진 점: 로컬 개발용으로 `http://localhost`·`127.0.0.1` 출처를 허용(토큰 방식이라 쿠키 위조 걱정 없음), `web/.gitignore`에 `.dev.vars`·`.wrangler/` 추가, 44의 서버 부분(다시 잇기 초대)도 여기서 만들고 검증함.
- 목표: 로컬(`wrangler pages dev`)에서 curl 시나리오가 모두 기대대로 나온다 — 관리자 키로 그룹을 만들고 구성원·보는 사람 초대 코드를 받는다 → 코드로 연결해 토큰을 받는다 → 구성원 토큰으로 약 목록을 올린다 → 보는 사람 토큰으로 그 그룹 구성원의 약과 마지막 사용 시각을 본다 → 다른 그룹의 보는 사람은 못 본다(403) → 쓴 코드·만료 코드·틀린 키·틀린 토큰은 거절된다 → 구성원이 "연결 끊기"를 하면 서버에서 그 사람 행과 약이 사라진다.
- 맥락: 위 메모. 화면 작업(42~44)이 기댈 서버를 먼저 만든다.
- 변경할 파일:
  - `web/migrations/0001_family.sql` (새 파일) — `family_groups`(id, name, created_at), `family_members`(id, group_id, role `member`|`viewer`, display_name, token_hash UNIQUE, meds_json, meds_updated_at, last_seen_at, created_at), `family_invites`(code_hash, group_id, role, display_name, member_id NULL — 폰을 바꾼 구성원 다시 잇기용, expires_at, used_at). 지울 때 연결된 행은 코드에서 직접 지운다(D1 외래키 연쇄 동작은 확인 안 함)
  - `web/functions/api/family/[[path]].ts` (새 파일) — 한 파일에서 경로별 처리. `POST join`(코드 → 토큰, 역할, 그룹 이름, 구성원이면 서버에 있던 약), `GET me`(내 그룹 이름, 그 그룹의 보는 사람 이름 — 부모님께 "누가 보는지" 보여 주려고), `PUT me/meds`(구성원만, 최대 `MAX_MEDICATIONS` 10개 + 크기 제한, 마지막 사용 시각 함께 갱신), `DELETE me`(연결 끊기 = 서버의 내 행과 약 지우기), `GET view`(보는 사람만, 자기 그룹 구성원의 이름·약·마지막 사용 시각), 관리자 `GET/POST admin/groups`, `DELETE admin/groups/:id`, `POST admin/invites`(그룹, 역할, 표시 이름, 다시 잇기면 member_id), `DELETE admin/members/:id`. 토큰은 `Authorization: Bearer`, 관리자 키는 `X-Admin-Key` 헤더(상수 시간 비교). 출처 확인은 `llm.ts`와 같게. 초대 코드는 헷갈리는 글자(0/O, 1/I/L)를 뺀 8자, 7일 만료, 한 번만 사용. 코드 연결 시도는 IP별 하루 30회로 제한(KV `LLM_LIMIT`에 `family-join:` 접두사)
  - `web/wrangler.toml` — `[[d1_databases]]`(binding `FAMILY_DB`, `preview_database_id`)를 최상위와 `env.production` 둘 다에 추가(KV처럼 상속 안 될 것으로 보고 둘 다 적음)
  - `CLAUDE.md` — 구조에 `functions/api/family`·`migrations/`, 하지 말 것의 서버 전용 키 목록에 `FAMILY_ADMIN_KEY` 추가
- 참조: `web/functions/api/llm.ts`(Env 최소 인터페이스, 출처 확인, KV 횟수 제한, `jsonResponse`), `web/functions/api/nedrug/[[path]].ts`(경로 나누기)
- 검증: `npm --prefix web run typecheck`, `npm --prefix web run build`(둘 다 `functions/`는 검사하지 않으므로) + 함수 타입은 scratchpad의 임시 tsconfig로 `tsc --noEmit` 한 번. `npx wrangler d1 migrations apply <이름> --local` 후 `npx wrangler pages dev dist`로 띄워 위 목표의 curl 시나리오를 스크립트로 돌린다. 로컬 관리자 키는 테스트용 값을 `web/.dev.vars`에 둔다(`.gitignore`에 들어 있는지 먼저 확인, 없으면 추가).
- 안 하는 것: 화면(42~44), 검색 기록 저장, 운영 D1 만들기·운영 Secret·배포(사용자 확인 뒤 따로), 계정·로그인
- 멈춤 조건: `wrangler d1 create`(사용자 Cloudflare 계정에 실제 DB를 만듦)는 실행 전에 묻는다. Pages에서 D1 바인딩이 위 방식으로 안 붙거나 `[[path]]` 한 파일로 경로 처리가 안 되면 멈추고 방법을 다시 묻는다.

### [x] 42. 부모님 기기: 초대 코드로 연결, 약 목록 자동 올리기, 연결 끊기
- 완료(2026-11-15, 로컬): typecheck·build 통과. `wrangler pages dev dist` + 헤드리스 Chromium(412px) 시나리오 17개 통과 — 소문자·공백 섞인 코드로 연결, 설정에 그룹·볼 수 있는 사람 표시, 앱을 열 때 올리기(2개), 내 약에서 지우기 → 1개, 인터넷 끊고 모두 지우기 → 앱 정상·서버 그대로 → 다시 열면 0개, 연결 끊기 → 서버에서 사라지고 입력칸 복귀, 링크(`?join=`) 연결 후 주소에서 지워짐, 쓴 링크·틀린 코드는 쉬운 안내 문구, 페이지 오류 0. 등록(추가)은 로컬에 식약처 키가 없어 화면으로 못 해 보고 IndexedDB에 직접 넣었다 — 추가 경로도 같은 `refreshSignal`을 올리는 것은 코드로 확인(`SearchScreen.tsx:253`). 계획과 달라진 점: dev에서도 쓸 수 있게 `vite.config.ts`에 `/api/family` → `:8788` 프록시를 추가, 설정 문구에 "앱을 관리하는 가족도 볼 수 있어요"를 넣음(관리자 키 기기는 모든 그룹을 봄). 카카오톡 링크·iOS 홈 화면 앱 연결은 실제 폰 확인 필요.
- 목표: 설정의 "가족 연결"에서 8자리 코드를 넣거나 `https://pill.hgko.dev/?join=코드` 링크로 열면 연결되고 "가족과 연결됐어요" 안내가 뜬다(주소의 `join`은 바로 지워짐). 연결된 기기에서 약을 등록·삭제·모두 지우기 하면 몇 초 안에 서버 목록이 같아진다(41의 `GET view`로 확인). 앱을 열 때도 한 번 올린다. 인터넷이 끊겨도 앱의 다른 기능은 그대로 되고, 올리기 실패는 사용자에게 알리지 않고 다음 열 때 다시 한다. 설정에 "OO에 연결돼 있어요. 볼 수 있는 사람: 철수, 영희"가 보이고, "연결 끊기"를 확인 창으로 누르면 서버의 내 정보가 지워지고 기기는 연결 전 상태가 된다(기기의 약은 그대로).
- 맥락: 부모님이 따로 할 일 없이 자녀가 약 목록을 보게. 누가 보는지 부모님 화면에 드러나야 한다.
- 변경할 파일:
  - `web/src/lib/family.ts` (새 파일) — 토큰 저장(`localStorage` `pillcheck.family`), `joinFamily(code)`, `syncMyMedications()`(짧게 모았다가 한 번 보냄, 동시에 두 번 안 보냄), `getMyFamily()`, `leaveFamily()`, 전용 `FamilyRequestError`
  - `web/src/lib/errors.ts` — `FamilyRequestError`를 `friendlyError`에 연결(코드 틀림·만료: "초대 코드가 맞지 않거나 기한이 지났어요. 자녀에게 새 코드를 받아 주세요." 등)
  - `web/src/App.tsx` — 처음 열 때 `?join=` 처리 후 `history.replaceState`로 지우기, 열 때 한 번 올리기, `refreshSignal`이 바뀔 때 올리기
  - `web/src/components/FamilySettings.tsx` (새 파일) — 설정 안 "가족 연결" 묶음: 연결 전(코드 입력칸 + 연결 버튼), 연결 후(그룹 이름, 볼 수 있는 사람, 연결 끊기)
  - `web/src/components/SettingsPage.tsx` — "데이터" 위에 `FamilySettings` 렌더
  - `web/src/App.css` — 코드 입력칸 등 필요한 만큼만, `--pc-*` 토큰 사용
- 참조: `web/src/components/SettingsPage.tsx`(`group`·`row`·`setting` 구성, `useDialog`의 confirm·toast), `web/src/lib/healthfood-api.ts`(전용 Error + `friendlyError` 연결 방식), `web/src/lib/llm.ts`(`localStorage` 읽기·쓰기 try/catch)
- 검증: typecheck, build. `wrangler pages dev dist`(41의 로컬 D1)를 헤드리스 Chrome(412px)으로 열어: 코드로 연결 → 약 2개 등록 → curl `GET view`에 2개 → 1개 삭제 → 1개 → 모두 지우기 → 0개, 링크 연결 후 주소에 `join` 없음, 서버를 끈 상태에서 등록해도 앱 오류 없음, 연결 끊기 후 `GET view`에서 사라짐, 설정 화면 스크린샷(라이트·다크). 등록·삭제·모두 지우기 세 곳이 모두 `refreshSignal`을 올리는지 먼저 코드로 확인한다. 카카오톡 링크·iOS 홈 화면 앱에서의 연결은 사용자가 실제 폰으로 확인.
- 안 하는 것: 자녀 화면(43), 폰 바꾼 뒤 되찾기(44), `db.ts` 수정, 검색 기록
- 멈춤 조건: `refreshSignal`을 안 올리는 곳이 있어 `db.ts`나 다른 컴포넌트를 고쳐야 하면 알리고 진행한다. 카카오톡·iOS 저장소 분리로 링크 연결이 실제로 안 되는 것이 확인되면 코드 입력만 남길지 묻는다.

### [x] 43. 자녀·관리자 화면: 가족 탭과 초대 만들기
- 완료(2026-11-15, 로컬): typecheck·build 통과. 헤드리스 Chromium(412px), 저장소가 다른 컨텍스트 4개(관리자·부모님 2·보는 사람)로 시나리오 통과 — `?admin`으로 가족 탭 열림·주소 정리, 틀린 키 안내, 그룹 2개 만들기, 초대 만들기(코드 크게·공유·복사), 부모님 기기는 탭 3개 그대로, 보는 사람은 연결 후 가족 탭 생김·자기 그룹 약만 보임·관리자 버튼 없음, 글자 크게에서 탭 4개 안 넘침, 관리자 구성원 빼기 → 그 기기 연결 풀림, 페이지 오류 0. 스크린샷 라이트·다크 확인. 계획과 달라진 점: 연결·관리자 키가 바뀌면 `window` 이벤트(`pillcheck:family-changed`)로 App이 가족 탭 표시를 다시 정함, 관리자 초대 버튼 이름은 "부모님 초대"·"보는 사람 초대".
- 목표: 보는 사람 토큰이나 관리자 키가 있는 기기에만 아래 탭에 "가족"이 생긴다(부모님 기기는 탭 3개 그대로). 가족 탭에서 그룹별로 구성원 이름, 마지막 사용("3일 전"), 등록약 목록(약·영양제 구분)이 보인다. 관리자 기기는 `?admin` 주소로 연 뒤 키를 한 번 넣으면 그룹 만들기, 구성원·보는 사람 초대(표시 이름 입력 → 링크와 8자리 코드, 공유·복사 버튼), 구성원 빼기(확인 창)를 할 수 있다. 보는 사람 초대 링크로 연결한 기기는 그 그룹만 본다.
- 맥락: 친척이 늘어도 관리자가 그룹·초대만 늘리면 되게. 처남은 처가 그룹만, 형제는 우리 집 그룹만 본다.
- 변경할 파일:
  - `web/src/components/FamilyPage.tsx` (새 파일) — 그룹 → 구성원 카드 → 약 목록. 서버에 못 닿으면 `friendlyError` 안내와 다시 시도 버튼
  - `web/src/components/FamilyAdmin.tsx` (새 파일) — 관리자 키 입력, 그룹 만들기, 초대 만들기(`navigator.share`가 있으면 공유, 없으면 복사), 구성원 빼기
  - `web/src/components/BottomNav.tsx` — `ViewKey`에 `'family'` 추가, 보일 때만 항목을 넣도록 prop 추가
  - `web/src/App.tsx` — 가족 탭 화면 렌더, `?admin` 처리
  - `web/src/lib/family.ts` — 보는 사람 토큰 여러 개(그룹마다), 관리자 키 저장, `getFamilyView()`, 관리자 함수들
  - `web/src/App.css` — 구성원 카드 등 필요한 만큼만
- 참조: `web/src/components/RegisteredList.tsx`(약 목록 줄 모양), `web/src/components/SettingsPage.tsx`(묶음·줄), `DESIGN.md`(색·글꼴·컴포넌트)
- 검증: typecheck, build. 로컬에서 헤드리스 Chrome으로: 관리자 키 입력 → 그룹 두 개 만들기 → 각 그룹에 구성원 초대 → 다른 브라우저 컨텍스트(저장소가 따로)에서 구성원으로 연결해 약 등록 → 보는 사람 초대 링크로 세 번째 컨텍스트 연결 → 자기 그룹만 보이는지, 부모님 컨텍스트에는 가족 탭이 없는지, 구성원 빼기 후 목록에서 사라지는지. 스크린샷(라이트·다크·412px).
- 안 하는 것: 보는 사람이 직접 초대 만들기(관리자만), 가족 화면에서 구성원 약끼리 충돌 확인, 알림·푸시, 폰 바꾼 뒤 되찾기(44)
- 멈춤 조건: 탭 4개가 412px에서 글자 크게(`data-font-scale='large'`) 설정일 때 넘치면 배치를 묻는다.

### [x] 44. 폰을 바꾼 부모님 약 목록 되찾기
- 완료(2026-11-15, 로컬): typecheck·build 통과. 같은 브라우저 시나리오에 이어서 통과 — "다시 연결" 초대 → 빈 새 폰에서 "저장돼 있던 약 2개를 불러올까요?" → 불러오기 후 내 약 2개, 옛 폰은 연결이 풀려 입력칸 표시, 약이 있는 폰으로 다시 이으면 묻지 않고 그 폰 목록이 서버에 올라감. 구현 중 발견해 고친 것: 처음엔 `joinFamily`가 연결 즉시 기기 목록을 올려 빈 새 폰이 서버 백업을 덮어쓸 수 있었다 → 올리기를 `settleAfterJoin`(불러올지 물은 뒤 올림)으로 옮김. 42 시나리오(17개)와 API 시나리오(37개)를 다시 돌려 통과. 참고: 로컬에서 시험을 여러 번 돌리다 같은 IP 하루 30회 연결 제한(429)에 걸렸다 — 제한이 동작한다는 확인이기도 하다.
- 목표: 관리자가 가족 탭에서 구성원의 "다시 연결" 초대를 만들어 새 폰에서 연결하면, 같은 구성원으로 이어지고(이전 토큰은 더 못 씀) 새 폰에 약이 없을 때 "저장돼 있던 약 N개를 불러올까요?"가 뜬다. "불러오기"를 누르면 내 약에 들어간다. 새 폰에 이미 약이 있으면 묻지 않고 새 폰 목록이 서버로 올라간다.
- 맥락: 지금은 폰을 잃거나 바꾸면 등록약이 모두 사라진다(`docs/product-design.md:120`). 서버 사본이 생기니 백업으로 쓴다.
- 변경할 파일:
  - `web/src/components/FamilyAdmin.tsx` — 구성원마다 "다시 연결" 초대 버튼(41의 `member_id` 초대)
  - `web/src/lib/family.ts` — `joinFamily` 응답의 서버 약을 돌려줌
  - `web/src/components/FamilySettings.tsx`·`web/src/App.tsx` — 연결 직후 불러오기 확인 창, `addMedication`으로 넣기(중복·10개 한도 오류는 건너뛰고 들어간 개수를 안내)
- 참조: `web/src/lib/db.ts`의 `addMedication`, `web/src/lib/dialog.tsx`
- 검증: typecheck, build. 로컬에서 컨텍스트 A(구성원, 약 3개) → 관리자가 다시 연결 초대 → 빈 컨텍스트 B로 연결 → 확인 창 → 불러오기 후 B에 3개, A의 토큰으로 올리기가 401, 약이 있는 컨텍스트 C로 연결하면 확인 창 없이 C 목록이 서버에 올라감.
- 안 하는 것: 자동 복원(묻지 않고 넣기), 여러 기기 동시 사용 시 합치기(마지막에 올린 기기 기준)
- 멈춤 조건: 없음(41~43이 끝나 있으면 범위가 작음)

> 36~38은 홈 화면에 설치했을 때 앱처럼 보이게 하는 작업이다(2026-11-15 사용자 요청 "앱처럼 보이게"). 화면 디자인은 재디자인(7~11)으로 끝났고, 남은 차이는 설치 껍데기(상태바 색·아이콘·시작 화면)다. 방법 비교(아이콘·시작 화면): (A) `@vite-pwa/assets-generator`를 devDependency로 넣고 설정 파일 + `npm run` 명령으로 PNG를 만들어 `public/`에 커밋, manifest·`<head>`는 손으로 적음 — 다시 만들기 쉽고 빌드와 분리됨 **(추천)** / (B) `vite-plugin-pwa`의 `pwaAssets` 통합 모드 — 빌드 때 자동 생성·주입되지만 지금 쓰는 `vite-plugin-pwa` 0.21과 맞는 버전 확인이 필요하고 동작이 숨겨짐 / (C) 이미지 편집기로 손으로 만들기 — 크기 수십 개라 다시 만들기 어려움. 36 → 37 → 38 순서로, 각각 따로 검증한다.

### [x] 36. 상태바 색을 실제 바탕색에 맞추기
- 목표: 설치한 앱과 브라우저 주소창의 상단 색이 앱 바탕(`--pc-bg` 라이트 `#F8F4EE`, 다크 `#1A1815`)과 같다. 앱 안 설정에서 다크를 고르면 상태바도 바로 어두워지고, 기기가 다크여도 앱이 라이트면 상태바는 밝다.
- 맥락: manifest와 `index.html`이 예전 색 `#F2F4F6`/`#17171C`로 남아 있다(`web/vite.config.ts:21-22`, `web/index.html:6-7`). 게다가 `theme-color`가 기기 다크 설정(`prefers-color-scheme`)을 따르는데, 앱 테마는 기본이 라이트이고 설정에서 따로 바꾼다(`web/src/lib/theme.ts:26-29`). 그래서 기기가 다크면 밝은 앱 위에 검은 띠가 생긴다.
- 변경할 파일:
  - `web/vite.config.ts` — manifest `theme_color`·`background_color`를 `#F8F4EE`로
  - `web/index.html` — `media` 붙은 `theme-color` 두 줄을 `#F8F4EE` 한 줄로
  - `web/src/lib/theme.ts` — `applyEffectiveTheme`에서 `meta[name="theme-color"]`의 `content`를 라이트·다크 바탕색으로 바꿈
- 참조: `web/src/lib/theme.ts`의 `applyEffectiveTheme` (`data-theme`을 바꾸는 바로 그 자리)
- 검증: `npm --prefix web run typecheck`, `npm --prefix web run build`, `web/dist/manifest.webmanifest`의 색 확인. dev에서 설정 라이트/다크/기기 설정을 바꾸며 `<meta name="theme-color">` 값이 바뀌는지 개발자 도구로 확인. 실제 폰 상태바는 사용자 확인.
- 안 하는 것: 색 토큰 값 바꾸기, `apple-mobile-web-app-status-bar-style` 바꾸기(`default` 유지)
- 멈춤 조건: iOS 설치 앱에서 `theme-color`가 안 먹어 상태바 처리를 바꿔야 할 때(`black-translucent` 등은 화면 위 여백이 바뀌므로 묻는다)
- 결과(2026-11-15): manifest·`index.html` 색을 `#F8F4EE`로, `index.html`의 media 붙은 두 줄을 한 줄로 합침. `theme.ts`의 `applyEffectiveTheme`이 `meta[name="theme-color"]`를 앱 테마 바탕색(라이트 `#F8F4EE`, 다크 `#1A1815`)으로 바꿈. typecheck·build 통과, `dist/manifest.webmanifest`·`dist/index.html` 색 확인. dev에서 테마를 바꿔 가며 meta 값이 바뀌는지와 실제 폰 상태바는 확인 안 함(사용자 확인).

### [x] 37. 홈 화면 아이콘 PNG 만들기
- 목표: `web/public/`에 `apple-touch-icon-180x180.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`가 있고, manifest에 any 3개(SVG·192·512)와 maskable 1개가 따로 적혀 있으며, `index.html`의 `apple-touch-icon`이 PNG를 가리킨다. 아이폰 홈 화면에 아이콘이 화면 캡처가 아닌 아이콘으로 보인다.
- 맥락: 지금은 `icon.svg` 한 장뿐이다(`web/index.html:12`, `web/vite.config.ts:26`). iOS는 홈 화면 아이콘에 SVG를 쓰지 않는다. `purpose: 'any maskable'`을 한 파일에 같이 쓰면 안드로이드에서 가장자리가 잘린다. iOS 아이콘은 모서리가 투명하면 검게 채워지므로 꽉 찬 배경이어야 한다.
- 변경할 파일:
  - `web/package.json` — devDependency `@vite-pwa/assets-generator`, 스크립트 `generate-pwa-assets`
  - `web/public/icon.svg` — 시안 A 그림으로 교체
  - `web/pwa-assets.config.ts` (새 파일) — 원본 `public/icon.svg`, apple·maskable은 배경색을 채우고 안쪽 여백을 줌
  - `web/public/*.png` (생성물, 커밋)
  - `web/vite.config.ts` — manifest `icons`
  - `web/index.html` — `apple-touch-icon` PNG로, favicon은 SVG 유지
- 참조: 없음(이 저장소에 처음). 생성기 문서는 구현 때 context7로 확인한다.
- 검증: `npm --prefix web run generate-pwa-assets`, typecheck, build, `web/dist/`에 PNG가 들어갔는지와 `manifest.webmanifest` 확인, 생성된 PNG를 열어 잘림 확인. 실제 폰 설치는 사용자 확인(미리보기 배포 `npx wrangler pages deploy dist --project-name pill-check --branch preview`로 https 주소에서).
- 아이콘 그림: 2026-11-15 사용자 결정으로 시안 A(인디고 `#4A4FD0` 바탕 + 45° 캡슐 한 알, `.impeccable/mocks/app-icon.html`의 `ic-a`)로 바꾼다. 이유: 작게 봐도 알아보고, 체크처럼 "안전"으로 읽히지 않으며, 앱 안 주 버튼 색과 같다. `web/public/icon.svg`를 꽉 찬 배경(모서리 없음)으로 바꾸고 이것을 원본으로 PNG를 만든다.
- 안 하는 것: 시작 화면(38번), 앱 안 화면 바꾸기
- 멈춤 조건: 생성기가 Windows에서 안 돌거나(`sharp` 설치 실패), `vite-plugin-pwa` 0.21과 의존성이 부딪힐 때
- 결과(2026-11-15): 계획과 다른 점 — 생성기 2.0.0이 `vite-plugin-pwa` 0.21의 peer(`^0.2.6`)와 부딪혀 0.2.6을 씀(강제 설치 안 함). npm이 설치 스크립트를 막았지만 `sharp` 0.32.6은 그대로 불러와짐. 원본 `icon.svg`는 둥근 인디고 사각형 + 캡슐(연한 캡슐 위에 흰 반쪽을 얹어 두 색 사이 틈을 없앰), apple·maskable은 여백 0 + 인디고로 꽉 채움. 64·192·512·maskable 512·apple 180·favicon.ico 생성, 눈으로 확인(잘림 없음). manifest 아이콘 5개(PNG 3 + SVG any + maskable), `index.html`은 favicon.ico + SVG + apple PNG. typecheck·build 통과, PNG가 precache에 들어감. 실제 폰 설치는 확인 안 함(사용자 확인).

### [x] 38. iOS 시작 화면 넣기
- 목표: 아이폰 홈 화면에서 앱을 열 때 하얀 화면 대신 바탕색(`#F8F4EE`) + 가운데 아이콘이 보인다. `index.html`에 기기 크기별 `apple-touch-startup-image` 링크가 있다.
- 맥락: iOS는 manifest `background_color`로 시작 화면을 만들지 않고 `apple-touch-startup-image`만 쓴다. 지금은 없다.
- 변경할 파일:
  - `web/pwa-assets.config.ts` — apple 시작 화면 생성 설정(세로만, 라이트 바탕 `#F8F4EE`)
  - `web/public/apple-splash-*.png` (생성물, 커밋)
  - `web/index.html` — 생성기가 출력한 `<link rel="apple-touch-startup-image">` 줄
- 참조: 37번의 `web/pwa-assets.config.ts`
- 검증: 생성 명령, typecheck, build, `dist/` 크기 증가량 기록, PWA 미리 받기(precache) 목록에 시작 화면 PNG가 다 들어가는지 확인(`globPatterns`에 png 포함). 실제 아이폰 확인은 사용자.
- 안 하는 것: 다크 시작 화면(앱 기본 테마가 라이트라서), 가로 화면, 안드로이드 시작 화면(manifest 색·아이콘으로 자동 생성)
- 멈춤 조건: 시작 화면 PNG 합계가 1MB를 넘어 첫 설치 때 미리 받기 부담이 커질 때. 그때는 precache에서 빼는 방안을 묻는다.
- 결과(2026-11-15): 계획과 다른 점 — 생성기가 가로 화면을 항상 같이 만들어 세로 13장 + 가로 13장(합계 184KB, 1MB 기준 안). 생성기 0.2.6 목록이 iPhone 14까지라 iPhone 16 Pro·17·17 Pro(1206×2622), 16 Pro Max·17 Pro Max(1320×2868), Air(1260×2736)를 더하고 같은 크기는 합침. 아이패드는 넣지 않음. 0.2.6은 파일 이름과 출력 링크 이름이 달라(`light-`) `name`을 직접 정함. 링크 26줄 모두 실제 파일과 대조해 일치, `index.html`에 옮김. 시작 화면 PNG 1장 눈으로 확인. build 후 precache 18 → 44개(804 → 937KiB). 실제 아이폰 확인은 안 함(사용자 확인).

### [x] 35. 식약처·식품안전나라 키를 서버에만 두기
- 목표: 배포 번들에 식약처·식품안전나라 키가 없고(빌드 결과에서 키 문자열 0건), 배포본의 약 검색·DUR·영양제 검색이 34번 때와 같은 결과를 내며, dev(`npm run dev`)에서도 검색이 된다.
- 맥락: 34번으로 호출이 서버 함수를 거치게 되어, 키를 클라이언트에 둘 이유가 없어졌다. 지금은 `VITE_NEDRUG_API_KEY`·`VITE_FOODSAFETY_API_KEY`가 번들에 들어가 누구나 꺼낼 수 있다(`nedrug-api.ts:3`, `dur.ts:14`, `healthfood-api.ts:14`).
- 변경할 파일:
  - Cloudflare Pages Secret — `NEDRUG_API_KEY`, `FOODSAFETY_API_KEY` 추가(production). 값 넣는 방법은 사용자 결정
  - `web/functions/api/nedrug/[[path]].ts` — 요청에 `serviceKey`를 서버에서 붙임(클라이언트가 보낸 `serviceKey`는 지움). 다른 사이트 Origin은 403(`llm.ts`와 같은 규칙). 키 없으면 500
  - `web/functions/api/foodsafety/[[path]].ts` — `/api/foodsafety/api/<서비스>/...`를 `/api/<키>/<서비스>/...`로 바꿔 넘김. Origin 403, 키 없으면 500
  - `web/vite.config.ts` — dev 프록시도 같은 방식으로 키를 붙임(`loadEnv`로 `web/.env`의 기존 `VITE_*` 값을 Node 쪽에서만 읽음 — `.env`는 고치지 않음)
  - `web/src/lib/nedrug-api.ts`, `web/src/lib/dur.ts`, `web/src/lib/healthfood-api.ts` — 키 상수·URL의 키 제거. 키 없음 검사(`MissingApiKeyError`, `FoodSafetyKeyMissingError`, `isFoodSafetyConfigured`)는 클라이언트가 더 알 수 없으므로 지우고 `web/src/lib/errors.ts`·`web/src/components/SearchScreen.tsx:152` 호출부도 맞춤(서버 500은 기존 `NedrugRequestError` 5xx 문구로 보임)
  - `web/.env.example`, `web/README.md`, `CLAUDE.md` — 키 위치 설명 고치기
- 참조: `web/functions/api/llm.ts`의 `isAllowedOrigin`·키 없음 500 처리
- 검증: typecheck·build, 함수 파일 스크래치 tsconfig, 빌드 결과에서 Secret 값과 같은 문자열이 없는지 확인(값은 출력하지 않음), dev 서버에서 `/api/nedrug`·`/api/foodsafety` 호출 결과 코드 확인, 배포 후 키 없이 `/api/nedrug/...` 약 검색 `00`, DUR `00`, `/api/foodsafety/api/I0030/...` `INFO-000`, `Origin: https://example.com` 403
- 안 하는 것: 키 재발급(이미 공개된 옛 번들이 이전 배포 주소에 남아 있음 — 사용자에게 따로 안내), `.env` 변수 이름 바꾸기, 검색 호출 횟수 제한
- 멈춤 조건: Secret을 넣었는데 함수가 키를 못 읽어 500이 나면 멈추고 알린다
- 결과(2026-11-14): 사용자 결정으로 `web/.env` 값을 화면에 찍지 않고 `wrangler pages secret put`에 표준입력으로 넘겨 Secret 2개 추가(길이만 확인: 64자, 20자). 함수가 키를 붙이고(식약처는 클라이언트가 보낸 serviceKey를 버리고 조회 문자열은 다시 인코딩하지 않음), 다른 사이트 Origin 403. dev 프록시도 `loadEnv`로 같은 방식. 클라이언트의 키 상수·키 없음 검사·`isFoodSafetyConfigured` 제거. typecheck·build 통과, 함수 파일과 `tsconfig.node.json`(vite.config) 따로 통과, 빌드 결과에 `.env` 키 값 0건(값 비교만, 출력 안 함). dev 프록시 주소 변환은 키를 가려 확인(집 회선이 정부 서버에 못 닿아 dev 실제 호출은 확인 안 함). 배포 후 키 없이 약 검색 `00` 7건, DUR `00`, 영양제 `INFO-000` 4955건, `Origin: https://example.com` 403, 허용 밖 경로 404. 배포 직후 DUR·영양제가 522(19초)였다가 1~2분 뒤 3회 반복 모두 200 — 34번 때와 같은 현상, 원인 확인 안 함. 옛 키는 이전 배포 주소(`<해시>.pill-check.pages.dev`)의 번들에 남아 있다 — 키 재발급은 사용자 몫.

### [x] 34. 배포본 식약처 호출을 우리 서버(Cloudflare) 경유로 바꾸기
- 목표: 배포본에서 약 검색·DUR 확인·영양제 검색이 `pill.hgko.dev/api/nedrug/...`·`/api/foodsafety/...`로만 나가고, 휴대폰이 정부 서버에 직접 닿지 못하는 망에서도 검색 결과가 나온다.
- 맥락(2026-11-14 확인): 사용자 휴대폰(와이파이 끔)에서도 식약처 검색이 안 됨. 조사 결과 키와 CORS는 문제없음 — Cloudflare 서울(ICN)에서 배포 번들의 키로 `getDrugPrdtPrmsnDtlInq06` 호출 시 `resultCode 00`, 7건, `access-control-allow-origin: https://pill.hgko.dev`(식품안전나라는 `*`). 반면 집 회선(LG U+)에서는 `apis.data.go.kr`(27.101.236.63)과 `openapi.foodsafetykorea.go.kr`(116.67.90.152) 모두 접속 자체가 안 된다(11-12에는 dev 프록시로 됐음). 지금 배포본은 브라우저가 정부 서버를 직접 부르므로(`nedrug-api.ts:7-9`, `dur.ts:16-18`, `healthfood-api.ts:17`) 그 망에서 막히면 앱도 막힌다. 휴대폰 망이 막힌 이유 자체는 확인 안 함.
- 변경할 파일:
  - `web/functions/api/nedrug/[[path]].ts` (새로) — `/api/nedrug/1471000/...`를 `https://apis.data.go.kr/1471000/...`로 그대로 넘김(GET만, `1471000/` 아래만 허용)
  - `web/functions/api/foodsafety/[[path]].ts` (새로) — `/api/foodsafety/api/...`를 `https://openapi.foodsafetykorea.go.kr/api/...`로 넘김(GET만)
  - `web/src/lib/nedrug-api.ts`, `web/src/lib/dur.ts`, `web/src/lib/healthfood-api.ts` — dev/배포 분기를 없애고 항상 `/api/nedrug`·`/api/foodsafety` 사용(dev는 지금처럼 Vite 프록시가 받음)
  - `web/README.md` 알려진 제약의 "Production CORS" 줄 고치기
- 참조: `web/vite.config.ts:42-53` dev 프록시 경로 규칙, `web/functions/api/llm.ts`
- 검증: typecheck·build, 함수 파일은 스크래치 tsconfig. 배포 후 curl로 `/api/nedrug/...` 약 검색 `resultCode 00`, DUR 호출 정상, `/api/foodsafety/...` 영양제 검색 정상(집 회선에서 되는지가 곧 "정부 서버에 직접 못 닿는 망" 시험). 사용자 휴대폰 확인 요청
- 안 하는 것: 키를 서버로 옮기기(지금처럼 번들에 남음 — 따로 제안), 응답 캐시, 호출 횟수 제한
- 멈춤 조건: 운영 환경에 남은 `placement`(us-central1) 때문에 함수가 미국에서 돌아 정부 서버가 해외 요청을 막으면, placement를 지울지(그러면 AI 해설이 서울에서 Gemini를 부름 — 다시 시험 필요) 묻는다
- 결과(2026-11-14): 함수 2개 추가, 클라이언트 3곳을 항상 `/api/nedrug`·`/api/foodsafety`로. typecheck·build 통과, 함수 파일은 스크래치 tsconfig로 통과, 번들에 정부 주소 0건. 배포 후 정부 서버에 직접 못 닿는 집 회선에서 약 검색 `00` 7건, DUR `00`, 영양제 I0030 `INFO-000`(비타민 4955건, 오메가 2007건), 허용 밖 경로 404. 처음엔 영양제가 522(19초)였다 — 운영 환경 placement(us-central1)가 남아 있었고 사용자 승인으로 `web/wrangler.toml`에서 `mode = "off"`로 바꿨다. 바꾼 직후 한 번 더 522, 몇 분 뒤 정상. 미국 실행이 원인이었는지는 확실하지 않다(서울에서 돈 시험 Worker는 처음부터 정상). placement를 끈 뒤 AI 해설 5/5 200. 사용자 휴대폰 확인은 아직.

### [x] 32. KV 저장소 만들고 Pages 설정 파일로 묶기
- 목표: `pill-check` 프로젝트에 KV 바인딩 `LLM_LIMIT`가 붙은 채로 배포되고, 기존 AI 해설(`GEMINI_API_KEY`)이 그대로 200을 돌려준다.
- 맥락: 33번의 횟수 저장소. 직접 올리기 방식이라 바인딩은 `web/wrangler.toml`로 관리한다(설정 파일이 있으면 그 파일이 배포 설정의 기준이 됨).
- 변경할 파일:
  - Cloudflare 계정 — `npx --yes wrangler@4.161.0 kv namespace create pill-check-llm-limit`로 KV 만들기(바깥 계정 작업)
  - `web/wrangler.toml` (새로) — `npx --yes wrangler@4.161.0 pages download config pill-check`로 지금 프로젝트 설정(이름, `compatibility_date`)을 받아 만들고, `pages_build_output_dir = "dist"`와 `[[kv_namespaces]] binding = "LLM_LIMIT"`, `id = <위에서 만든 id>` 추가. KV id는 비밀값이 아니라 커밋한다
- 참조: 30번에서 `placement`용으로 `web/wrangler.toml`을 만들었다 지운 적 있음(그때도 Secret은 유지됨)
- 검증: `npm --prefix web run typecheck`, `npm --prefix web run build`, `web/`에서 배포 후 `/`·`/sw.js` 200, `/api/llm` POST 200 (아직 제한 로직 없음)
- 안 하는 것: 제한 로직(33번), 미리보기 환경 따로 설정
- 멈춤 조건: `pages download config` 결과에 지금 설정과 다른 값(호환 날짜·플래그)이 보이거나, 설정 파일을 넣은 뒤 `GEMINI_API_KEY`가 사라져 500이 나면 멈추고 알린다
- 결과(2026-11-14): KV `pill-check-llm-limit`(id `54d760db573647a4aed53e114625e6c8`) 만들고 `web/wrangler.toml`에 바인딩. `pages download config`로 받은 값에 30번 시험 때 넣은 production `placement`(gcp:us-central1)가 남아 있어 동작을 바꾸지 않으려고 그대로 뒀다(받은 형식 `mode = "targeted"` + `target` 배열은 배포 검사에서 거부돼 `region = ...`으로 적음). 배포 후 `/`·`/sw.js`·`/api/llm` 200, 첫 호출에 KV 키가 생겨 바인딩 확인.

### [x] 33. `/api/llm`에 IP별 하루 횟수 제한과 출처 확인 넣기
- 목표: 같은 IP에서 하루(한국 시간) 20번을 넘게 부르면 429와 한국어 안내가 오고, 다른 사이트 출처(Origin)에서 부르면 403이 오며, 앱 화면에서는 429 때 "오늘 AI 해설을 다 쓰셨어요. 내일 다시 해 보세요."가 보인다.
- 맥락: 무료 한도를 한 사람이 다 쓰지 못하게. 20번은 집 와이파이 하나에 부모님 두 분(기기별 5회 × 2)이 써도 남는 값이다. 휴대폰 데이터는 통신사가 여러 사람에게 같은 IP를 줄 수 있어(CGNAT) 모르는 사람과 한도를 나눌 수 있다 — 지금 사용자 수에선 드물다고 본다.
- 변경할 파일:
  - `web/functions/api/llm.ts` — `Env`에 `LLM_LIMIT` 추가(타입은 Workers 타입 패키지 없이 `get`/`put`만 적은 작은 인터페이스). Gemini 호출 전에: (1) `Origin` 헤더가 있고 `https://pill.hgko.dev`·`https://pill-check.pages.dev`·`*.pill-check.pages.dev`가 아니면 403, (2) 키 `llm:<CF-Connecting-IP>:<KST 날짜>` 값을 읽어 20 이상이면 429(쓰기 안 함 — 막힌 요청은 KV 쓰기를 쓰지 않음), 아니면 +1 저장(`expirationTtl` 2일). KV 바인딩이 없거나 KV 오류면 막지 않고 통과(앱이 멈추지 않게)
  - `web/src/lib/llm.ts` — `callApiRoute`에서 `res.status === 429`면 `QuotaExceededError`를 던져 기존 `friendlyError` 문구(`web/src/lib/errors.ts:38`)가 나오게
  - `web/README.md` 빌드 & 배포 — KV 바인딩과 제한 값 한 줄, `CLAUDE.md` 구조 줄에 `web/wrangler.toml` 한 줄
- 참조: `web/functions/api/llm.ts`의 `jsonResponse`·400 검사 흐름, `web/src/lib/errors.ts`의 `QuotaExceededError` 처리
- 검증: `npm --prefix web run typecheck`, `npm --prefix web run build`, `web/functions/api/llm.ts`는 타입체크 대상이 아니라 스크래치 tsconfig로 따로 검사하고 직접 읽어 확인. 배포 후 curl로 (a) 정상 Origin 1회 200, (b) `Origin: https://example.com` 403, (c) 같은 IP로 21번째 429(KV 반영 지연 때문에 몇 번 더 통과할 수 있음 — 결과에 그대로 적는다), (d) 다음 날 키가 바뀌는지는 코드로만 확인. 앱 화면 429 문구는 코드 경로로 확인(실제 기기에서 20번 쓰기는 안 함)
- 안 하는 것: 기기별 5회 제한 바꾸기, 클라이언트 하루 기준을 한국 시간으로 바꾸기(전체 점검 남은 것에 있음), 전체(모든 사용자 합계) 하루 상한, 사람 확인(Turnstile)
- 멈춤 조건: 정상 앱 요청이 403/429로 막히면 멈추고 알린다. (c) 시험 뒤에는 집 IP가 오늘 막히므로 그 시험 키 하나만 `wrangler kv key delete`로 지운다(다른 키는 건드리지 않음)
- 결과(2026-11-14): typecheck·build 통과, 함수 파일은 스크래치 tsconfig로 따로 통과. 배포 후 (a) 정상 Origin 200, (b) `Origin: https://example.com` 403, (c) Gemini 호출을 아끼려고 KV 값을 19로 맞춘 뒤 4번 호출 → 200, 429, 429, 429. 시험 키는 지웠고 다시 200. 앱 429 문구는 `callApiRoute` → `QuotaExceededError` → `errors.ts:38` 코드 경로로만 확인(기기에서 직접은 안 봄). KV 반영 지연(최대 60초)으로 몰아 부르면 몇 번 더 통과할 수 있는 점은 확인 안 함.

### [x] 30. Cloudflare Pages 프로젝트 만들고 pill.hgko.dev 연결
- 목표: `https://pill.hgko.dev`가 200과 제목 "약똑똑"을 돌려주고, `/api/llm`에 짧은 질문을 보내면 200과 답이 오고, 없는 경로(`/abc`)도 앱 첫 화면으로 열린다.
- 맥락: 대시보드 작업이라 사용자가 하고, 확인은 Claude가 한다. `hgko.dev`가 Cloudflare zone이라 도메인을 붙이면 DNS 기록이 자동으로 생긴다(Cloudflare 문서 Custom domains).
- 방식 변경 (2026-11-13 사용자 결정): GitHub 연결 대신 **wrangler 직접 올리기**. 이 PC에 wrangler 로그인이 있고 `navi-bible`·`trip-rehearsal`도 같은 방식(Git Provider: No)이다. 직접 올리기 프로젝트는 나중에 GitHub 연결로 못 바꾸지만, 등록약은 주소(`pill.hgko.dev`)에 묶이므로 나중에 GitHub 연결 프로젝트를 새로 만들어 도메인만 옮겨도 데이터는 남는다. 배포는 push로 되지 않고 `cd web && npm run build && npx wrangler pages deploy dist --project-name pill-check --branch main`으로 한다(`functions/`가 있는 `web/`에서 실행해야 서버 함수가 같이 올라간다). `VITE_*` 키는 빌드하는 PC의 `web/.env`에서 번들에 들어가므로 Cloudflare에 넣지 않는다.
- Claude가 한 일: Vercel에 넣어 둔 `pill.hgko.dev` alias 제거(`vercel alias rm`), `wrangler pages project create pill-check`, 첫 배포(`https://pill-check.pages.dev`).
- 사용자가 할 일: `GEMINI_API_KEY`를 Secret으로 넣기(대시보드 pill-check → Settings → Variables and Secrets, 또는 `npx wrangler pages secret put GEMINI_API_KEY --project-name pill-check`), Custom domains → `pill.hgko.dev`. 키는 채팅에 붙여 넣지 않는다. 키를 넣은 뒤 Claude가 다시 배포한다.
- 진행 (2026-11-14): 키 Secret 확인, 재배포, `pill-check.pages.dev/api/llm` 200. 도메인 연결 후 `pill.hgko.dev`의 화면·`/abc`·`sw.js`·manifest는 200인데 `/api/llm` POST가 여러 번에 한 번씩 502였다.
  - 원인: 도메인 DNS 기록이 프록시(주황 구름)라 한국(LG U+) 요청 일부가 홍콩(HKG) 데이터센터로 가고, Gemini가 `400 User location is not supported for the API use.`로 막는다(임시로 상태 코드를 바꿔 올려 응답 본문 확인). 함수가 돌려준 502는 zone 프록시가 "error code: 502" 화면으로 바꿔서 가려졌다. `pages.dev`는 서울(ICN)로 간다.
  - 시도했다 뺀 것: `wrangler.toml`의 `placement.region = "gcp:us-central1"` — 함수는 오마하에서 돌았지만(`cf-placement: remote-OMA`) Gemini는 여전히 위치 거부. 효과가 없어 파일을 지웠다.
  - 해결: `pill` DNS 기록을 **DNS only(회색 구름)** 로. `pages.dev` IP로 `pill.hgko.dev`를 보내는 시험(`curl --resolve`)에서 5/5 ICN·200, 인증서 검증 통과.
  - 결과 (2026-11-14): 사용자가 DNS only로 바꾼 뒤 `pill.hgko.dev`가 `pages.dev` IP로 풀리고, `/api/llm` POST 8/8 ICN·200(1.1~1.4초), `/`·`/abc`·`sw.js`·manifest 200.
  - 확인 안 함: 다른 통신사(KT·SKT)에서도 `pages.dev` IP가 서울로 가는지.
- 검증: `curl -s https://pill.hgko.dev`(200, `<title>약똑똑</title>`), `/api/llm` POST 200, `/abc` 200, `/sw.js`와 `/manifest.webmanifest` 200. 휴대폰에서 열어 검색·AI 해설을 사용자가 확인한다(집 LG U+ 와이파이에서는 2026-11-13 현재 정부 사이트가 안 열리므로 LTE로 확인).
- 안 하는 것: 루트 `hgko.dev` 설정, 광고, `ads.txt`.
- 멈춤 조건: Cloudflare 빌드 실패(Node 버전 문제면 `NODE_VERSION` 변수를 제안하고 묻는다 — Vercel은 24.x였고 Cloudflare 기본값은 확인 안 함), 도메인에서 522가 나면 멈추고 알린다.

### [x] 31. Vercel 정리와 문서 고치기
- 목표: 저장소에 Vercel 전용 코드와 설명이 남지 않고, GitHub 저장소 홈페이지 주소가 `https://pill.hgko.dev`다.
- 맥락: 30번이 확인된 뒤에 한다.
- 변경할 파일:
  - `web/api/llm.ts` — 삭제(29번 함수로 대체됨).
  - `CLAUDE.md`(4, 12줄), `.claude/rules/typescript-react.md`(14줄), `PRODUCT.md`(37줄) — "Vercel Edge Function `web/api/llm.ts`"를 "Cloudflare Pages Function `web/functions/api/llm.ts`"로.
  - `web/README.md` — "빌드 & 배포"에 Cloudflare Pages 설정(루트 `web`, 출력 `dist`, 변수 3개)을 적는다.
  - GitHub 저장소 홈페이지(`gh repo edit --homepage`) — 지금 404인 `pill-check-ten.vercel.app`을 바꾼다.
- 참조: 없음.
- 검증: `npm --prefix web run typecheck`, `npm --prefix web run build`, `grep -rn "Vercel" CLAUDE.md .claude PRODUCT.md web/README.md web/src`로 남은 곳 확인.
- 안 하는 것: `docs/product-design.md`의 과거 기록 고치기(결정 당시 기록이라 둔다), 광고.
- 멈춤 조건: Vercel 프로젝트(`pill-check`)를 지우거나 GitHub 연결을 끊는 것은 되돌릴 수 없으므로, 그때 사용자에게 묻는다. 추천은 아직 쓰는 사람이 없으니 지워서 옛 주소를 닫는 것이다.
- 진행 (2026-11-14): `web/api/llm.ts` 삭제, `CLAUDE.md`(스택·구조·검증·배포 명령 추가), `.claude/rules/typescript-react.md`, `PRODUCT.md`, `web/src/lib/llm.ts` 주석, `web/README.md` 배포 절(직접 올리기, 키 위치, DNS only 이유) 고침. `web/README.md:41`의 "Vercel preview"는 Week 0 실측용 임시 호스팅 예시라 둔다. GitHub 홈페이지를 `https://pill.hgko.dev`로 바꿈. Vercel `pill-check` 프로젝트 삭제(사용자 확인, 옛 주소 404 확인). `navi-bible`·`data-weave`·`hgko.dev` 도메인 등록은 사용자가 남기기로 함. PR #8.

### [x] 29. AI 해설 서버 함수를 Cloudflare Pages Functions로 옮기기
- 목표: `web/functions/api/llm.ts`가 지금 `/api/llm`과 같은 약속(POST `{prompt}` → `{text}` 또는 `{error}`와 같은 상태 코드)으로 동작하고, 타입체크와 빌드가 통과한다.
- 맥락: Cloudflare Pages는 프로젝트 루트(여기서는 `web/`)의 `functions/` 폴더를 서버 함수로 쓴다. `functions/api/llm.ts`가 `/api/llm` 주소가 된다. 키는 `process.env`가 아니라 `context.env`로 읽는다(Cloudflare 문서 Pages Functions › Bindings).
- 변경한 파일: `web/functions/api/llm.ts`(새로 만듦, 검사·Gemini 호출·응답 처리는 `web/api/llm.ts`를 그대로 옮김, 타입은 파일 안에 최소로 적어 새 패키지 없음), `web/src/lib/llm.ts`(안내 문구 "Vercel 배포본" → "배포본").
- 계획과 다른 점: `onRequestPost` 대신 `onRequest` 하나로 받고 POST가 아니면 405를 돌려준다. `onRequestPost`만 두면 GET 등에 405가 아닌 다른 응답이 나갈 수 있어서 지금 동작을 그대로 지키려고 바꿨다.
- 결과 (2026-11-13): `npm --prefix web run typecheck` 통과, `npm --prefix web run build` 통과. `web/functions/`는 기본 타입체크 밖이라 임시 tsconfig(strict, noUnused*, lib ES2022+DOM)로 그 파일만 `tsc` 검사해 통과. 실제 호출 확인은 30번 미리보기 주소에서 한다.

### [x] 27. 영양제끼리 같은 성분이 겹치는지 알려 주기
- 목표: 영양제를 확인할 때, 내 약의 영양제와 같은 성분(예: 비타민D, 칼슘, 오메가3)이 겹치면 결과에 "같은 성분이 겹쳐요: 비타민D (내 약: OO)"가 나온다. 겹침이 없으면 "같은 성분은 못 찾았어요"로 말하고, 괜찮다고 단정하지 않는다.
- 맥락: 지금은 영양제끼리 확인하면 "식약처 자료로는 비교할 수 없어요"뿐이다. 식약처 병용금기 자료(DUR)는 의약품끼리만 있다. 대신 앱에는 원료 글로 성분을 찾는 표(`web/src/lib/ingredient-alias.ts`, 19개 성분, 데이터로 검증한 정규식)가 이미 있다. 같은 성분을 여러 제품으로 먹으면 많이 먹게 될 수 있다(운영 AI 해설도 같은 조합에 "같은 성분이 겹쳐 너무 많이 쌓일 수 있어요"라고 답했다).
- 변경할 파일: `web/src/lib/dur.ts` 또는 새 순수 함수 파일(겹침 찾기), `web/src/lib/types.ts`, `web/src/components/ResultSheet.tsx`, 검사 스크립트(`scripts/gate-search/`).
- 검증: typecheck, build, 로컬 I0030 자료로 겹침 사례와 안 겹치는 사례를 검사한다. 412px에서 결과 화면을 본다.
- 안 하는 것: 하루 권장량, 상한량 계산(근거 자료를 확인하지 않았다). 영양제와 의약품의 상호작용(영양제 주의사항 글에서 "항응고제" 같은 약 종류를 찾는 방법은 따로 조사). 다른 공공 자료 연결(있는지 확인 안 함).
- 멈춤 조건: 별칭표 19개 밖 성분이 대부분이라 겹침을 거의 못 찾으면, 찾은 비율을 보여 주고 묻는다.
- 결과 (2026-11-13):
  - 멈춤 조건 확인: 로컬 I0030 46,295건 중 80.0%(37,020건)가 별칭표 성분을 하나 이상 가진다(많은 순: 아연, 비타민D, 비타민C, 유산균, 홍삼). 멈추지 않고 진행.
  - `ingredient-alias.ts`에 `knownIngredients`, `sharedIngredients` 추가(주된 재료 RAWMTRL_NM만 본다). `dur.ts`가 영양제 제품과 영양제 내 약 사이 겹침을 `overlap`(내 약별 겹친 성분)으로 결과에 붙인다.
  - 식약처 충돌이 없고 겹침이 있으면 노랑 "같은 성분이 겹쳐요", 내 약 줄에 "비타민 D 성분이 겹쳐요 / 성분 겹침", 근거 줄 "식약처에 신고한 재료 이름". 겹침이 없으면 "같은 성분은 못 찾았어요 … 함께 드셔도 된다는 뜻은 아니에요". 제품에 별칭표 성분이 없으면(예: 프로폴리스) 예전처럼 "식약처 자료로는 비교할 수 없어요".
  - 검증: typecheck, build 통과. `node scripts/gate-search/check-overlap.mjs` 9건 통과(실제 제품 조합 4건, 판토텐산칼슘·스테아린산마그네슘 함정 포함). check-ingredients, check-dur-coverage, check-glance 통과. 412px에서 겹침, 겹침 없음, 성분 모름, 다크, 큰 글씨 + 의약품 섞임을 가짜 응답으로 확인.

### [x] 28. 따뜻한 느낌으로 다듬기 (시안 먼저)
- 목표: 틀과 기능은 그대로 두고, 화면이 차갑게 느껴지지 않는다. 사용자가 시안을 보고 고른 방향만 반영한다.
- 맥락: 사용자 의견(2026-11-13) "기능은 심플한데 디자인이 너무 차가운 느낌". 디자인 검토에서도 "회색 바탕, 흰 상자, 남색, 선 아이콘 구성이 은행이나 설정 앱과 바꿔 끼울 수 있다"고 했다.
- 방법: 먼저 코드를 바꾸지 않고, 실제 앱 화면에 색만 덧입혀(브라우저에서만) 지금 모습과 나란히 놓은 비교 화면을 만든다. 후보는 따뜻한 미색 바탕, 옅은 색 동그라미를 깐 아이콘, 홈 인사말과 내 약 요약이다. 사용자가 고르면 `App.css` 토큰, `DESIGN.md`와 sidecar를 바꾼다.
- 검증: 대비 4.5:1 이상을 계산해 적는다. 결과 4색의 의미(빨강, 노랑, 회색)는 그대로이고, 초록을 안전 뜻으로 쓰지 않는다.
- 안 하는 것: 화면 구조 바꾸기, 브랜드 색(남색) 바꾸기(시안에서 사용자가 원하면 따로).
- 결과 (2026-11-13): 사용자가 시안(https://claude.ai/artifact/974E6VQ49p114N23JVSyqH)을 보고 "그대로 반영"을 골랐다.
  - 라이트: 바탕 #F8F4EE(따뜻한 미색), 글자 #28221D, 보조 #5A5047, #66594E, 입력 안내 #75685C. 시안 값(#F7F3EC)에서 바탕을 한 단계 밝혔다. 상세의 "시판 중단" 빨강 글자가 4.48에서 4.53:1이 되게 하려고서다.
  - 다크도 같은 방향으로 따뜻하게: 바탕 #1A1815, 상자 #25221F, 입력 안내 #A0958A(surface-2 위 4.85:1).
  - 흰 상자(묶음, 접는 원문, 홈 타일, 입력칸)에 옅은 그림자 `--pc-card-shadow`. 다크는 투명 그림자다(`none`은 다른 그림자와 함께 쓸 수 없어 `0 0 0 0 transparent`).
  - 모서리 `--pc-radius-l` 20 → 22px. 홈 타일 아이콘은 52px 동그라미이고, 둘째(TV 성분)는 복숭아색(`--pc-peach`, `--pc-peach-bg`)이다.
  - 홈 제목 "안녕하세요, 오늘도 건강하세요". 내 약이 있으면 검색창 위에 "내 약 N개를 등록해 두셨어요 / 새 제품을 찾아 약 궁합을 보세요." 카드가 나온다. 시안과 달리 카드를 누르면 내 약 탭으로 간다(눌러 보고 싶게 생긴 카드가 반응이 없으면 헷갈린다).
  - `DESIGN.md`(색, 모서리, 그림자 규칙을 "The Soft Card Rule"로)와 sidecar(`.impeccable/design.json`)를 바꿨다.
- 검증: typecheck, build, `impeccable detect` 0건. 412px 라이트와 다크에서 홈, 검색 결과, 결과, 영양제 상세를 봤다. 큰 글씨 검색 결과에서 가로 넘침이 없다(문서 폭 412). 대비는 위 숫자대로 모두 4.5:1 이상이다(아이콘은 비텍스트 기준 3:1 이상, 복숭아 4.34:1).
- 확인 안 함: 실제 폰 화면(색은 기기마다 조금씩 다르게 보인다).

### [x] 26. 쉬운 말로 바꾸기
- 목표: 버튼과 제목에 어려운 말과 오해할 말이 없다. "내 약과 확인"처럼 "약과"로 읽히는 말이 없다.
- 맥락: 화면 글자에 "원료" 18곳, "성분" 19곳, "신고" 14곳, "식약처" 18곳, "기능성" 6곳, "용법" 5곳, "대조" 4곳, "충돌" 4곳이 있다(grep, 원문 자료 제외). 식약처 원문 글은 데이터라 손대지 않는다.
- 변경할 파일: 화면 문구가 있는 컴포넌트들(`SearchScreen.tsx`, `ResultSheet.tsx`, `DetailModal.tsx`, `GuideModal.tsx`, `RegisteredList.tsx`, `SettingsPage.tsx`, `IngredientCheck.tsx`, `IngredientCard.tsx`), `web/src/lib/dur.ts`(결과 제목과 문구), `web/src/lib/errors.ts`.
- 결정 (2026-11-13): "내 약과 확인" → "약 궁합 보기". 질문형 긴 버튼("같이 먹어도 되나요?")은 큰 글씨에서 두 줄로 꺾일 수 있어 뺐다.
- 방법: 바꿀 말 목록(지금 → 바꿀 말)을 먼저 만들어 보여 주고, 승인받은 뒤 바꾼다. 면책 문구의 뜻과 "안전하다고 단정하지 않는다"는 그대로 지킨다.
- 검증: typecheck, build, 바꾼 말 grep. 412px에서 버튼이 두 줄로 꺾이지 않는지 본다(검색 결과의 작은 버튼 두 개가 한 줄).
- 안 하는 것: 식약처 원문 글 고치기.
- 결과 (2026-11-13): 비교 화면의 목록 13줄을 그대로 바꿨다(컴포넌트 8개와 `dur.ts`, 37곳). "내 약과 확인" → "약 궁합 보기"(검색 결과, 상세 아래 버튼, 사용법, 내 약 빈 화면 안내), "충돌" → "문제"(결과 제목, 내 약 줄 상태), "원료" → "재료"(영양제 상세, 성분 찾기 결과), 원문 묶음 제목은 "어디에 먹나요", "어떻게 먹나요", "주의할 점", "어디에 도움이 되나요", "먹는 방법", "들어간 재료"다. 빨간 결과의 근거 줄은 `TYPE_NAME`을 쉬운 말로 바꿔 '근거: 식약처 "함께 먹으면 안 되는 약" 자료'로 보인다(`ResultSheet.tsx`의 `SOURCE_LABEL`).
  - 목록 밖에서 함께 바꾼 것: 홈 설명과 사용법 부제의 "드시는 약과"를 "드시는 약이랑"으로 바꿨다. 사용자가 "약과"가 음식으로 읽힌다고 한 것과 같은 문제다.
- 검증: typecheck, build. 옛 말 grep 0건(데이터를 읽는 코드의 "표시량", "기준규격"은 화면에 안 나온다). 412px 큰 글씨에서 검색 결과의 "약 궁합 보기"(123×64)와 "내 약에 등록"(123×64)이 한 줄에 나란히 들어간다.

### [x] 25. 한눈에 보기를 읽기 쉽게
- 목표: 상세 맨 위 카드에서 "어디에 먹는지, 어떻게 먹는지"가 훑어만 봐도 들어온다. 원문 글자는 바꾸지 않는다(모양만 바꾼다).
- 맥락: 지금은 회색 15px 라벨 아래 18px 글이 모두 같은 굵기, 같은 간격이라 위계가 없다. 원문의 "1. 주효능·효과" 같은 소제목 줄도 본문과 똑같이 보인다.
- 변경할 파일: `web/src/components/DetailModal.tsx`(`Glance`), `web/src/App.css`(`.glance*`), 필요하면 `web/src/lib/xmlDoc.ts`(강조할 글자 찾는 순수 함수).
- 방향 (2026-11-13 사용자 선택): 질문 제목 + 숫자 강조. 제목을 "어디에 먹나요?", "어떻게 먹나요?"처럼 묻는 말로 크고 진하게 하고 아이콘을 붙인다. 먹는 법의 횟수, 정 수, 최대량 같은 숫자에 형광펜 배경을 칠한다.
- 검증: typecheck, build. 412px 라이트, 다크, 큰 글씨에서 의약품 2개, 영양제 2개를 본다. 강조가 원문 글자를 바꾸지 않았는지(카드 글자와 펼친 원문 글자 비교) 확인한다. 대비 4.5:1 이상을 계산해 적는다.
- 안 하는 것: AI 요약, 원문 고쳐 쓰기.
- 멈춤 조건: 강조 규칙이 제품마다 엉뚱한 곳을 칠하면 비율을 보여 주고 묻는다.
- 결과 (2026-11-13): 카드 칸마다 묻는 말 제목(22px 굵게)과 옅은 색 동그라미 아이콘을 붙였다. 의약품은 "어디에 먹나요?", "어떻게 먹나요?", 영양제는 "어디에 도움이 되나요?", "어떻게 먹나요?", "주의할 점이 있나요?"다. 영양제 기능성 제목은 원문의 "도움을 줄 수 있음"에 맞췄다. 효과를 단정하는 말을 피했다.
  - 먹는 법 줄의 횟수, 개수, 양, 나이에 형광펜을 칠한다(`xmlDoc.ts`의 `markDose`). 예: "1회 1~2정", "1일 3-4회", "1일 최대 4그램", "만 12세".
  - 원문 안의 소제목 줄("1. 주효능·효과", "만 12세 이상 소아 및 성인:")은 굵게 한다(`isSubheadLine`). "1) …" 같은 목록 줄은 소제목으로 보지 않는다.
  - 형광펜 색은 새 토큰 `--pc-mark-bg`다. 라이트 #FFE68A(글자 대비 13.4:1), 다크 #5A4914(7.9:1). 아이콘은 라이트 7.2:1과 4.3:1(주의, 비텍스트 기준 3:1), 다크 7.1:1과 7.5:1이다.
- 검증: typecheck, build, `node scripts/gate-search/check-glance.mjs` 32건 통과. 여기에는 원문 줄 12개의 강조 조각을 이어 붙이면 원래 글자와 같은지가 들어 있다. 412px 라이트, 다크, 큰 글씨에서 의약품(타이레놀)과 영양제(루테인+오메가3) 상세를 봤다. 식약처 서버가 안 열려 화면은 흉내 낸 응답(영양제는 로컬 I0030 실제 신고 자료)으로 띄웠다. 큰 글씨와 다크에서 가로 넘침은 없었다.
- 확인 안 함: 와파린 등 다른 의약품 실제 원문에서의 형광펜 위치(서버 불통). 검사 스크립트에는 와파린, 노바스크, 게보린, 베아제, 판콜 원문 줄을 넣었다.

### [x] 24. 여백 맞추기 (더 알아보기)
- 목표: "더 알아보기" 상자의 글자 위아래 빈칸이 같고, 다른 접는 줄과 같은 모양이다.
- 맥락: 2026-11-13 412px에서 쟀다. "모양, 보관 방법, 전체 성분 보기"와 "신고 정보와 기준규격 보기" 상자는 글자 위 28px, 아래 16px다. 상자 안쪽 여백(16px)에 펼치기 줄의 위쪽 여백(`App.css:653`의 `.disclosure { margin-top: 12px }`)이 더해진다. 같은 화면의 원문 접는 줄(`.fold`)은 64px 줄 가운데에 글자가 있고 오른쪽에 화살표가 있어 모양이 다르다(점검에서도 "펼치기 모양이 두 가지"로 지적). 나머지 화면(확인, 결과, 내 약, 설정, 사용법)의 블록 사이와 상자 안쪽 여백은 쟀을 때 고르다.
- 변경할 파일: `web/src/components/DetailModal.tsx` — 의약품과 영양제의 "더 알아보기"를 `FoldSection`으로 바꿔 `.folds` 묶음 안에 둔다. 제목 줄 글자는 "모양, 보관 방법, 전체 성분"과 "신고 정보와 기준규격"으로 짧게.
- 참조: 20번의 `FoldSection`과 `.folds`.
- 검증: typecheck, build. 412px 라이트, 다크에서 의약품과 영양제 상세 아래쪽을 보고, 상자 안 글자 위아래 빈칸을 다시 잰다.
- 안 하는 것: 성분 카드의 "섭취 시 주의사항 보기"(글 아래에 붙은 펼치기라 위쪽 여백이 맞다), 빨간 상자의 "나머지 N줄 더 보기".
- 결과 (2026-11-13): 의약품과 영양제의 "더 알아보기"를 `FoldSection`으로 바꿔 `.folds` 묶음에 넣었다. 제목 줄은 다른 원문 접는 줄과 같은 64px 줄에 오른쪽 화살표다. 글자도 "모양, 보관 방법, 전체 성분", "신고 정보와 기준규격"으로 짧게 했다.
- 검증: typecheck, build. 412px에서 의약품과 영양제 상세 아래쪽을 봤다. 접는 줄 높이 64px로 원문 줄과 같다. 나머지 화면(확인, 검색 결과, 결과, 내 약, 설정)은 블록 사이와 상자 안쪽 여백을 재서 고른 것을 확인했다.

### [x] 23. 바코드를 닫아도 앱이 살아 있게 (P0)
- 목표: 카메라를 못 켠 뒤나 켜지는 중에 스캐너를 닫아도 앱 화면이 그대로다. 예상 못 한 오류가 나도 빈 화면 대신 "문제가 생겼어요. 다시 열기"가 보인다.
- 맥락: 2026-11-13 운영 주소에서 재현했다. "바코드로 찾기" → "카메라를 켜지 못했어요" → "바코드 닫기"를 누르면 `#root`가 비고 탭도 사라진다.
  - 원인: `web/src/components/BarcodeScanner.tsx:44`의 `scanner.stop()`은 스캔 중이 아니면 Promise 거부가 아니라 그 자리에서 throw한다(`web/node_modules/html5-qrcode/esm/html5-qrcode.js:225-228`). 뒤에 붙인 `.catch`가 받지 못한다.
  - `web/src`에 오류 경계가 없어 트리 전체가 내려간다.
  - 카메라가 정상으로 켜진 뒤 닫는 경로는 문제없다(기능 점검에서 가짜 카메라로 확인).
- 변경할 파일:
  - `web/src/components/BarcodeScanner.tsx` — 정리할 때 시작이 끝나기를 기다린 뒤, 스캔 중(`scanner.isScanning`)일 때만 `stop()`을 부른다. 전체를 try/catch로 감싼다.
  - `web/src/components/ErrorBoundary.tsx` (새 파일) — 앱 맨 위 오류 경계. 해요체 안내와 "다시 열기"(새로고침) 버튼. 기술 용어 없이.
  - `web/src/main.tsx` — `<App />`을 오류 경계로 감싼다.
  - `web/src/App.css` — 오류 화면 스타일(토큰 사용, 다크 포함).
- 참조: `web/src/components/SettingsPage.tsx`(화면 구성), `web/src/lib/errors.ts`(문구 톤), `.notice`와 `.btn--primary`.
- 검증: typecheck, build. dev 서버(StrictMode)와 미리보기 빌드에서:
  - 카메라 없는 브라우저로 "바코드로 찾기" → "바코드 닫기", 다른 타일, 다른 탭을 눌러도 화면이 살아 있다.
  - 콘솔에 `Cannot stop` 오류가 없다.
  - 오류 경계: 일부러 오류를 던져 안내 화면과 "다시 열기"를 412px 라이트, 다크로 본다(확인 뒤 던지는 코드는 지운다).
- 안 하는 것: 카메라 실패 때 이름 검색으로 자동 안내하기, 영양제 바코드, 바코드 라이브러리 지연 로딩(기술 점검 P2).
- 확인 안 함으로 남는 것: 실제 폰 카메라.
- 멈춤 조건: 없음.
- 결과 (2026-11-13): `BarcodeScanner.tsx`는 닫을 때 시작이 끝나기를 기다린 뒤, 스캔 중(`scanner.isScanning`)일 때만 `stop()`을 부르고 try/catch로 감싼다. 닫힌 뒤에 온 카메라 실패는 화면에 알리지 않는다. 앱 맨 위에 `ErrorBoundary`를 뒀다(`main.tsx`). 오류가 나면 "문제가 생겼어요 / 화면을 보여 주지 못했어요. 아래 버튼을 누르면 앱을 다시 열어요. 등록한 내 약은 그대로 있어요."와 "다시 열기" 버튼(56px)이 나온다.
- 검증: typecheck, build. 카메라 없는 브라우저로 dev 서버(StrictMode)와 미리보기 빌드(운영과 같은 빌드)에서 봤다.
  - 카메라 실패 안내 뒤 "바코드 닫기" → 화면과 탭이 그대로다.
  - 연 직후 0.1초 만에 닫기 → 그대로다.
  - 열어 둔 채 다른 탭 누르기 → 그 탭으로 넘어간다.
  - 콘솔에 `Cannot stop` 오류가 없다.
  - 오류 경계: 시험용으로 오류를 던져 412px 라이트, 다크에서 안내 화면을 보고, "다시 열기"로 앱이 돌아오는 것을 봤다. 던지는 코드는 지웠다(`App.tsx` 변경 없음).
- 확인 안 함: 실제 폰 카메라, 카메라가 켜진 뒤 닫는 경로(카메라 없는 환경이라 못 봤다. 기능 점검에서는 고치기 전 코드로 정상이었다).

### [x] 22. 확인하지 못한 약을 "충돌 못 찾음"으로 보여 주지 않기 (P0)
- 목표: 식약처 자료를 받지 못한 내 약에는 "충돌 못 찾음"이 붙지 않는다. 그런 약이 있으면 결론이 "일부는 확인하지 못했어요"로 나오고 "다시 확인" 버튼이 있다. 영양제끼리는 "비교했어요"라고 말하지 않는다.
- 맥락: 2026-11-13 기능 점검에서 3번 재현됐다.
  - `web/src/lib/dur.ts:179`는 자료를 "전부" 못 받았을 때만 "지금은 확인할 수 없어요"를 낸다. 하나라도 받았거나 24시간 캐시에 있으면, 못 받은 약까지 `checked: true` 회색으로 나온다.
  - 영양제만 등록하고 영양제를 확인하면 조회 대상이 0개라 이 검사를 건너뛴다. 네트워크 요청 없이 "내 약 N개와 비교했어요, 충돌 못 찾음"이 나온다.
  - 실패 문구는 "다시 눌러 보시고"인데 결과 화면에는 "다른 제품 확인"뿐이다(`web/src/components/ResultSheet.tsx`).
  - 의심 단계였던 것: 응답 JSON에 `body`가 없어도 0행으로 보고 24시간 저장한다(`dur.ts:73-76`). 실제 오류 응답 모양은 확인 안 함. 모양과 상관없이 `body`가 없으면 실패로 처리하면 막힌다.
- 변경할 파일:
  - `web/src/lib/dur-match.ts` — 순수 함수 추가. 내 약마다 "이 약과의 비교에 필요한 자료를 받았는가"를 판단한다. 의약품끼리는 양쪽 자료가 모두 있어야 받은 것으로 본다(한쪽 자료만으로 충분한지는 확인 안 함이라 보수적으로). 의약품과 영양제 사이는 의약품 쪽 자료가 필요하다. 영양제끼리는 "비교할 자료 없음"이다.
  - `web/src/lib/dur.ts` — 받은 품목코드 집합을 넘겨 약별 상태를 결과에 싣는다. 충돌이 없고 못 받은 약이 있으면 제목을 "일부 내 약은 확인하지 못했어요"로 낸다. 비교할 수 있는 약이 하나도 없으면 "식약처 자료로는 비교할 수 없어요"로 낸다. 응답에 `body`가 없으면 실패로 처리하고 캐시하지 않는다.
  - `web/src/lib/types.ts` — `InteractionResult`에 약별 상태 칸 추가.
  - `web/src/components/ResultSheet.tsx` — 약 줄 상태에 "확인 못 함"(자료를 못 받음)과 "비교 자료 없음"(영양제끼리)을 추가한다. 못 받은 약이 있으면 하단에 "다시 확인" 버튼을 둔다. "내 약 N개와 비교했어요"의 N은 실제로 비교한 약만 센다.
  - `web/src/components/SearchScreen.tsx` — `ResultSheet`에 다시 확인 동작(`handleCheck`)을 넘긴다.
  - `web/src/components/GuideModal.tsx` — 범례의 회색 둘째 줄을 새 문구에 맞춘다(필요하면).
  - `scripts/gate-search/check-dur.mjs` — 약별 상태 함수 사례를 추가한다(네트워크 없이 도는 순수 검사).
- 참조: 18번의 `findDurConflicts`와 `isSameProduct`(`dur-match.ts`), 19번의 `.verdict__ask`.
- 검증: typecheck, build, `node scripts/gate-search/check-dur.mjs`. 새 사례:
  - 의약품 3개 중 1개만 자료를 받음 → 나머지 2개는 "확인 못 함", 결론은 "일부 내 약은 확인하지 못했어요"
  - 못 받은 약이 있어도 받은 자료에서 충돌이 나오면 빨강은 그대로
  - 영양제만 등록 + 영양제 확인 → "비교했어요"가 없고 비교 불가 안내
  - dev 서버에서 fetch를 실패시켜 412px 라이트, 다크로 화면을 본다. "다시 확인"이 다시 조회하는지 본다.
- 안 하는 것: 회색 결론 아이콘 바꾸기, "무엇을 대조했는지" 문장 추가, 영양제 대조 범위 안내(점검의 P1 "회색 네 가지 상태" 중 나머지). 요청 시간 제한(점검의 P1 검색 묶음에서 다룬다).
- 멈춤 조건: Dexie 스키마 변경이 필요해지면. 식약처 서버가 계속 안 열려 실제 자료 검사를 못 돌리면 그 사실을 알리고 묻는다.
- 결과 (2026-11-13): 내 약마다 대조 상태를 따로 낸다(`dur-match.ts`의 `medCoverage`). 의약품끼리는 양쪽 자료를 모두 받아야 대조한 것이고, 영양제끼리는 "비교할 자료 없음"이다. `checkInteraction`은 상태를 `coverage`에 실어 보낸다.
  - 충돌이 나오면 못 받은 약이 있어도 빨강은 그대로다.
  - 충돌이 없고 일부만 대조했으면 "일부 내 약은 확인하지 못했어요"가 나온다. 하나도 대조하지 못했으면 "지금은 확인할 수 없어요"다.
  - 영양제끼리는 "식약처 자료로는 비교할 수 없어요"가 나오고 "비교했어요" 목록이 없다. 조회 요청도 0건이다.
  - 결과 화면: 못 받은 약 줄은 "확인 못 함"과 "식약처 자료를 받지 못해서 비교하지 못했어요."로 보인다. 묶음 제목은 "내 약 1개와 비교했어요, 2개는 확인하지 못했어요"처럼 실제로 비교한 수만 센다. 못 받은 약이 있으면 주 버튼이 "다시 확인"이고 "AI 해설"은 숨긴다.
  - "다시 확인"은 실패한 약만 다시 조회했다(받아 둔 약은 캐시를 썼다).
- 계획과 다른 점:
  - 응답에 `body`가 없을 때 실패로 처리하는 것은 넣지 않았다. 식약처 서버가 계속 안 열려서, 자료가 0건인 정상 응답의 모양을 확인할 수 없었다. 잘못 넣으면 금기 자료가 없는 약이 전부 "확인 못 함"이 된다. 접속이 돌아오면 0건 응답과 오류 응답의 모양을 확인하고 따로 한다.
  - 검사는 `check-dur.mjs`에 넣지 않고 `scripts/gate-search/check-dur-coverage.mjs`로 따로 만들었다. `check-dur.mjs`는 시작부터 식약처를 호출해서 서버가 끊기면 돌지 않는다.
  - `GuideModal.tsx`는 고치지 않았다. 범례 문구가 새 상태와 어긋나지 않는다.
- 검증: typecheck, build, `node scripts/gate-search/check-dur-coverage.mjs` 18건 통과. dev 서버 412px에서 브라우저 안의 응답만 바꿔 네 경우를 봤다: 일부 실패(회색, 2개 확인 못 함), "다시 확인" 뒤 빨강, 전부 실패, 영양제끼리. 빨강인데 1개는 확인 못 함인 경우는 다크로 봤다.
- 확인 안 함: 실제 식약처 자료로 도는 `check-dur.mjs`(서버 불통). 매칭 코드(`findDurConflicts`)는 이번에 고치지 않았다.

### [x] 17. AI 해설 다시 살리기 (무료 등급)
- 목표: 운영 `/api/llm`이 200으로 해설을 돌려준다. 결과 화면의 "AI 해설" 버튼으로 해설이 나온다.
- 맥락: 운영 호출 결과(2026-11-12)는 HTTP 502였다. 원인은 Gemini 403 "billing account has an outstanding balance"다. Vercel에 키는 있지만, 그 키의 결제 계정에 미납이 있어 막혀 있다. 또 코드가 `gemini-1.5-flash`(`web/api/llm.ts`, `web/src/lib/llm.ts:146`)를 부르는데, 이 모델은 지금 요금 문서 목록에 없다. 무료 등급은 결제 계정에 연결하지 않은 프로젝트의 키로 쓸 수 있다(Gemini 결제 문서). 무료 등급 입력은 Google 제품 개선에 쓰인다(요금 문서). 이 앱의 질문에는 약 이름과 성분만 들어간다.
- 변경할 파일: `web/api/llm.ts`, `web/src/lib/llm.ts` — 모델 이름을 무료 등급 목록에 있는 Flash-Lite 모델로 바꾼다(구현 때 모델 문서로 이름을 다시 확인한다).
- 사용자가 할 일: AI Studio에서 결제 연결 없는 프로젝트로 새 키를 만들고, Vercel 환경 변수 `GEMINI_API_KEY`를 바꾼 뒤 다시 배포한다. 키는 채팅에 붙여 넣지 않는다.
- 검증: typecheck, build. `web/api/llm.ts`는 타입체크 대상이 아니라 직접 읽어 확인한다. 배포 뒤 운영 `/api/llm`에 짧은 질문을 보내 200을 확인한다.
- 안 하는 것: 다른 AI 회사로 바꾸기, 유료 결제.
- 멈춤 조건: 새 키로도 403이나 429가 나오면 응답을 보여 주고 묻는다.
- 진행 (2026-11-12): 코드 쪽은 끝났다. 모델을 `gemini-3.5-flash-lite`로 바꿨다(모델 문서 기준 Stable, 요금 문서 기준 무료 등급 있음). 남은 것은 사용자의 새 키 교체, 배포, 운영 호출 확인이다.
- 결과 (2026-11-13): 운영 `/api/llm`에 짧은 질문을 보내 HTTP 200과 답을 받았다(2.4초). 기능 점검에서도 운영 결과 화면의 AI 해설이 해요체 4문장으로 나오고 남은 횟수 4/5가 보였다.

### [x] 21. 꼭 읽을 문장 키우기와 알림 (P1)
- 목표: 안내 상자, 충돌 이유, 등록 방법 안내 문장이 18px 이상이다. 등록 알림은 5초 보이고 닫기 버튼이 56px이다. 다크 모드 입력칸 안내 글씨가 4.5:1 이상이다.
- 맥락: `.notice` 16px(`App.css:478`), 충돌 이유 16px(`App.css:727` 부근), 안내용 `.row__sub` 15px(`App.css:440`), 알림 3.2초(`Toast.tsx:5`), 닫기 48px. 다크 `--pc-placeholder` #7F8893은 #212128 위 4.45:1(`App.css:89`, 자동 점검).
- 변경할 파일: `web/src/App.css`, `web/src/components/Toast.tsx`, 필요하면 안내 문장에만 쓰는 클래스(`SearchScreen.tsx`, `RegisteredList.tsx`). `DESIGN.md`의 placeholder 다크 값.
- 참조: `--fs-body` 토큰, 큰 글씨 모드 규칙(`App.css:121-131`).
- 검증: typecheck, build. 412px 기본 글씨와 큰 글씨에서 결과, 검색, 내 약 화면이 넘치지 않는지 본다. 바꾼 색의 대비를 계산해 적는다.
- 안 하는 것: 제조사 줄처럼 훑어보는 보조 글씨(15px 유지).
- 멈춤 조건: 없음.
- 결과 (2026-11-13): `.notice`와 충돌 이유(`.compare-row__why`)를 `--fs-body`(18px, 큰 글씨 21px)로 올렸다. 안내 문장 4곳에 `.row__sub--guide`(18px)를 붙였다: 검색 화면의 등록 방법, 설정의 글자 크기, 화면 밝기, 모두 지우기 안내. 알림은 5초 보이고 닫기 버튼은 56px다. 다크 `--pc-placeholder`를 #7F8893(4.45:1)에서 #868F9A로 바꿨다. #212128 위에서 4.88:1이다. 다크 값은 `DESIGN.md`가 아니라 sidecar `.impeccable/design.json`에 있어서 그쪽을 고쳤다.
- 검증: typecheck, build. dev 서버 412px 큰 글씨에서 알림(닫기 56px), 결과 화면(충돌 이유 21px), 설정을 봤다. 가로 넘침은 없었다(문서 폭 412).


### [x] 20. 상세 화면 정리 (P1)
- 목표: 상세 첫 화면에서 "어디에 먹는지, 어떻게 먹는지, 먹으면 안 되는 경우"가 원문 발췌로 바로 보인다. 긴 원문은 접혀 있다. 영양제 상세의 TV 성분 확인은 아래로 내려가 한 줄로 접혀 있다. 검색에서 연 상세에는 "내 약과 확인", "내 약에 등록"이 화면 아래에 있다.
- 맥락: 의약품 상세가 세로 6,455px로 원문을 다 펼친다. 영양제 상세는 칩 19개가 함량보다 먼저 나온다. 사용자도 "글자만 많아 어른들이 다 안 읽는다", "상세에 TV 성분 확인이 왜 뜨나"라고 했다.
- 변경할 파일:
  - `web/src/components/DetailModal.tsx` — 맨 위 "한눈에 보기" 카드. 의약품은 효능 첫 항목, 용법 첫 항목, 주의사항 중 "복용(투여)하지 말 것" 항목. 영양제는 주된 기능성 첫 항목, 섭취 방법, 섭취 시 주의사항 첫 항목. 글은 원문 그대로 가져오고 지어내지 않는다. "하지 말 것" 항목은 빨간 상자로 따로 보인다. 효능 아래 긴 글(용법, 주의사항 전체, 원료)은 제목 줄을 누르면 펼쳐진다(말줄임으로 자르지 않는다). TV 성분 확인은 "이 성분 들어 있나요?" 접힌 줄로 아래쪽에.
  - `web/src/lib/xmlDoc.ts` — 섹션과 항목에서 첫 항목, "하지 말 것" 항목을 찾는 순수 함수(필요하면).
  - `web/src/components/SearchScreen.tsx`, `web/src/App.tsx` — 상세를 열 때 등록, 확인 동작을 함께 넘긴다(`DetailTarget`에 선택 칸). 내 약 목록에서 연 상세에는 버튼이 없다.
  - `web/src/App.css` — 카드, 빨간 상자, 접힘 줄, 하단 버튼 줄(기존 `.action-bar` 재사용).
- 참조: `.action-bar`(결과 화면 하단 버튼), `.disclosure`(지금의 "더 알아보기" 접힘), `DESIGN.md`.
- 검증: typecheck, build. dev 서버 412px 라이트, 다크, 큰 글씨에서 의약품 2개(타이레놀, 와파린), 영양제 2개를 열어 본다. 원문 발췌가 원문과 같은 글자인지 눈으로 대조한다. 첫 화면 높이 안에 카드가 보이는지 본다.
- 안 하는 것: AI 요약, 원문 문장 고쳐 쓰기, TV 성분 칩 개수 줄이기(P2라 범위 밖).
- 멈춤 조건: 원문 구조가 제품마다 달라 "하지 말 것" 항목을 안정적으로 못 찾으면, 찾은 비율을 보여 주고 묻는다.
- 결과 (2026-11-13): 상세 맨 위에 "한눈에 보기" 카드를 넣었다. 의약품은 효능과 먹는 법, 영양제는 기능성, 먹는 법, 주의 첫 줄이다. 원문을 위에서부터 줄 단위로 160자 안팎까지 그대로 옮긴다(`xmlDoc.ts`의 `docLines`, `plainLines`, `leadLines`). 줄 중간에서 자르지 않는다. 계획의 "첫 항목"을 바꾼 이유는 이렇다. 효능 첫 항목이 비어 있는 제품(게보린, 리피토)과 짧은 항목이 여럿인 제품(와파린 4개)이 있었다.
  - 주의사항에서 "…하지 말 것" 항목(`findDontArticle`)을 빨간 상자로 따로 보인다. 원문 제목이 상자 제목이다. 5줄까지 보이고 나머지는 "나머지 N줄 더 보기"로 펼친다. 의약품 79개 중 74개에서 찾았다. 못 찾은 5개 중 2개는 그런 항목이 없고, 3개는 항목 제목이 비어 있다.
  - 계획과 다른 점: 효능도 포함해 원문 섹션을 모두 "식약처 원문 전체" 아래 접힌 줄로 뒀다. 요약이 카드에 있어서 효능만 펼치면 같은 글이 두 번 나온다. 제목 줄은 64px 높이이고 누르면 펼쳐진다.
  - 영양제의 TV 성분 확인은 원문 아래 "이 성분 들어 있나요?" 접힌 줄로 옮겼다.
  - 검색에서 연 상세 아래에 "내 약에 등록"(이미 등록했으면 없음)과 "내 약과 확인"이 있다. 누르면 상세를 닫고 검색 화면의 같은 동작을 한다(`DetailTarget.actions`). 상세는 검색 화면에서만 열린다.
  - 함께 고친 버그: 와파린처럼 효능 원문이 항목 제목만 있으면 "효능과 효과"가 통째로 숨겨졌다. 제목만 있는 항목도 내용으로 친다.
- 검증: typecheck, build. dev 서버 412px에서 의약품 2개(와파린, 타이레놀)와 영양제 2개(100억 유산균 아연&비타민D, 20100 루테인지아잔틴 듀얼)를 열어 봤다. 와파린은 다크와 큰 글씨에서도 봤고, 가로 넘침은 없었다. 첫 화면 안에 카드가 보인다. 와파린 상세 높이는 1,898px다(예전 의약품 상세는 6,455px). 타이레놀은 카드와 펼친 원문의 글자가 같았다. 영양제 상세에서 아래 "내 약과 확인"을 누르면 상세가 닫히고 결과 화면이 나왔다.


### [x] 19. 회색 결과가 "괜찮다"로 읽히지 않게 (P1)
- 목표: 충돌을 못 찾은 결과의 제목이 판정처럼 읽히지 않고, 약사 확인 안내가 결론 상자 안에 있다. 사용법에서 "자료 없음"과 "충돌 못 찾음"을 나눠 설명한다.
- 맥락: 지금 "확인된 충돌은 없어요"가 빨간 결론과 같은 30px 굵은 글씨라 어르신이 "괜찮대"로 기억하기 쉽다. 사용법 범례는 회색 하나에 두 뜻을 섞는다(`GuideModal.tsx`).
- 변경할 파일: `web/src/lib/dur.ts`(회색 제목과 문구, 예: "식약처 자료에서는 충돌을 못 찾았어요"), `web/src/components/ResultSheet.tsx`(회색 결론 상자 안 약사 안내), `web/src/components/GuideModal.tsx`(범례), 필요하면 `web/src/App.css`.
- 참조: 빨간 결과의 "약사에게 이 화면을 보여 주세요" 구성(`dur.ts`, `ResultSheet.tsx`).
- 검증: typecheck, build. 412px 라이트와 다크에서 회색 결과와 사용법 창을 본다. "안전" 단정 문구가 없는지 grep.
- 안 하는 것: 초록 단계 새로 쓰기, 결과 4색 의미 바꾸기.
- 멈춤 조건: 없음.
- 결과 (2026-11-13): 회색 제목을 "식약처 자료에서는 충돌을 못 찾았어요"로, 문구를 "자료에 없는 조합도 있어요. 함께 드셔도 된다는 뜻은 아니에요."로 바꿨다. 등록약과 대조한 회색 결과에만 결론 상자 안 구분선 아래 굵은 "드시기 전에 약사에게 이 화면을 보여 주세요."가 붙는다(`.verdict__ask`). 내 약 줄의 "확인된 충돌 없음"은 "충돌 못 찾음"으로 바꿨다. 사용법 범례의 회색은 "식약처 자료에서 충돌을 못 찾았어요. 함께 드셔도 된다는 뜻은 아니니 약사에게 물어보세요"와 "자료가 없거나 지금 받아 오지 못했어요" 두 줄로 나눴다.
- 검증: typecheck, build. dev 서버 412px 라이트, 다크에서 타이레놀 확인(회색) 화면과 사용법 범례를 봤다. "안전" 단정 문구 grep 0건(주석 한 줄뿐).


### [x] 18. 충돌 판정 바로잡기 (P0)
- 목표: 실제 병용금기 조합이 빨강으로 나오고, 자기 자신과 비교한 가짜 빨강과 "(성분 이름 없음)"이 사라진다. 결과 화면에서 어떤 내 약과 충돌하는지 바로 보인다.
- 맥락: 2026-11-12 식약처 DUR API(`getUsjntTabooInfoList03`)를 직접 받아 확인했다(키는 `scripts/gate-search/lib.mjs`로 읽고 출력하지 않음).
  - 응답의 상대 약은 `MIXTURE_ITEM_SEQ`, `MIXTURE_INGR_KOR_NAME`, `MIXTURE_MAIN_INGR`([M코드]) 칸에 있다. 지금 코드가 상대 성분으로 쓰는 `MIX_INGR`는 노비르정 427행 중 61행에만 값이 있고, 그것도 복합제의 자기 쪽 성분이다.
  - 그래서 노비르정(리토나비르)을 등록하고 심바로드정(심바스타틴, 식약처 병용금기)을 확인하면 지금 로직은 회색이다. 상대 칸으로 맞춘 시험 코드는 빨강을 냈다.
  - 이미 등록한 심바로드정을 다시 확인하면 자기 자신과 비교해 "심바로드정 x (성분 이름 없음)" 빨강이 나온다(`dur.ts:174` 반복문, `dur.ts:198`).
  - 한 약의 행이 200건을 넘는다(노비르정 427, 심바로드정 275, 클래리시드 252). 지금은 1쪽 200건만 받는다(`dur.ts:28`, `dur.ts:65-66`). `numOfRows`는 500까지 되고 1000은 빈 응답이다.
  - 검색 결과의 의약품 `ingredient`는 `item.MAIN_INGR`(`SearchScreen.tsx:61`)인데, 이 API 응답에는 `MAIN_INGR`이 없고 `MAIN_ITEM_INGR`([M코드]한글)만 있다. 그래서 등록약 `mainIngredient`가 비어 있다.
  - 점검에서 나온 "클래리트로마이신 + 리토나비르가 회색" 사례는 DUR 자료에 그 조합 행이 양쪽 모두 없었다. 버그가 아니다.
- 변경할 파일:
  - `web/src/lib/dur-match.ts` (새 파일) — import 없는 순수 매칭 함수. 등록약과 확인 제품이 같으면 건너뛴다. 의약품끼리는 `ITEM_SEQ`와 `MIXTURE_ITEM_SEQ` 양방향, 보조로 [M코드] 일치. 영양제 쪽은 `MIXTURE_INGR_KOR_NAME`(괄호 뗀 이름)이 원료 글자에 있는지. 상대 성분 이름은 `MIXTURE_INGR_KOR_NAME`/`INGR_KOR_NAME`에서 가져오고, 비면 상대 제품 이름을 쓴다.
  - `web/src/lib/dur.ts` — 모든 쪽을 받는다(첫 쪽의 `totalCount`로 나머지를 병렬로). 캐시 키를 `itemSeq-v2:`로 바꿔 예전에 잘린 캐시를 쓰지 않는다(Dexie 스키마는 그대로). 캐시에는 매칭에 쓰는 칸만 남긴다. 매칭은 `dur-match.ts`를 쓴다. 결과 상세에 확인 제품이 이미 내 약에 있는지 표시한다.
  - `web/src/components/SearchScreen.tsx` — 의약품 `ingredient`를 `MAIN_ITEM_INGR`로.
  - `web/src/components/ResultSheet.tsx` — 결론 아래에 충돌한 내 약 이름 줄(조사가 필요 없는 형태, 예: "함께 드시면 안 되는 내 약: 노비르정"). 약 목록은 빨강, 노랑, 나머지 순. "이미 내 약에 있는 제품이에요" 안내.
  - `web/src/lib/types.ts` — `InteractionResult`에 필요한 칸 추가.
  - `scripts/gate-search/check-dur.mjs` (새 파일) — 실제 DUR 자료로 매칭을 검사한다.
- 참조: `web/src/lib/ingredient-alias.ts`와 `scripts/gate-search/check-ingredients.mjs`(Node가 .ts를 바로 읽는 구조), `scripts/gate-search/lib.mjs`(키 읽기와 가리기).
- 검증: typecheck, build. `node scripts/gate-search/check-dur.mjs`로 확인할 사례:
  - 노비르정 등록 + 심바로드정 확인 → 빨강, 상대 성분 심바스타틴
  - 노비르정과 심바로드정 등록 + 심바로드정 다시 확인 → 노비르정 줄에만 빨강, "(성분 이름 없음)" 없음
  - 충돌 없는 조합(예: 타이레놀 + 심바로드정) → 회색
  - dev 서버에서 같은 조합으로 결과 화면을 412px로 본다.
- 안 하는 것: 병용주의(노랑) 자료 연결. 이 API 응답의 `TYPE_NAME`은 병용금기뿐이었고, 병용주의를 주는 곳은 확인 안 함(따로 조사 제안). 이미 저장된 등록약의 `mainIngredient` 채우기(의약품끼리는 품목코드로 맞으므로 필요 없음).
- 멈춤 조건: Dexie 스키마 변경이 필요해지면. 모든 쪽을 받는 시간이 한 번 확인에 5초를 넘으면 방법을 다시 묻는다.
- 결과 (2026-11-13): `dur-match.ts`의 `findDurConflicts`로 매칭한다. 행의 A가 내 약이고 상대가 확인 제품이면 `MIXTURE_INGR_KOR_NAME`을, 반대면 `INGR_KOR_NAME`을 충돌 성분으로 쓴다. 확인 제품과 같은 내 약은 건너뛴다(`isSameProduct`). `dur.ts`는 500건씩 모든 쪽을 받고, 캐시 키는 `itemSeq-v2:`, 매칭 칸만 저장한다. 다른 내 약이 하나도 없으면 "비교할 다른 내 약이 없어요"를 보여 준다.
  - 결과 화면: 결론 아래 "함께 드시면 안 되는 내 약: 노비르정(리토나비르)" 줄이 나온다. 목록은 빨강, 노랑, 충돌 없음, 확인한 제품 자신 순이다. 자신은 "이미 내 약에 있는 제품이에요. 이 약과는 비교하지 않아요."로 표시하고, "내 약 N개와 비교했어요"의 N에서 뺀다.
  - 이제 의약품 `ingredient`가 한글 주성분이라 AI 해설 질문에도 성분 이름이 들어간다(`promptBuilder.ts`는 그대로).
- 검증: typecheck, build, `node scripts/gate-search/check-dur.mjs` 8건 모두 통과(모든 쪽 받기 3건, 매칭 5건). 확인한 매칭은 계획의 3건과 반대 방향(심바로드정 등록 + 노비르정 확인, 리토나비르), 비타민C 영양제(없음)다. dev 서버 412px 라이트, 다크에서 심바로드정 다시 확인 화면(빨강, 노비르정 줄만 빨강, 자신 줄 따로)과 타이레놀 확인(회색)을 봤다.
- 시간: 식약처 응답 한 번이 약 3초다. 쪽 수와 관계없다(0행인 타이레놀도 3.2초). 앱은 약마다 병렬로 받아서, 처음 확인할 때 결과까지 약 4초 걸렸다. 두 번째부터는 캐시를 쓴다.
- 확인 안 함: 등록약이 확인 제품 하나뿐인 경우의 화면, 영양제를 등록한 상태의 실제 화면.


### [x] 16. TV 성분 19개로 늘리기와 표 밖 성분 찾기
- 목표: 성분 칩을 20개 정도로 늘리고 데이터로 검증한다. 표에 없는 말은 원료 이름 글자로 찾되, 없다고 단정하지 않는다.
- 결과 (2026-11-12): 별칭표가 5개에서 19개가 됐다. 추가한 성분은 홍삼, 유산균, 비타민 C, 칼슘, 마그네슘, 아연, 코엔자임Q10, MSM, 쏘팔메토, 가르시니아, 콜라겐, 글루코사민, 보스웰리아, 히알루론산이다.
  - 정규식에서 뺀 비슷한 이름:
    - 판토텐산칼슘, 스테아린산칼슘, 카복시메틸셀룰로스칼슘 (칼슘 아님)
    - 스테아린산마그네슘 (첨가물)
    - N-아세틸글루코사민, 메틸테트라히드로엽산글루코사민 (글루코사민 아님)
  - 크릴오일은 건강기능식품 신고가 20건뿐이라 뺐다. 표 밖 말은 글자로 찾는다.
  - 표 밖 말은 `text-yes`면 "원료 이름에 있어요", `text-no`면 "원료 이름에서 못 찾았어요. 다른 이름으로 신고됐을 수도 있어요"로 보여 준다(회색).
  - 요약 JSON을 다시 만들었다. 생성할 때 가운뎃점은 쉼표로 바꾸고(영·유아는 영유아), 영문 번역 문장과 "1)" 번호를 뺀다.
- 검증: `check-ingredients.mjs` 모두 통과, typecheck, build. 412px에서 칩 배치와 `text-no` 결과를 확인했다.
- 사람 확인 필요: `check-ingredients.mjs`의 기대값 3건을 바꿨다. "홍삼"이 표에 들어가서 `undefined`가 `red-ginseng`으로, 비에날씬 × 홍삼이 `unknown`에서 `no`로 바뀌었다. 표에 없는 말의 예는 "노니"로 옮겨 `undefined`와 `text-no`를 기대한다. 새 사례 7건도 추가했다.

### [x] 15. 의약품 바코드로 찾기
- 목표: 의약품 상자 바코드를 찍으면 그 약이 나오고, 못 찾으면 이름으로 찾으라고 안내한다.
- 결과 (2026-11-12): 식약처 `getDrugPrdtPrmsnDtlInq06`에 `bar_code` 요청 변수가 있다. dev 프록시로 호출해 확인했다: 8806469025712는 타이레놀정500밀리그람 1건, 없는 번호는 0건. 다만 12자리처럼 일부만 같아도 걸려서, 응답의 `BAR_CODE` 목록에 찍은 번호가 그대로 있는 것만 남긴다(`searchDrugByBarcode`). 8~14자리 숫자가 아니거나 못 찾으면 "이 바코드로는 제품을 못 찾았어요. 영양제는 아직 바코드로 찾을 수 없으니, 제품 이름으로 찾아 주세요."를 안내한다.
- 검증: typecheck, build. 브라우저에서 조회 함수 3건을 확인했다(정확한 번호 1건, 12자리 0건, 없는 번호 0건).
- 확인 안 함: 폰 카메라로 실제 상자를 찍는 흐름. dev PC에 카메라가 없다.

### [x] 14. 문구 다듬기와 가운뎃점 없애기
- 목표: 화면 문구에 가운뎃점이 없고, 기계가 쓴 느낌의 표현이 없다.
- 결과 (2026-11-12): 화면 문구의 가운뎃점을 모두 없앴다(남은 것은 주석뿐). 정보 줄은 줄로 나눴다. 첫 줄은 종류와 등록 여부, 둘째 줄은 제조사, 셋째 줄은 같은 이름 신고 건수다.
  - 면책 문구 5곳을 "식품의약품안전처 공개 자료로 만든 참고용 정보예요. 진료가 아니며 약사나 의사 상담을 대신하지 않아요."로 통일했다. 해요체이고 뜻은 그대로다.
  - `을(를)`, `(으)로`는 조사 함수 대신 조사가 필요 없는 문장으로 바꿨다(예: "OO 내 약에 등록했어요"). 계획의 `josa.ts`는 만들지 않았다.
  - 함께 고친 버그: 지우기 확인 창 제목이 "영양제을 지울까요?"로 나왔다.
  - 영문 그대로 보이던 것:
    - 카메라 오류 메시지
    - 등록 개수 초과·중복 메시지(합쇼체)
    - AI 사용량 초과 메시지(일반 오류로 덮였음)
  - `errors.ts`에서 해요체로 바꿨다.
  - AI 지시문(`promptBuilder.ts`)도 해요체, 가운뎃점·기호 금지, 마지막 줄 "드시기 전에 약사나 의사와 상담해 주세요."로 바꿨다. AI 답이 화면에 그대로 나오기 때문이다. 계획에서는 범위 밖으로 적었던 부분이다.
- 검증: typecheck, build, 가운뎃점 grep 0건. 412px에서 검색 결과, 상세, 결과, 내 약, 지우기 확인, 설정, 토스트를 확인했다.
- 남은 것: 식약처 원문 데이터(상세의 기능성, 주의사항 원문)에는 가운뎃점이 그대로 있다. 데이터라서 손대지 않았다.

### [x] 13. 누를 때 깜빡임 없애기
- 목표: 버튼을 누르고 뗄 때, 다시 검색할 때 화면 일부가 사라졌다 나타나지 않는다.
- 결과 (2026-11-12): 브라우저에서 DOM 변화를 기록해 원인 두 개를 확정했다.
  - "내 약과 확인": 17ms 동안 스피너와 반투명 버튼이 나왔다가 돌아왔다. 0.3초가 넘을 때만 보이게 했다(`useDelayed`). 중복 누름은 핸들러에서 막는다.
  - 다시 검색할 때: 성분 카드가 약 1초 사라졌다. 검색어를 결과와 함께 바꾸고, 찾는 동안에도 카드를 둔다.
  - 확인 타일의 선택 테두리와 설정 선택 버튼의 그림자·글자색에 전환을 넣었다. 타일은 그림자 목록 모양을 맞춰서 실제로 이어지게 했다.
- 검증: typecheck, build. 수정 뒤 같은 기록에서 카드 제거와 스피너 깜빡임이 없어졌다.

### [x] 12. 앱 업데이트 즉시 반영
- 목표: 새 버전이 배포되면 앱이 바로 새 화면으로 바뀐다.
- 결과 (2026-11-12): `main.tsx`에서 `registerSW({ immediate: true })`를 호출한다. autoUpdate 모드라 새 서비스 워커가 활성화되면 한 번 새로고침한다. 앱으로 돌아올 때(`visibilitychange`)마다 새 버전을 확인한다. `injectRegister`는 자동으로 꺼져 등록 스크립트가 중복되지 않는다(`dist/index.html`에 `registerSW.js` 없음).
- 검증: typecheck, build. 미리보기 서버에서 확인했다: 제목만 바꿔 다시 빌드하고 업데이트를 확인하니, 페이지가 저절로 다시 열리고 새 제목이 보였다.
- 주의: 이미 옛 버전을 연 기기는 이번 배포 한 번만 더 열어야 한다. 옛 등록 코드에는 새로고침 동작이 없다.

### [x] 11. 마감 검토와 디자인 시스템 기록
- 목표: impeccable 검출기(`impeccable detect`) 결과 정리, 412px·데스크톱 캡처로 마감 검토(별도 검토 에이전트), 지적 반영, `DESIGN.md`(디자인 시스템)와 `.impeccable/design.json` 작성.
- 검증: typecheck, build, 검토 판정 기록.
- 안 하는 것(7~11 공통): 기능 추가, 문구 의미 변경, OS별 다른 디자인, 앱 마켓 포장(Capacitor).
- 결과(2026-11-12): impeccable detect [] (전후 두 번). 별도 검토 에이전트 마감 검토: 1차 recapture(캡처 불량: 탭바 겹침·축소, 빨강·노랑 없음) → 다시 찍어 2차 fix(8건: 제목 위 꼬리표, 어색한 줄바꿈, 흐린 글자 대비, 56px 터치, 결과 화면 아래 탭바 유지, 홈·검색 결과 면책 표시, 다크 주 버튼, 아이콘 그리기 dasharray) → 일괄 수정 → 3차 6건 해결·2건 남음 → 수정 → 최종 ship(이 수정 목록 범위, 빨강·노랑은 실제 컴포넌트에 만든 데이터로 확인, 실제 DUR 빨강 데이터는 미확인). DESIGN.md(디자인 시스템, 토큰 frontmatter)와 .impeccable/design.json 작성(문서화 에이전트). 쓰이지 않던 옛 CSS 별칭 삭제. typecheck·build·check-ingredients 통과.

### [x] 10. 내 약·설정·대화상자·토스트·안내
- 목표: 내 약 탭(묶음 목록, 추가 버튼, 삭제는 떨어진 자리), 설정(묶음 목록 행 + 스위치/선택), 확인 대화상자·토스트·첫 사용 안내·설치 안내가 같은 문법.
- 변경할 파일: `RegisteredList.tsx`, `SettingsPage.tsx`, `ConfirmDialog.tsx`, `Toast.tsx`, `GuideModal.tsx`, `InstallHint.tsx`, `Disclaimer.tsx`(문구 그대로), `web/src/App.css`.
- 검증: typecheck, build. dev에서 등록 0개·10개(한도), 삭제 확인, 글자 크게, 다크 전환.
- 결과(2026-11-12): typecheck·build 통과. 내 약(묶음 목록, 오른쪽 끝 떨어진 '지우기', 빈 상태 3단계 안내, 약 추가 버튼→확인 탭), 설정(묶음 목록 + 세그먼트 선택, 모두 지우기 빨간 줄), 확인 대화상자(가운데, 취소/지우기, 열릴 때 포커스 테두리 숨김), 토스트(위쪽 어두운 알약), 사용법(화면 전체), 홈 화면 추가 안내 모두 새 문법. 이모지 아이콘 전부 lucide로. '내 약' 구절은 줄바꿈 안 되는 공백으로 묶음(18곳). legacy.css 삭제. 사용법 색 설명에서 초록은 앱이 내지 않으므로 뺐다. Disclaimer.tsx는 쓰이지 않지만 규칙대로 유지(문구 그대로, 스타일만 fineprint). dev 412px 라이트·다크·큰 글씨 확인.

### [x] 9. 상세 화면(의약품·영양제)
- 목표: 모달 대신 앱처럼 화면 전체를 덮는 상세(위에 뒤로 버튼). 영양제: 회수 안내, TV 성분 확인(칩 + 결과), 함량 목록, 기능성·섭취·주의, 가격 보기 버튼, 면책. 의약품: 시판 중단 안내, 효능·용법·주의, 더 보기.
- 변경할 파일: `web/src/components/DetailModal.tsx`, `IngredientCheck.tsx`, `web/src/App.css`.
- 검증: typecheck, build. dev에서 회수 제품(메타그린 슬림업), B-3 ✅/❌, 시판 중단 의약품, 긴 원료 목록이 잘리지 않는지.
- 결과(2026-11-12): typecheck·build 통과. 상세를 모달 대신 화면 전체를 덮는 화면(상단 바 뒤로·의약품/영양제)으로. 의약품: 꼬리표(전문/일반·시판 중단), 시판 중단 안내, 주성분·효능·용법·주의(묶음 상자), '더 알아보기' 펼치기(모양·보관·전체 성분). 영양제: 회수 안내(빨강), TV 성분 확인(칩·입력·✅/❌/확인 못 함 결과), 함량 목록(양 오른쪽, '제품 ○당' 아래 줄), 기능성·섭취·주의·원료, 가격 보기 줄(외부 링크 아이콘), 신고 정보 펼치기. legacy.css에서 모달·상세 구역 삭제. dev 412px: 비피움 비쓰리 B-3 ✅, 메타그린 슬림업 회수(다크), 어린이타이레놀 의약품 상세 확인.

### [x] 8. 확인 탭: 홈·검색·결과·성분 카드
- 목표: 시안의 홈(큰 질문 + 검색창 + 바코드·TV 성분 타일 + 내 약 요약)과 결과(상태 색 블록 + 내 약별 상태 묶음 목록 + 하단 고정 버튼)가 실제로 동작한다. 검색 결과 목록·성분 설명 카드·AI 해설·오류/빈 상태도 같은 문법. 결과 블록 등장 동작 1개.
- 변경할 파일: `web/src/components/SearchScreen.tsx`, `InteractionResultCard.tsx`, `IngredientCard.tsx`, `BarcodeScanner.tsx` 감싸는 부분, `web/src/App.css`.
- 검증: typecheck, build. dev에서 빨강·노랑·회색·초록 결과(등록약 유무 포함), 검색 결과 없음, 오류 배너를 라이트·다크 412px로 확인.
- 결과(2026-11-12): typecheck·build 통과. 확인 탭: 큰 질문+검색창(지우기 버튼, 브라우저 기본 X 숨김)+바코드·TV 성분 타일(성분 칩 누르면 바로 검색)+내 약 요약. 검색 결과는 묶음 목록 줄(의약품/영양제 꼬리표, 제조, 같은 이름 신고 수) + [내 약과 확인][내 약에 등록], 등록 성공은 토스트. 결과는 화면 전체를 덮는 ResultSheet(상단 바=제품명, 상태 색 블록+아이콘 그려지는 동작 1개, 내 약별 상태 목록, AI 해설, 하단 고정 버튼). InteractionResultCard.tsx 삭제. dur.ts 결과 문장을 해요체로(의미 같음)·InteractionResult에 checked 추가. 내 약별 상태는 충돌 없으면 초록이 아니라 회색 '확인된 충돌 없음'(앱이 초록을 내지 않음). '약사·의사'는 U+2060으로 묶어 끊김 방지. legacy.css에서 겹치던 ingr-card·chip·spinner·셸 스타일 삭제. dev 412px: 등록→확인→결과(회색 실제 데이터), 빨강·노랑(다크)은 렌더된 화면에서 상태만 바꿔 색 확인, 루테인 검색 성분 카드.

### [x] 7. 디자인 기반: 토큰·글꼴·아이콘·앱 셸
- 목표: 새 색·간격·모서리·그림자 토큰(`--pc-*` 이름 유지 또는 새 이름으로 일괄 교체)과 다크 모드 값이 있다. Pretendard가 앱 안에 들어 있어 오프라인에서도 보인다. 하단 탭이 "확인·내 약·설정" 3개, 선 아이콘(lucide). 상단 내비(뒤로·제목)와 아이폰 노치·하단 홈 막대 여백(safe-area)이 맞다. 이모지 아이콘이 화면에서 사라진다.
- 변경할 파일: `web/package.json`(`pretendard`, `lucide-react` 추가), `web/src/App.css`(토큰·기본 요소 재작성), `web/src/App.tsx`(셸·탭 구조), `web/src/components/BottomNav.tsx`, `web/index.html`(theme-color, viewport-fit=cover), `web/vite.config.ts`(manifest 색·글꼴 precache).
- 검증: typecheck, build. dev 412px 라이트·다크에서 셸·탭 확인. 번들 크기 변화 기록.
- 멈춤 조건: 글꼴 파일 때문에 PWA precache가 크게(1MB 이상) 늘면 서브셋 방식 묻기.
- 결과(2026-11-12): typecheck·build 통과. 새 App.css(토큰·기본·셸·공통 부품), 옛 스타일은 legacy.css로 분리(10번에서 삭제). Pretendard는 npm 패키지의 글자 묶음 분할판을 앱에 포함하고 외부 CDN 링크 제거, 글꼴은 미리 받지 않고 처음 쓴 묶음만 캐시(전체 3MB를 precache하지 않아 멈춤 조건 회피). 하단 탭 확인·내 약·설정(lucide). dev 412px 라이트·다크 확인, 글꼴 로드 확인. precache 710→770KB(legacy.css 공존 때문, 10번 후 줄어듦).

### [x] 5. 영양제 식별값을 품목보고번호로 (등록 막힘 버그)
- 목표:
  - 영양제 검색 결과 `id`가 `PRDLST_REPORT_NO`다. 허가일이 같은 서로 다른 영양제 2개를 차례로 등록할 수 있다.
  - 이미 등록된 영양제(옛 식별값 = 허가일자)와 **같은 제품명**을 다시 등록하면 "이미 등록된 약입니다"로 막힌다.
  - Dexie 스키마 버전은 그대로다.
- 맥락: 지금 `id`는 `PRMS_DT`(허가일자)부터 쓴다(`web/src/components/SearchScreen.tsx:47`). 로컬 I0030 46,295건에서 `PRMS_DT` 고유값은 4,353개(한 날짜에 최대 62건)이고, `PRDLST_REPORT_NO`는 빈 값 0건, 중복 0건이다. `addMedication`이 `itemSeq` 같으면 막으므로(`web/src/lib/db.ts:100-101`) 허가일 같은 다른 제품은 등록이 안 된다. 영양제 `itemSeq`는 중복 검사 말고는 쓰이지 않는다(`dur.ts:139`는 drug만, `SearchScreen.tsx` 등록 표시도 drug만).
- 변경할 파일:
  - `web/src/components/SearchScreen.tsx` — `adaptHealthFood`의 `id`를 `PRDLST_REPORT_NO`(없으면 제품명)로.
  - `web/src/lib/db.ts` — `addMedication`: 영양제는 `itemSeq`에 더해 **같은 kind + 띄어쓰기·"(주)"만 다른 같은 제품명**도 중복으로 본다(옛 데이터 대비, 같은 이름 묶기와도 맞음). 기존 `this.version(N)` 블록은 건드리지 않는다.
  - `web/src/lib/db.ts` 주석 — 식별자 설명 갱신.
- 참조: 이름 정규화는 `web/src/lib/healthfood-api.ts`의 `normName`(export 해서 같이 쓴다).
- 검증: typecheck, build. dev에서 허가일이 같은 서로 다른 영양제 2개(로컬 데이터에서 골라 이름 기록) 등록 → 둘 다 됨. 같은 이름 다시 등록 → 막힘. 브라우저 IndexedDB에 옛 형식(`itemSeq`=허가일자) 항목을 넣어 두고 같은 이름 등록 → 막힘.
- 안 하는 것: 이미 저장된 항목의 `itemSeq`를 바꾸는 마이그레이션(허가일자 → 보고번호 변환 정보가 기기에 없다).
- 멈춤 조건: 이름 기준 중복 검사 때문에 다른 제품이 막히는 사례가 나오면 멈추고 묻는다.
- 결과(2026-11-11): typecheck·build 통과. dev에서 허가일이 같은(2024-09-09) "비피움 비쓰리 다이어트 데일리"·"내몸안에 셀레늄 프리미엄" 둘 다 등록됨(`itemSeq`=보고번호), 데일리 재등록은 "이미 등록된 약입니다". IndexedDB에 옛 형식(`itemSeq`=20240717, "비피움 비쓰리 다이어트")을 넣고 같은 이름 등록 → 막힘, 다른 이름 "비피움 카테킨 다이어트" → 등록됨. 시험 데이터는 시험 브라우저에서 지움.

### [x] 6. 작은 화면 마감 3건
- 목표:
  - 어두운 모드 검색 입력칸 글자가 밝은 글자색(`--pc-text`)이다.
  - 충돌 결과 카드의 회색(데이터 부족) 제목이 본문 색이라 AA 대비를 넘는다.
  - 영양제 검색 결과에서 이름이 "(구)"로 시작하는 제품은 목록 뒤로 간다(빼지는 않는다).
- 맥락: 1~4번 구현 중 발견. 입력칸은 `rgb(0,0,0)` on `rgb(33,29,26)`, 회색 제목은 `#9A9388` on `#ECE7DB` 약 2.4:1. "루테인" 검색 첫 결과가 "(구) 눈에좋은 루테인+오메가3"였다.
- 변경할 파일:
  - `web/src/App.css` — `.input`에 `color: var(--pc-text)`, `.result-card__title--unknown` 색을 본문 색으로. 1~4번에서 넣은 같은 목적의 덮어쓰기(`.ingr-check__input` color, `.ingr-check__result .result-card__title--unknown`)는 지운다.
  - `web/src/components/SearchScreen.tsx` — 영양제 결과를 "(구)" 여부로 안정 정렬.
- 참조: 제외 규칙 `scripts/gate-search/gate.mjs:38` (`/^\s*\(구\)/`).
- 검증: typecheck, build. dev에서 어두운 모드 입력칸, 회색 결과 카드(등록약 없이 충돌 검사), "루테인" 검색 순서 확인.
- 안 하는 것: 다른 색 토큰 전반 점검.
- 멈춤 조건: 회색 제목 색 변경이 다른 화면 의미(회색 = 데이터 부족)를 흐리게 보이면 화면을 보여 주고 묻는다.
- 결과(2026-11-11): typecheck·build 통과. dev 어두운 모드에서 입력칸 글자 `rgb(239,231,219)`, "등록된 약이 없습니다" 회색 카드 제목도 본문 색. "루테인" 검색에서 "(구) 눈에좋은 루테인+오메가3"가 10개 중 맨 뒤로. 1~4번에서 넣은 같은 목적의 덮어쓰기 CSS 2개는 지웠다.
- 남은 것: 검색 결과에 "(전량수출용)" 제품도 섞여 나온다(이번 범위 밖).

### [x] 4. 회수 이력 표시
- 목표: 영양제 상세 창을 열면 식약처 회수 목록(`I0490`)과 대조해서, 일치하면 위쪽에 빨간 "회수 이력 있음: (회수 사유)"가 뜬다. 일치가 없으면 아무것도 표시하지 않는다("회수 없음, 안전" 같은 문구를 쓰지 않는다). 회수 목록을 못 받으면 상세는 그대로 보이고 "회수 이력을 확인하지 못했어요" 한 줄만 뜬다.
- 맥락: 설계 1절 표의 회수 이력. 시험에서 밀크씨슬 2건 일치.
- 변경할 파일:
  - `web/src/lib/healthfood-api.ts` — `fetchRecalls()`(`I0490` 1~1000건, 세션 메모리 캐시)와 `findRecall(item, recalls)`.
  - `web/src/lib/errors.ts` — 필요하면 회수 조회 실패 문구.
  - `web/src/components/DetailModal.tsx` — `HealthFoodDetail`에서 조회·표시.
  - `web/src/App.css` — 기존 `.modal-warn`(`App.css:878`) 재사용, 부족하면 보강.
- 참조: 대조 규칙은 `scripts/gate-search/gate.mjs:23-32`(품목보고번호 일치, 없으면 제품명+업체 일치). 호출 구조는 `searchHealthFood`. 시판 중단 경고는 `DetailModal.tsx:93-98`.
- 검증: typecheck, build. dev에서 시험 때 회수 일치가 나온 밀크씨슬 제품 상세 → 빨간 표시. 이름은 구현 때 `gate.mjs` 결과로 확인한다.
- 안 하는 것: Dexie 캐시(스키마 변경이 필요하므로 하지 않는다), 검색 카드에 회수 배지.
- 멈춤 조건: `I0490`이 1000건을 넘거나 브라우저에서 CORS로 막히면 멈추고 묻는다. 지금 391건이고, 운영 브라우저에서 호출되는지는 확인 안 함.
- 결과(2026-11-11): typecheck·build 통과. dev에서 `I0490` 호출 성공(건강기능식품 31건). "메타그린 슬림업" 상세 → 빨간 "식약처 회수 이력이 있는 제품이에요 / 회수 사유: 초산에틸 검출", 같은 이름의 "(일본 FFC)" 신고는 표시 없음. 회수 요청을 일부러 실패시키면 상세는 그대로, "회수 이력을 확인하지 못했어요" 한 줄. 다크 모드 확인. 운영(Vercel) 브라우저에서 CORS로 막히는지는 확인 안 함(기존 영양제 검색과 같은 주소·방식).
- 계획과 달라진 점: `searchHealthFood`의 요청 처리를 `fetchService`로 빼서 회수 조회와 같이 쓴다(동작 같음). 빨간 글씨는 대비(약 3.3:1) 때문에 본문 색, 빨강은 바탕·테두리로.

### [x] 3. 성분 요약 JSON 생성 + 성분 설명 카드
- 목표:
  - `node scripts/gate-search/ingredient-summary.mjs`가 `web/src/data/ingredient-summary.json`을 만든다. 성분별로 이 성분이 원료인 소비자용 신고 제품 수, 대표 기능성 문구, 대표 주의사항, 생성일이 들어간다. 10KB 이하.
  - 검색어가 별칭표 성분이면(예: "루테인", "밀크씨슬") 검색 결과 맨 위에 카드가 뜬다: 성분 이름, 기능성 문구, 주의사항, "이 성분이 원료인 신고 제품 ○개 (○○○○-○○-○○ 기준)".
- 맥락: 설계 3절. 원료 필터가 API에서 안 먹으므로 실시간으로 셀 수 없다.
- 변경할 파일:
  - `scripts/gate-search/ingredient-summary.mjs` (새 파일) — `ingredient-alias.ts` 표를 import, 제외 규칙은 `gate.mjs:35-40` `excludeReason`과 같게.
  - `web/src/data/ingredient-summary.json` (새 파일, 생성물이지만 커밋한다).
  - `web/src/components/IngredientCard.tsx` (새 파일).
  - `web/src/components/SearchScreen.tsx` — 결과 목록 위에 카드.
  - `web/src/App.css` — 카드 스타일.
- 참조: 데이터 읽기는 `scripts/gate-search/gate.mjs:19-21`. 카드 모양은 기존 `.card`.
- 검증: 스크립트 실행 후 JSON 크기·내용 확인, typecheck, build. dev에서 "루테인" 검색 → 맨 위 카드.
- 안 하는 것: 제품 목록·순위, 자동 갱신(월 1회 수동).
- 멈춤 조건: 대표 기능성 문구를 데이터에서 뽑았는데 여러 성분 문구가 섞여 나오면(복합 제품 영향) 사례를 보여 주고 묻는다.
- 결과(2026-11-11): `ingredient-summary.mjs` → `web/src/data/ingredient-summary.json` 2,953 bytes. typecheck·build 통과. dev 412px "루테인" 검색 → 맨 위 카드(기능성 1줄, 주의사항 접힘, 제품 이름 1,582개), 다크 모드 확인, "타이레놀"은 카드 없음.
- 계획과 달라진 점: 문구는 기능성 원료가 그 성분 하나뿐인 제품만 세어 복합 제품 문구가 섞이지 않게 했다(B-3는 이런 제품이 10건뿐이라 표본이 작다). 주의사항은 화면이 길어져 "섭취 시 주의사항 보기"로 접었다.

### [x] 2. 성분 별칭표 + "TV에서 들은 성분 확인"
- 목표:
  - 영양제 상세 창에 성분 칩(비피더스 B-3, 루테인, 비타민 D, 밀크씨슬, 오메가3)과 직접 입력 칸이 있다.
  - 누르면 ✅ 들어 있어요(일치한 원료 원문 표시) / ❌ 이 제품 원료에는 없어요(대신 들어 있는 주요 원료 표시) / 확인 못 했어요(별칭표에 없는 성분이거나 원료 칸이 빔, 약사 확인 안내) 중 하나가 크게 뜬다.
  - 결과 아래에 "식약처 신고 원료 기준이에요. 효과를 보장하지 않아요."가 있다.
  - 대조 스크립트가 통과한다: 비피움 비쓰리 다이어트·쓰리핏 유산균 다이어트 = B-3 ✅, 다이어트 유산균 비에날씬 = B-3 ❌. (쓰리핏은 구현 중 데이터 재확인으로 정정)
- 맥락: 설계 2절. 판정은 LLM이 아니라 원료명 글자 대조로 한다(전제 4).
- 변경할 파일:
  - `web/src/lib/ingredient-alias.ts` (새 파일) — 성분별 `{ key, label, aliases: RegExp }` 표와 `matchIngredient(item, query)` → `{ result: 'yes' | 'no' | 'unknown', matched?: string, mainRaw?: string[] }`. import 없는 순수 TS로 둬서 Node가 바로 읽게 한다.
  - `web/src/components/IngredientCheck.tsx` (새 파일) — 칩·입력·결과 표시.
  - `web/src/components/DetailModal.tsx` — `HealthFoodDetail`에 `IngredientCheck` 넣기.
  - `web/src/App.css` — 칩·결과(✅ 초록 / ❌ 회색 / 확인 못 함 회색) 스타일.
  - `scripts/gate-search/check-ingredients.mjs` (새 파일) — `web/src/lib/ingredient-alias.ts`를 import(Node 24 타입 제거)해 로컬 `I0030` 데이터에서 위 3개 제품 결과와 성분별 일치 건수를 출력하고, 기대와 다르면 exit 1.
- 참조: 정규식 출발점은 `scripts/gate-search/gate.mjs:11-17` `INGREDIENTS`. 결과 카드 모양은 `web/src/components/InteractionResultCard.tsx`.
- 검증: `node scripts/gate-search/check-ingredients.mjs`(로컬 `data/` 필요), typecheck, build. dev에서 비피움 비쓰리 상세 → B-3 칩 → ✅.
- 안 하는 것: 함량이 충분한지 판단, 효과 설명, 1단계 5개 외 성분(아래 "결정 필요" 참고).
- 멈춤 조건: 별칭 정규식이 시험 5성분 상위 제품 원문과 어긋나는 경우가 나오면(예: 비타민 D가 "비타민 D 결핍" 문구에 걸림) 고치기 전에 사례를 보여 주고 묻는다.
- 결과(2026-11-11): `check-ingredients.mjs` 모두 통과, typecheck·build 통과. dev 412px에서 비에날씬 × B-3 = ❌(대신 BNR17), 쓰리핏 × "비쓰리" 입력 = ✅(다크 모드), "홍삼" = 확인 못 했어요, 루테인 마리골드 × 루테인 = ✅ "마리골드꽃추출물 (루테인이 든 원료)" 확인.
- 계획과 달라진 점: ① 쓰리핏은 데이터상 B-3가 들어 있어 기대값을 ✅로 정정(SALES-CHECK.md·설계 문서도 정정). ② 데이터 대조로 별칭 추가: 루테인에 마리골드꽃추출물(1,528건 중 1,524건이 기준규격에 루테인 표시량), 오메가3에 "오메가-3지방산함유유지", 밀크씨슬에 "밀크시슬"·실리마린. ③ 기능성 원료에 없고 기타 원료(`ETC_RAWMTRL_NM`)에만 있으면 ✅ + "기능성 원료가 아닌 기타 원료로 신고됐어요". ④ 새 결과 카드의 ❌ 제목은 대비 때문에 본문 색.

### [x] 1. 영양제 상세 보강: 함량·제조·가격 버튼·같은 이름 묶기
- 목표:
  - 영양제 상세 창 위쪽에 "제조: ○○"(지금은 "업체")와 함량 표시량 줄이 보인다. 표시량 줄이 없으면 그 칸을 숨긴다.
  - [네이버에서 가격 보기] [쿠팡에서 가격 보기] 버튼이 제품명 검색 페이지를 새 탭으로 연다.
  - 검색 결과에서 띄어쓰기·"(주)"만 다른 같은 제품명은 카드 1개로 묶이고, 카드에 "같은 이름 신고 N건(제조 공장 다름)"이 표시된다.
- 맥락: 설계 1절. 주된 기능성·섭취 방법·주의사항·원료는 `HealthFoodDetail`(`web/src/components/DetailModal.tsx:132-201`)이 이미 보여 준다. 빠진 것은 함량, 제조 표기, 가격 버튼, 묶기다.
- 변경할 파일:
  - `web/src/lib/healthfood-api.ts` — `HealthFoodItem`에 `LAST_UPDT_DTM` 추가. 순수 함수 `doseLines(item)`(`STDR_STND`에서 "표시량" 줄 추출)와 `groupSameName(items)`(정규화 이름으로 묶고 최근 수정일 것을 대표로) 추가.
  - `web/src/components/DetailModal.tsx` — `HealthFoodDetail`에 함량 줄, "제조" 표기, 가격 버튼 2개.
  - `web/src/components/SearchScreen.tsx` — 영양제 결과에 `groupSameName` 적용, 묶인 건수 표시. 영양제 카드의 "업체" 표기를 "제조"로.
  - `web/src/App.css` — 가격 버튼·함량 줄 스타일(`--pc-*` 토큰, 다크 모드 포함).
- 참조: 표시량 추출은 `scripts/gate-search/gate.mjs:42-47` `doseLine`, 이름 정규화는 `gate.mjs:25` `norm`. 버튼은 `.btn-small`(`App.css:1267`).
- 검증: `npm --prefix web run typecheck`, `npm --prefix web run build`. dev 서버에서 "비피움", "루테인" 검색 → 묶음 표시·함량 줄·버튼이 새 탭으로 열리는지 확인.
- 안 하는 것: 하루 섭취량 환산, 가격 숫자 표시, 쇼핑몰 페이지 읽기, 제휴 링크. 버튼 문구에 "사세요/추천" 금지.
- 멈춤 조건: 묶기 때문에 영양제 결과 `id`(지금 `PRMS_DT`)를 바꿔야 하면 멈추고 묻는다. 이미 등록된 영양제의 `itemSeq`와 어긋날 수 있다.
- 결과(2026-11-11): typecheck·build 통과, dev 412px에서 "비피움" 검색 → 6건이 5개로 묶임(비피움 비쓰리 다이어트 "같은 이름 신고 2건"), 상세에 함량 4줄·가격 버튼(새 탭) 확인, 다크 모드 확인. 함량 추출은 로컬 I0030에서 "표시량"이 있는 43,220건 중 37,564건(87%). 나머지는 괄호 없는 형식이라 칸을 숨긴다. `id`(PRMS_DT)는 바꾸지 않았다.


