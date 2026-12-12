# 가격 근거 JSON — 비용 계산에 사용한 단가

[구축 당시 기록](../../history.md)

| 파일 | 용도 | 현재 사용 여부 |
|---|---|---|
| [seoul-2026-11-27.json](seoul-2026-11-27.json) | 최근 서울 리전 단가 17개와 출처. 시간/GB/월 등 단위를 포함 | **현재 계산기와 lab-costs 테스트가 읽는 입력** |
| [seoul-2026-11-06.json](seoul-2026-11-06.json) | 초기 아키텍처 검토 당시 AWS 서울 단가와 출처 | 과거 예측을 설명하는 증거만 보존. 현재 계산에는 사용하지 않음 |
| [jenkins-seoul-2026-11-08.json](jenkins-seoul-2026-11-08.json) | Jenkins EC2 선택 당시 m6i.large·gp3 단가 | 과거 Jenkins 선택 근거. 현재 계산에는 사용하지 않음 |

예를 들어 seoul-2026-11-06.json의 `catalogs[].rows`는 당시 조회한 상품 가격 행입니다. `sku`는 상품 식별자, `pricePerUnit.USD`는 단위당 달러 가격, `retrievedAt`은 조회 시각입니다. 필드 구조는 파일마다 다르며 파일명 날짜가 가동 날짜는 아닙니다.

저장소 루트에서 `node scripts/estimate-lab-costs.mjs`를 실행하면 11월 27일 단가로 예상 비용을 계산할 수 있다.
