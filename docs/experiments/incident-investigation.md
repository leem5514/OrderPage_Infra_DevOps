# 미분류 API 500 원인 역추적 — 2026-12-03

이 문서는 실제 운영 중 관측된 간헐적 500 한 종류를 조사한 로컬 실험 기록이다. 이 보고서는 공개용으로 정리했으며 원시 로그는 로컬에 보관한다. 시각은 별도 표기가 없으면 KST(UTC+9)다.

## 관측과 영향 범위

- Grafana의 API 5xx 패널에서 간헐적인 오류가 보였다. Prometheus의 `sum by (uri,status,method) (increase(http_server_requests_seconds_count{application="ordersystem",status=~"5..",uri!~"/actuator.*"}[2h]))` 조회 결과는 `GET /**` / `500` 약 5건이었다. `increase`의 소수점은 표본 간 보간 결과이므로 정확한 요청 건수로 해석하지 않는다.
- 백엔드 두 Pod의 로그에서 `Unhandled request failure: NoResourceFoundException`이 반복됐다. 확인한 시각은 17:43:37, 17:53:46, 18:00:21, 18:10:31, 18:14:55, 19:07:05, 19:08:13이다.
- 당시 상품 목록 등 정상 경로의 장애나 전체 사용자 영향은 이 증거만으로 확인되지 않았다. 이 사건은 HTTP 오류 응답 분류 문제이며, Pod 중단으로 판정하지 않는다.

## 진단 순서와 근거

1. **지표로 범위 축소:** Prometheus에서 5xx를 `uri`, `status`, `method`별로 분리했다. `GET /**` / `500`에 집중됐다. Grafana 집계 화면만으로 실제 요청 URL은 확인할 수 없었다.
2. **Pod 로그 확인:** `kubectl -n orderpage logs deployment/orderpage-backend --all-pods=true --since=3h --timestamps=true --prefix=true`에서 두 Pod 모두 `NoResourceFoundException`을 기록했다. 로그에는 요청 경로가 없어 이것만으로 특정 URL을 단정할 수 없었다.
3. **Kubernetes 상태·이벤트 확인:** 두 Pod는 각각 17:37:02, 17:37:45에 생성됐고 모두 Ready, 재시작 0회였다. `kubectl -n orderpage get events --sort-by=.lastTimestamp`의 최신 이벤트는 Ingress `SuccessfullyReconciled`였으며 백엔드 Pod 실패 이벤트는 없었다. Deployment는 Ready 2/2, revision 15였다.
4. **배포 이력 대조:** Argo CD 앱은 `Synced` / `Healthy`, 자동 동기화 OFF였다. 최근 배포 시각은 17:34:26, 17:37:02, 17:45:41, 17:48:32였다. 같은 예외가 마지막 배포 전인 17:43:37에도, 마지막 배포 후인 17:53:46 이후에도 나타났다. 단일 배포 전환이나 Pod 재시작과 직접 연결할 근거는 없다.
5. **코드 추적:** 백엔드 `SecurityConfigs.java`는 `/`를 `permitAll()`로 열어두지만 루트 `@GetMapping("/")`은 없다. `CommonExceptionHandler.java`에는 `NoResourceFoundException` 전용 처리가 없고 `Exception.class` 처리기가 이를 받아 500을 반환한다.
6. **최소 재현:** 19:07:04.998에 `GET https://<api-domain>/`을 한 번 요청하자 HTTP 500이 반환됐다. 19:07:05.578에 해당 Pod 로그에 같은 `NoResourceFoundException`이 남았다. 재현 후에도 두 Pod는 Ready였다. 이 재현은 누락된 루트 경로가 원인인 사례를 확인하지만, 이전 모든 자연 발생 요청의 URL까지 증명하지는 않는다.

## 결론과 후속 조치

확인된 결함은 **존재하지 않는 공개 URL의 `NoResourceFoundException`을 공통 예외 처리기가 내부 오류(500)로 변환하는 것**이다. 현재 로그에는 원본 URL이나 요청 ID가 없어 과거 요청별 정확한 경로를 복원할 수 없다. 실제 서비스 중단, 배포 실패, Kubernetes 노드 장애로 볼 증거는 없다.

후속 수정은 `NoResourceFoundException`을 일반적인 404 응답으로 처리하고, 존재하지 않는 공개 URL을 호출하는 회귀 테스트를 추가하는 것이다. 응답·로그에는 원본 URL이나 입력값을 그대로 남기지 않아야 한다. 배포 뒤 같은 경로가 404가 되고 `GET /**` 500이 더는 증가하지 않는지 확인한다. 이 조사는 진단 실험이며 수정 배포는 수행하지 않았다.

## 포트폴리오 캡처

- Grafana: API 5xx 패널의 해당 시각 범위와 백엔드 replicas 2/2 패널.
- Prometheus: 위 `sum by` 질의의 `GET /**` / `500` 결과.
- Kubernetes: Pod Ready/재시작 수, 이벤트, rollout history. Pod 이름·내부 IP는 공개용 캡처에서 가린다.
- Argo CD: 앱 `Synced` / `Healthy`와 배포 이력. Git commit ID는 필요할 때만 포함한다.
- 코드: `SecurityConfigs.java`의 루트 허용과 `CommonExceptionHandler.java`의 catch-all 500 처리.


## 증거 보관 범위

이 문서는 당시 실험 기록에서 옮긴 결과 보고서다. 본문에 언급한 JSON·로그·상대 경로는 로컬 원본의 식별 정보이며 저장소에서 내려받을 수 있는 첨부 파일이 아니다. 스크린샷은 아직 공개 보고서에 첨부하지 않았다. 단일 실험의 관측값이며 운영 SLO 보장으로 해석하지 않는다.

후속 상태: 조사 이후 사용자가 제공한 브라우저 캡처에서 동일 루트 요청의 HTTP 404 응답과 Argo CD Synced/Healthy가 확인됐다. 이 공개 보고서 작성 시 전체 5xx 시계열을 재검증하지 않았으므로 모든 오류가 해소됐다고 주장하지 않는다.
