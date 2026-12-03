# DB 의존성 실패 격리 실험 — 2026-12-03 KST

- 운영 Deployment 템플릿을 복제하되 `app.kubernetes.io/name`과 component 레이블을 바꾸어 운영 Service selector와 겹치지 않는 임시 canary Deployment 1개를 만들었다.
- canary의 `DB_URL`만 `127.0.0.1:3306`으로 덮어써서 연결 실패를 유도했다. 실제 RDS, 운영 설정, 운영 Pod는 변경하지 않았다.
- 20:57:29~21:00:54 KST, 12회 관측 모두 canary Ready=false, 최대 4회 재시작, `CrashLoopBackOff` 관측. 이전 컨테이너 로그에 `java.net.ConnectException: Connection refused`가 남았다.
- 같은 12회 동안 운영 백엔드는 Ready 2/2. 임시 Deployment 삭제 확인.
- 원본: `timeline.json`. 앱 단위 테스트 `SecurityConfigsTest.databaseOutageAffectsReadinessButNotLiveness`는 실행 중 DB health DOWN을 모의해 readiness 503 / liveness 200을 확인한다.
- 한계: 이 canary는 **기동 시** DB 연결 실패를 검증했다. 운영 중 RDS 중단, 실제 ALB 트래픽의 실패율 및 자동 복구 시간은 이 실험으로 측정하지 않았다.
- 2026-12-03 21:21 KST에 `SecurityConfigsTest.databaseOutageAffectsReadinessButNotLiveness`를 Java 21/Gradle로 재실행해 `BUILD SUCCESSFUL`을 확인했다. 이 테스트는 실행 중 DB health를 DOWN으로 모의하고 readiness 503, liveness 200, DB health 복구 후 readiness 200을 검증한다. 실제 RDS 장애나 네트워크 단절의 완전한 대체는 아니다.

캡처: Kubernetes `Pods` 화면은 임시 canary를 이미 삭제했으므로 재현용 화면이 없다. `timeline.json`의 Ready/재시작 시계열과 기존 앱 테스트 결과를 포트폴리오 근거로 사용한다.


## 증거 보관 범위

이 문서는 당시 실험 기록에서 옮긴 결과 보고서다. 본문에 언급한 JSON·로그·상대 경로는 로컬 원본의 식별 정보이며 저장소에서 내려받을 수 있는 첨부 파일이 아니다. 스크린샷은 아직 공개 보고서에 첨부하지 않았다. 단일 실험의 관측값이며 운영 SLO 보장으로 해석하지 않는다.
