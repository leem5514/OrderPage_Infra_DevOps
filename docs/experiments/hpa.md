# HPA 확장·축소 실험 — 2026-12-03 KST

- 실험 설정: 백엔드 CPU requests 250m, HPA CPU 목표 10%, min 2/max 4. 운영 예시 70%와 구별되는 **일시적 교정 목표**다.
- 부하: k6 상품 목록 조회, 100 VU까지 증가 후 유지·감소, 4분.
- 결과: 34,989 요청, 실패 0, p95 23.55ms, 평균 145.72 req/s.
- HPA 생성/부하 시작 20:47:43, 4개 요청 20:48:31, 추가 Pod Ready 20:49:17, 2개로 축소 완료 20:53:12.
- 확장 요청부터 Ready까지 46.1초. 시작부터 추가 Pod Ready까지 93.3초.
- 최종 원복: HPA 삭제, Deployment 고정 replicas=2, Ready 2/2 확인.
- 원본: `timeline.json`, `summary.json`, `k6.log`. 첫 두 시도는 k6 예약 환경변수 이름 충돌로 무효이며 이 파일은 세 번째 유효 실행만 나타낸다.
- 한계: HTTP GET 부하와 임시 10% 목표의 실습 결과다. 실제 운영의 70% 목표나 쓰기 요청에서 같은 확장 시간·오류율을 보장하지 않는다.

캡처: Grafana `OrderPage | API and Kubernetes`에서 **2026-12-03 20:47:30~20:54:00 KST**로 설정하고 `Available backend replicas`, `API requests / second`, `API p95 latency`, `API 5xx / second`를 포함한다. HPA는 삭제했으므로 실시간 HPA 화면은 남지 않고 `timeline.json`이 확장·축소 시각의 근거다.


## 증거 보관 범위

이 문서는 당시 실험 기록에서 옮긴 결과 보고서다. 본문에 언급한 JSON·로그·상대 경로는 로컬 원본의 식별 정보이며 저장소에서 내려받을 수 있는 첨부 파일이 아니다. 스크린샷은 아직 공개 보고서에 첨부하지 않았다. 단일 실험의 관측값이며 운영 SLO 보장으로 해석하지 않는다.
