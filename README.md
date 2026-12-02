# 카페인 타이머

지금 마신 커피가 취침 때까지 어떻게 남는지를 교육용 추정치로 보여주는 정적 웹 앱입니다. 계정 없이 브라우저에서 바로 씁니다.

**앱 바로 가기:** [https://han-ent.github.io/coffee/](https://han-ent.github.io/coffee/)

> 본 앱은 교육·참고용이며 의학적 진단이나 처방을 대체하지 않습니다.

## 주요 기능

- 한 번에 기록합니다. 아메리카노, 에스프레소, 콜드브루, 카페라테, 에너지드링크, 녹차, 그리고 이름과 mg를 적는 직접 입력이 있습니다.
- 마신 시각을 고친 뒤 기록할 수 있고, 15분·30분 단위로 시각을 옮길 수 있습니다.
- 현재 체내 농도, 참고선 아래로 내려가는 시점, 설정한 취침 시각의 판정을 보여 줍니다.
- 체중, 민감도, 흡연, 임신·산후, 경구피임약, 취침 시각, 참고선을 설정할 수 있습니다. 값은 이 기기의 브라우저에만 저장됩니다.
- Nespresso, Starbucks, Keurig, NESCAFÉ Dolce Gusto 캡슐을 골라 더할 수 있습니다. 용량은 계획용 기본값입니다.
- 시간에 따른 농도 곡선을 그래프로 봅니다.

## 빠르게 쓰기

1. [라이브 앱](https://han-ent.github.io/coffee/)을 엽니다.
2. 마신 음료 버튼을 누릅니다. 시각이 다르면 먼저 시각을 맞춥니다.
3. 현재 농도와 취침 판정을 확인합니다.
4. 체중이나 취침 시각은 **설정**에서 한 번만 맞춥니다. 민감도는 반감기가 아니라 참고선을 바꿉니다.
5. 캡슐 제품은 **캡슐 더보기**에서 고릅니다. 포장이나 제품 페이지의 mg가 더 정확하면 직접 입력으로 덮어씁니다.

기록은 서버로 보내지 않습니다. 이 브라우저의 `localStorage`에만 남습니다.

## 면책

본 앱은 교육·참고용이며 의학적 진단이나 처방을 대체하지 않습니다.

카페인 함량은 제품, 시장, 배치, 추출 방법에 따라 달라집니다. 그래프의 참고선은 계획을 세울 때 쓰는 표시이며, 수면이나 건강의 기준점이 아닙니다. 사람마다 대사가 크게 다를 수 있습니다. 건강에 관한 판단은 전문가와 상의하세요.

## 피드백과 기여

버그, 잘못된 용량, 기능 제안은 [GitHub Issues](https://github.com/han-ent/coffee/issues)에 남겨 주세요. 수정과 개선을 담은 Pull Request도 환영합니다.

- 버그 제보와 기능 제안에는 저장소의 이슈 템플릿을 사용해 주세요.
- Pull Request에는 무엇을 왜 바꿨는지, 어떻게 확인했는지를 적어 주세요. 화면이 바뀌면 확인한 흐름을 함께 적으면 리뷰가 쉽습니다.
- 용량이나 계산 기본값을 바꾸는 기여에는 공개된 출처를 함께 적어 주세요.
- 이슈와 PR에는 체중, 임신 여부처럼 민감한 개인 정보를 넣지 마세요.

## 원작

- 원작자: han-ent
- 소스 코드: [https://github.com/han-ent/coffee](https://github.com/han-ent/coffee)

### 공식 블로그

공식 네이버 블로그 주소는 아직 이 문서에 넣지 않았습니다. 주소가 정해지면 저장소 주인이 아래 주석의 예시 줄을 실제 URL로 고친 다음, 이 절의 보이는 문장으로 옮기면 됩니다. 빈 주소나 임시 주소는 링크로 만들지 않습니다.

<!--
BLOG_URL 붙여 넣기. 앱 하단과 같은 주소를 사용합니다.
공식 블로그: https://blog.naver.com/여기에-아이디

화면 하단 링크는 src/site.ts 의 blogUrl 에도 같은 주소를 넣습니다.
blogUrl 이 빈 문자열이면 앱은 블로그 링크를 그리지 않습니다.
-->

## 로컬에서 실행

Node.js 20이 필요합니다.

```bash
npm install
npm run dev
```

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | Vite 개발 서버 |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run typecheck` | 파일을 만들지 않는 TypeScript 검사 |
| `npm run build` | 타입 검사 후 정적 파일 빌드 (`dist`) |
| `npm run preview` | 빌드 결과 미리보기 |

GitHub Actions는 `main`에 푸시되면 `npm ci`로 설치한 뒤 lint, test, build를 실행하고 GitHub Pages에 올립니다. Vite `base`는 Actions가 넣는 `GITHUB_REPOSITORY`에서 저장소 이름을 읽습니다. 다른 경로가 필요하면 `BASE_PATH`로 덮어씁니다.

## 기술 구성

- Vite, React, TypeScript
- Vitest, Testing Library
- ESLint
- GitHub Pages (정적 `dist` 업로드)

농도 곡선은 1차 흡수와 1차 소실을 가정한 교육용 추정입니다. 프로필 값에 따라 곡선이 달라지고, 결과에는 불확실성 구간이 포함됩니다. 캡슐 목록과 출처 메모는 `src/catalog/vertuo.ts`에 있습니다. 목록은 시장 전체를 담지 않으며, 의학적 기준값이 아닙니다.

## 참고한 공개 자료

계획용 기본값을 고를 때 아래 공개 자료를 참고했습니다.

- FDA 카페인 안내: https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much
- NCBI Bookshelf 카페인 개요: https://www.ncbi.nlm.nih.gov/books/NBK519490/
- Nestlé Nespresso coffee and health: https://nestle-nespresso.com/views/coffee_and_health
- Nespresso FAQ (Vertuo 범위 예시): https://www.contact.nespresso.com/faq/mo
- Nespresso Canada FAQ: https://www.contact.nespresso.com/faq/ca/en/detail/5239
- Nespresso USA Vertuo: https://www.nespresso.com/us/en/vertuo-coffee-pods
- Nespresso USA Original: https://www.nespresso.com/us/en/original-coffee-pods
- Nespresso USA Melozio Boost: https://www.nespresso.com/us/en/order/capsules/vertuo/melozio-boost-vertuo-coffee-pods
- Keurig 카페인 함량 안내: https://support.keurig.com/?kmContentId=1014715&page=shell&shell=knowledge-article
- Starbucks at Home K-Cup: https://athome.starbucks.com/product-category/k-cup-pods
- NESCAFÉ Dolce Gusto: https://www.dolcegusto-me.com/ndg_mena_en/coffee-drinks

## 라이선스

이 프로젝트는 [MIT License](LICENSE)로 배포합니다. Copyright (c) 2026 han-ent.

화면 글꼴 Noto Serif KR의 라이선스는 `src/fonts/OFL.txt`를 보세요. 글꼴 라이선스는 앱 코드의 MIT와 별개입니다.
