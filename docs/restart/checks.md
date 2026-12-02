# 통합 점검표 — 완료 근거와 남은 확인

> **문서 용도:** 앱·비밀정보·IAM·Terraform 점검을 한곳에서 읽습니다. 기준일: 2026-12-03, 11월 27일 준비 검사와 12월 2~3일 실제 적용 결과를 구분합니다. 아래 숫자는 기록 당시 검사 결과이며 이번 문서 정리에서 앱 전체를 다시 검사했다는 뜻이 아닙니다. [문서 지도](README.md)

## 최신 확인 — E02 이미지 A→B 전환 중 조회·주문 (2026-12-03 KST)

Jenkins 백엔드 #6이 성공하고 비공개 환경 저장소 배포 PR #2를 검토·병합했다. Git에는 이미지 digest와 빌드 메타데이터만 바뀌었고, Argo CD 수동 동기화 후 `Synced/Healthy`, 백엔드 `Ready/Available 2/2`, 공개 상품 API 200을 확인했다. 자동 동기화는 OFF다. 실제 두 이미지 A(`sha256:275b6d…`)와 B(`sha256:38e744…`) 사이를 수동 롤링 전환했다. B는 BE README 변경으로 생성된 새 이미지이므로 앱 실행 코드의 기능 차이를 검증한 실험은 아니다.

| 측정 | 배포 중 공개 HTTPS 상품 조회 | 쓰기 확인 |
| --- | --- | --- |
| A→B 첫 전환, 4분·2 RPS | 481/481 HTTP 200, 5xx·연결 실패·누락 0, p95 28.22ms | 없음 |
| A→B 두 번째 전환, 3분·2 RPS | 361/361 HTTP 200, 5xx·연결 실패·누락 0, p95 31.27ms | 테스트 상품 2번의 주문 8/8 HTTP 201, 서로 다른 주문 ID 8개가 `myorders`에 표시됨 |

두 번째 전환 전 전용 테스트 회원의 가입·로그인과 사전 주문 1건도 성공했다. 테스트 상품 재고는 50→41로 변경됐다. 주문 API는 DB 저장·재고 차감·MQ/SSE 알림까지 수행하지만 결제 API 호출은 없다. 주문 8건은 12초 간격의 별도 요청이므로 **이미 처리 중인 단일 주문의 Pod 종료·재시도·중복 결제 안전성**까지 입증하지 않는다. 전체 서비스 무중단 보증도 아니다. 상품 2번과 주문 9건, 테스트 회원은 실습 종료 시 데이터 정리 대상이다.

원본 k6 요약·샘플·메타데이터는 Git 제외 `.local/experiments/ci-cd/after/run-1-20261202T145836Z`와 `run-2-20261202T150706Z`, 쓰기 결과와 인증 자료는 `.local/experiments/ci-cd/write-e02-*.json`에 보관한다. 비밀번호·토큰·회원 이메일·원본 측정값은 공개 Git에 올리지 않는다.

## 최신 확인 — E01 Recreate와 RollingUpdate 1회 비교 (2026-12-02)

동일 백엔드 이미지, 2 Pod, 2 RPS의 공개 HTTPS 상품 조회로 각 전략의 재시작을 한 번씩 측정했다. Recreate는 총 361회 중 293회 200·68회 503(18.84%)이며 실패 응답은 23:21:03~23:21:37 KST 약 34초에 집중됐다. dropped iterations·연결 오류는 0이었다. Recreate 전환과 롤아웃은 약 54초에 끝났고, 종료 직후 원래 RollingUpdate 전략을 복구했다. RollingUpdate 1회는 360회 모두 200, 실패 0, 롤아웃 약 87초였다. 둘 다 기존 이미지의 재시작이므로 이미지 A→B 릴리스 실험은 아니다. 한 번씩만 측정했으므로 성능 개선율이나 일반적인 무중단 보증을 주장하지 않는다. k6 원본은 Git 제외 `.local/experiments/deployment/baseline/run-3-20261202T142025Z`와 `after/run-1-20261202T141142Z`에 보관한다. 종료 후 RollingUpdate, Ready/Available 2/2, 상품 API 200과 ALB 알람 3개 OK를 확인했다. 약 34초 장애는 60초 주기·2/3 평가의 ALB 경보가 탐지한다고 보장할 수 없다.

## RollingUpdate 중 API 가용성 (2026-12-02)

실제 상품 1건이 조회되는 상태에서 동일 이미지 digest로 백엔드 Deployment를 RollingUpdate 재시작했다. replicas=2, maxUnavailable=0, maxSurge=1이고 배포 완료까지 약 87초가 걸렸다. 3분간 HTTPS 상품 목록을 2 RPS로 조회한 k6 원본에서 총 360회 모두 200, HTTP 실패·5xx·연결 오류·dropped iterations 모두 0, p95 22.41ms를 확인했다. 종료 후 Pod 2개 모두 Ready/Available이며 ALB 경보 3개는 OK다. 원본은 Git 제외 `.local/experiments/deployment/after/run-1-20261202T141142Z`에 보관했다. 한 번의 동일 이미지 재시작 검증이며 Recreate 비교, 이미지 A→B 전환, 반복 측정이나 전체 서비스 무중단 보증은 아니다. 화면 캡처는 보조 증빙이고 시간·요청 결과는 원본 지표를 기준으로 한다.

## 저율 부하 도구 교정 (2026-12-02)

기준 부하 첫 시도에서 K6_DURATION이 k6 자체 환경 설정으로 해석되어 실행 시나리오를 덮어썼다. 약 11초 후 중단했으며 이 실행은 비교 결과에서 제외한다. 충돌하지 않는 ORDERPAGE_RATE/ORDERPAGE_DURATION으로 바꿔 1분 2 RPS 검증을 재실행했다. 결과: 121회 요청, HTTP 실패 0, HTTP 200 체크 121/121, 응답시간 p95 19.05ms, dropped iterations 0. 원본은 Git 제외 .local/experiments/deployment/baseline에 저장했다. 이 값은 짧은 도구 검증 결과이며 E01 Recreate/RollingUpdate 비교 결과가 아니다.
## ALB 알람 연결 (2026-12-02)

기존 Ingress와 TargetGroupBinding을 CloudWatch 지표 차원과 대조한 뒤, 실제 ALB·대상 그룹 suffix를 Git에서 제외된 개인 tfvars에 설정했다. Terraform plan은 ALB 경보 3개 생성과 기존 대시보드 1개 수정만 포함했고 그대로 적용했다. 서버·DB·ALB 자체 변경은 없다. 정상 대상 수 부족(<1), ALB 자체 5xx, Target 5xx(각 1분 합계 5건 이상, 3개 구간 중 2개)를 분리하고 SNS 연결과 ActionsEnabled를 확인했다. 최근 10분 HealthyHostCount 데이터 10개, 최신 Minimum=2를 확인했다. 첫 평가 후 ALB 알람 3개 모두 OK를 확인했다. 5xx 두 알람은 오류 지표 미발행 구간을 notBreaching으로 평가한 결과이며, 장애 감지 검증과 구분한다. 기존 모니터링 mock 테스트 5개 통과. 실제 장애 유발·감지 시간 측정은 후속이다.

## RDS 알람 복구와 메일 수신 (2026-12-02)

RDS 알람 3개가 DB 내부 리소스 ID를 DBInstanceIdentifier로 사용해 INSUFFICIENT_DATA에 머물렀다. RDS 모듈의 identifier 출력을 사용하도록 수정했다. 실제 plan은 기존 RDS 알람 3개와 대시보드 1개 수정만 포함했으며 생성·삭제는 없었다. 적용 후 3개 모두 OK로 회복했고 최근 15분 CPU 지표 14개를 확인했다. 사용자가 SNS의 OK 복구 이메일 수신을 확인했다. 이는 실제 장애 발생·감지 실험 결과가 아니다.

## 모니터링 실제 설치 (2026-12-02)

Metrics Server chart 3.14.0/app 0.9.0과 kube-prometheus-stack 92.7.0을 기존 EKS 두 노드에 설치했다. Grafana 13.2.4, Prometheus 3.15.0이며 새 EC2·LoadBalancer·PVC는 만들지 않았다. 관측 Pod 6개 모두 Running/Ready, 재시작 0회다. Metrics API에서 노드와 백엔드 CPU/메모리를 실제 조회했다.

최초 설치에서 admission webhook을 껐지만 Operator TLS mount가 남아 존재하지 않는 Secret을 기다리는 FailedMount를 확인했다. prometheusOperator.tls.enabled=false로 보완하고 렌더 테스트에 해당 mount 부재 검사를 추가했다. 복구 후 Helm revision 2에도 동일 설정을 반영했다. 테스트 4개 통과.

Prometheus Targets에서 백엔드 2개, node-exporter 2개, kubelet 6개, kube-state-metrics 및 기타 대상 모두 UP을 확인했다. 초기 scrape 대기 중 kubelet 1개가 UP이 아니었으나 후속 조회에서 해소됐다. HTTP histogram 시계열 2001개, 백엔드 CPU 시계열 2개, 가용 replica 값 2를 확인했다. 이는 부하 실험 결과나 성능 개선율이 아니다.

Grafana 내부 health는 database=ok이고 관리자 인증으로 OrderPage | API and Kubernetes 대시보드(uid=orderpage-devops) 로딩을 확인했다. 관리 UI는 localhost:13000, Prometheus는 localhost:19090 포트포워딩만 사용한다. 관리자 암호는 기존 Secret과 로컬 DPAPI 암호화 파일에 보관하며 Git에 넣지 않는다. 메모리 저장소이므로 Pod 재생성 시 지표 유실 가능성이 있고 실험 후 원본 내보내기가 필요하다.

Jenkins 프론트 첫 실행은 테스트 9개·린트·빌드·정적 패키지 준비 성공, 다음 운영 실행은 Vercel REST 배포 및 운영 별칭/파일 검증 성공을 사용자 제공 로그에서 확인했다. 배포 단계는 20:11:31~20:11:58 약 27초이며 전체 CI 시간과 구분한다. CloudWatch→SNS 실제 장애 알림 및 비교 실험은 아직 미검증이다.

## 이전 확인 — 백엔드 HTTPS 배포 완료

Argo CD chart 10.14.0 / app v3.6.3 설치를 완료했다. v3.6.3은 기존 v3.6.1 이후 보안 수정 7건을 포함한다([공식 릴리스](https://github.com/argoproj/argo-cd/releases/tag/v3.6.3)). 관리 UI는 ClusterIP이며 외부 ALB를 추가하지 않았다. Helm/Kustomize 관련 테스트 6개가 통과했다.

사용자 선택에 따라 실제 환경은 비공개 OrderPage_Env_DevOps 저장소로 분리했다. API로 Private 상태를 확인했고 비밀번호·JWT·이메일 미포함 검사를 통과한 13개 파일을 최초 커밋했다. 관리자 이메일은 orderpage-backend-runtime Secret으로 분리했다. Argo CD는 해당 저장소의 읽기 전용 deploy key만 사용하며 로컬 개인키 백업은 DPAPI 암호화했다. 공개 저장소에 실제 AWS 식별자나 내부 주소를 승격하지 않았다.

비공개 main의 최초 커밋으로 삭제 없이 수동 sync를 실행해 최종 Synced/Healthy/Succeeded와 HTTPS 상품 API 200을 확인했다. Secret 참조 변경으로 롤링 갱신되며 기존 이미지와 ALB는 유지한다. 자동 동기화는 아직 OFF다. Jenkins의 배포 PR 경로를 비공개 환경 저장소로 전환했다. 자격증명 ID는 orderpage-env-github이며 Argo의 읽기 전용 키와 분리한다. 게시 전 Private 상태/origin 검사, Kustomize 성공 및 실패 복구를 포함한 배포/GitOps 테스트 16개와 셸 구문 검사를 통과했다. 공개 저장소 300개 파일의 실제 민감값 검사에서 일치 0건이다. 사용자가 Jenkins 자격증명 등록을 완료했으며 실제 checkout·PR 생성 및 Jenkins 실행 검증은 후속이다. 코드가 main에 반영되기 전에는 CREATE_DEPLOYMENT_PR=false를 유지한다.

2026-12-02 ALB/Service/Ingress를 적용하고 TargetGroupBinding 생성 후 백엔드 Deployment를 적용했다. Jenkins #3에서 생성한 ECR digest를 고정했으며 Pod 2개 모두 ALB readiness gate가 주입됐다. 최종 Deployment는 desired/ready/available 모두 2이고 재시작 0회다. 초기 서버 포트가 열리기 전 startup probe 경고는 있었지만 최종 rollout은 성공했다.

Route 53 API 별칭 등록 후 일반 DNS 경로로 https://api-devops.auctionbid.shop/product/list HTTP 200, /actuator/health HTTP 404를 확인했다. ALB 직접 연결에서도 정상 TLS 검증과 HTTP→HTTPS 301을 확인했다. 백엔드 2개 시작 및 MQ 연결 생성 로그를 확인했고 최근 Pod 로그 각 200줄에서 ERROR는 0건이다. 이는 전체 주문 처리·Redis 인증·S3 업로드·무중단 성공을 증명하지 않으며 해당 기능 검증은 후속으로 남는다.

ALB는 이번 Ingress 적용 시 생성되어 추가 과금이 시작됐다. 프론트 Vercel, Argo CD GitOps 인계, Prometheus/Grafana 및 비교 실험은 아직 완료 전이다. 아래는 준비부터 적용까지의 누적 이력이다.

앱 자격증명 준비까지 진행했다. ACM은 ISSUED로 확인했다. RDS에 TLS 필수인 orderpage_app 사용자를 만들고 ordersystem 스키마의 SELECT/INSERT/UPDATE/DELETE/CREATE/ALTER/INDEX/REFERENCES만 부여했으며 CA·호스트명 검증을 켠 실제 로그인이 성공했다. MQ에는 관리 태그 없는 앱 사용자를 만들고 기본 vhost의 stock exchange/queue/DLQ 이름에 한정한 권한을 관리 API로 재조회했다. MQ AMQP 실제 로그인·주문 처리는 앱 배포 후 검증할 항목이다.

관리자 암호는 일회성 EKS Job의 Secret volume에만 주입했고 자동 API 토큰 mount를 껐다. DB 임시 client 파일은 메모리 volume을 사용했다. DB/MQ 작업 후 임시 namespace와 관리자 Secret 삭제를 확인했다. MQ 관리용 443 규칙은 EKS SG에서만 임시 허용하고 사용자가 제거한 뒤 실제 조회로 5671만 남음을 확인했다. 해당 규칙은 현재 Terraform 코드에 추가하지 않는다.

orderpage namespace에 앱 Secret 7개 키를 등록하고 키 이름만 확인했다. 앱 비밀번호와 서로 다른 JWT 키는 난수 생성 후 로컬 Windows DPAPI로 암호화해 보관하며 재실행 시 재생성하지 않는다. Redis에는 기존 관리형 서비스 AUTH 토큰을 사용한다. 비밀값은 Git/로그에 넣지 않았다. 실행 로직은 scripts/bootstrap-db-user.sh 및 scripts/bootstrap-mq-user.py에 보존한다. Redis 실제 인증, MQ AMQP, Deployment 기동은 아직 미검증이다.

후속 진행: PR #34를 병합하고 MQ 출력 전용 저장 plan을 적용했다. AWS 리소스 생성·수정·삭제 없이 상태 출력만 바로잡았다. 별도 EKS 운영 프로필로 ALB Controller chart 3.6.2를 설치했고 Helm 완료·rollout 성공 및 Controller Pod 2개 Running/Ready를 확인했다. Ingress/ALB/앱은 아직 생성하지 않았다. 최종 ACM 상태는 여전히 PENDING_VALIDATION이며 다음은 앱 전용 DB/MQ 계정과 Secret 준비다.

2026-12-02 Jenkins 관리자 설정과 전용 ec2-agent 연결 후 빌드 #3이 성공했다. Java 21 테스트, Docker 이미지 생성, ECR 업로드까지 완료했으며 GitOps PR 단계는 최초 이미지 준비 설정에 따라 건너뛰었다. 제공된 로그 기준 전체 약 5분 19초이며 최초 다운로드가 포함된 단일 측정이다. 중단된 이전 빌드는 성능 비교 표본에 포함하지 않는다.

- EC2에서 ECR digest를 재조회해 빌드 결과와 일치함을 확인했다. Docker 인증 설정 1개를 검사했고 남은 auths 항목은 없었다. 키·암호를 출력하지 않았다.
- Jenkins 터널은 실제 인스턴스·태그·포트포워딩 문서로 제한하고 본인 세션의 데이터 채널 권한을 보완했다. 실제 터널 HTTP 200 및 에이전트 Online을 확인했다.
- MQ API의 첫 endpoint는 HTTPS :16001, 두 번째가 AMQPS :5671이었다. 배열 첫 항목을 선택하던 Terraform 오류를 프로토콜 선택으로 수정했다. 서울의 amazonaws.com/on.aws 호스트를 허용하고 다른 리전·외부 도메인·HTTPS 포트를 거부한다. 보안 그룹은 5671만 유지한다.
- 관리형 데이터 Terraform mock 테스트 6개, 배포/Helm 렌더 테스트 8개, Jenkins 권한 테스트 15개 통과. 실제 plan은 72개 리소스 모두 no-op이며 data_endpoints 출력만 변경된다. 이 plan은 아직 적용하지 않았다.
- 수정 plan의 예정 출력과 실제 ECR digest로 로컬 배포 파일 7개를 렌더링했다. 로컬 준비물은 Git 제외 경로에 보관하고 클러스터에는 적용하지 않았다.
- 사용자가 Route 53 영역을 생성하고 가비아 NS 위임 및 ACM CNAME을 등록했다. 공개 CNAME 조회는 성공했고 마지막 ACM 조회는 PENDING_VALIDATION이다. Route 53 영역은 현재 Terraform 관리 대상이 아니다.

다음은 인증서 ISSUED 확인, 수정 출력의 상태 반영, ALB Controller·앱 전용 계정/Secret·Argo CD 및 앱 배포다. Prometheus/Grafana·실제 알림 전달·무중단 검증은 아직 완료하지 않았다. 운영 정리 시한은 2026-12-04 13:46 KST를 유지한다.

## 이전 확인 — 기본 EKS 구성 유지, CI/CD 준비

12월 2일 복구 정책 연결을 AWS에서 확인하고 두 차례 복구 apply를 진행했다. **EKS node group ACTIVE, 워커 2대 Ready, Redis와 RDS available**까지 확인했다. CloudWatch 경보 7개와 대시보드도 생성됐다. 앱·Jenkins 파이프라인·Argo CD·Prometheus/Grafana 배포와 실제 알림 전달 시험은 아직 완료하지 않았다.

| 실제 문제 | 수정 및 확인 결과 |
|---|---|
| EKS의 RunInstances 허용 부족 | 실제 Launch Template·private subnet·cluster SG·m6i.large·IMDSv2·암호화 20GiB로 제한한 복구 정책 연결 확인 |
| Launch Template에서 SG 생략 | 두 번째 거부 메시지는 VPC default SG를 가리켰다. 정책 범위를 확대하지 않고 template에 기존 EKS cluster SG를 명시했고 노드가 기동됐다 |
| Redis 생성 권한 거부 | provider가 생략하는 MultiAZ=false를 BoolIfExists로 처리한 뒤 생성 성공. 최초 실패의 단일 조건은 CloudTrail만으로 확정하지 않았다. 실제 TLS·인증·저장 암호화 활성, cache.t4g.micro, MultiAZ disabled 확인 |
| MariaDB 파라미터 이름·암호 길이 | mariadb10.11의 log_slow_query/log_slow_query_time 사용. RDS MariaDB API 최대 41자에 맞춰 DB 암호만 40자로 수정하고 검증 범위 32–41자로 제한. 다른 서비스 비밀값은 유지 |
| RDS 생성 확인 | db.t4g.micro, 20GiB, 비공개, 저장 암호화, TLS 강제, error/slowquery 로그 활성 확인 |

관리형 coredns·vpc-cni·kube-proxy의 CreateAddon은 HTTP 403으로 실패했다. 요청 태그는 정상이며 현재 정책의 CreateAddon/TagResource 시뮬레이션은 allowed다. Kubernetes의 eks:addon-cluster-admin 바인딩도 존재한다. AWS 응답과 CloudTrail에 상세 거부 사유가 없어 원인을 확정하지 않았으며, 추측으로 관리자 권한이나 전체 EKS 권한을 추가하지 않았다. 기본 self-managed 네트워크와 DNS Pod는 동작하지만 관리형 애드온 전환 완료를 뜻하지 않는다.

요청 태그 context 누락을 허용하는 OrderPageEksAddonCreateRecovery 정책을 연결하고 최신 plan(72개 유지·애드온 3개 생성·설정 검사 99개 통과)을 재적용했으나, 세 요청 모두 같은 CreateAddon HTTP 403으로 실패했다. 따라서 이 후보는 효과가 없었으며 사용자 콘솔 작업 후 실제 Role에서 연결 해제된 것을 확인했다. 기본 정책은 유지했고 실효성 없는 진단 생성 함수·테스트도 제거했다. 배포 Role의 연결 정책은 다시 17개다.

후속 읽기 검사에서 eks:addon-manager의 Kubernetes 권한은 허용됐고 기본 aws-node·coredns·kube-proxy Pod 6개는 모두 Running이다. 새 CloudTrail 이벤트에도 상세 거부 사유는 없었다. EKS 기본 동작과 관리형 애드온 전환 실패를 구분하며, 원인은 아직 미확정이다. 추가적인 추측성 권한 확대는 하지 않았다.

사용자 결정으로 이번 단기 실습은 **EKS 기본 self-managed CoreDNS·VPC CNI·kube-proxy를 유지하고 CI/CD를 우선**한다. 관리형 전환의 403을 해결한 것은 아니다. eks_addon_versions={}를 명시했고 관리형 자원이 생성되지 않았으므로 삭제할 애드온도 없다. 최신 plan은 **72개 모두 no-op, 생성·수정·삭제 0개**, 검토 99개 통과이며 추가 apply는 하지 않았다. 이미 관리형 애드온이 있는 환경에서 이 옵션으로 바꾸면 삭제가 계획되므로 별도 검토가 필요하다.

기본 시스템 Pod 6개는 모두 Running/컨테이너 Ready다. 현재 이미지 버전: `amazon-k8s-cni:v1.22.4-eksbuild.14`, `aws-network-policy-agent:v1.4.0-eksbuild.4`, `coredns:v1.13.2-eksbuild.75`, `kube-proxy:v1.35.3-eksbuild.69`. 버전·업데이트는 운영자가 관리하며 Terraform이 이 Kubernetes 객체들의 drift를 관리한다고 주장하지 않는다. foundation mock 테스트 7개와 EKS·통합·Jenkins 설치 권한 관련 Node 테스트 26개가 통과했다.

Jenkins Controller 설치까지 완료했다. 운영자 SSM 권한으로 Amazon Linux 2023의 cloud-init 완료·Docker·Java 21·Node 22를 확인한 뒤 공식 Jenkins LTS **2.580.3** WAR를 SHA256 검증 후 설치했다. kubectl v1.35.0도 공식 체크섬을 확인했다. systemd active/enabled, localhost:8080만 수신, /login HTTP 200을 실제 확인했다. Controller 사용자에 Docker 그룹이 없으며 built-in executor=0 설정을 넣었다. 초기 설정 마법사는 아직 완료하지 않았으므로 사용자 인증·플러그인·agent·Job 실행 검증은 남아 있다.

PC Session Manager 플러그인의 AWS Authenticode 서명은 유효하다. 설치·터널 접속 완료 여부는 별도로 확인한다. 초기 관리자 암호를 명령 출력·Git·보고서에 기록하지 않았다. 설치용 OrderPageJenkinsSetupAccess는 agent 설정까지 완료한 뒤 해제하고 터널 정책은 운영 중 접속에만 사용한다.

공식 확인: [Jenkins LTS](https://www.jenkins.io/changelog-stable/), [공식 WAR SHA256](https://get.jenkins.io/war-stable/2.580.3/jenkins.war.sha256), [2026-11-25 플러그인 보안 공지](https://www.jenkins.io/security/advisory/2026-11-25/). 플러그인은 설치 시 보안 수정 버전과 의존성을 검증해야 한다.

비용은 이미 발생하고 있다. **12월 4일 05:46 KST 실험 중단, 13:46 KST까지 정리 완료** 시한은 처음 적용 시각 기준으로 유지한다. 자동 종료나 8만원 강제 상한은 없다.

근거: [AWS Launch Template 보안 그룹 규칙](https://docs.aws.amazon.com/eks/latest/userguide/launch-templates.html), [RDS 생성 API 암호 길이](https://docs.aws.amazon.com/AmazonRDS/latest/APIReference/API_CreateDBInstance.html), [실제 적용 근거](security-evidence/deployment-bootstrap-2026-12-02.json).

아래 최초 적용·plan 기록은 당시 상태이며, 현재 상태는 이 절을 우선한다.

## 2026-12-02 실제 적용 — 비용 알림·최초 EKS 생성 완료

AWS 임시 로그인과 배포 Role을 재확인했다. 통합 정책 13개는 기존 검토본과 일치하고, 운영 IP 제한도 일치했다. Kubernetes 1.35의 서울 표준 지원 상태를 실제 조회했다.

Budget/SNS만 포함한 4개 target plan을 적용하다 SNS topic 정책의 SNS:*가 실제 API에서 거부됐다. 공식 지원 Action 11개를 열거해 HTTP 거부와 CloudWatch/Budget의 계정·source 제한을 유지했다. 새 plan은 기존 topic을 유지하고 나머지 3개만 생성했으며 적용 성공, Budget $45·80/100% ACTUAL 알림과 이메일 구독 승인 1개를 AWS 조회로 확인했다. 비용 초과 알림 자체의 전달 시험은 아직 하지 않았다.

ec2:DescribeAddressesAttribute와 ec2:DescribePrefixLists 권한을 서울 리전 범위로 보완했다. 실제 EIP·S3 Gateway Endpoint의 정상 상태를 확인한 후 실패 표시(tainted)를 해제해 재생성을 피했다. 마지막 복구 plan은 EKS 관련 4개 생성·VPC 자원 15개 유지·수정/삭제 0개였으며 검토 18개를 통과했다. 적용은 완료됐고 EKS 1.35 ACTIVE를 확인했다. 실제 설정에서 표준 지원, private endpoint, public 접근 IP 제한, API 인증, 생성자 관리자 권한 비활성화, api/audit/authenticator 로그와 3일 보관을 확인했다. 워커·Jenkins·데이터 서비스·앱은 아직 배포하지 않았다. OIDC 정책 반영과 전체 인프라 plan 검토까지 완료했으며 전체 apply가 남았다.


OIDC 정책 반영을 실제 AWS에서 확인했다. 배포 Role에는 통합 정책 14개와 기존 조회/state 정책 2개가 연결됐으며, 통합 정책 14개의 본문은 검토본과 일치한다. IAM 시뮬레이션에서 필수 프로젝트 태그를 가진 실제 클러스터 OIDC 생성은 allowed, 다른 issuer는 explicitDeny다. state 삭제·자기 권한 확대 거부도 유지된다.

최신 전체 plan은 생성 52개·기존 유지 23개·수정/삭제 0개이며 보안·사양 검토 97개가 통과했다. 워커 m6i.large 2대, Jenkins m6i.large 1대, RDS db.t4g.micro, Redis cache.t4g.micro, MQ mq.m7g.medium으로 기존 예산안과 같다. 11월 27일 가격 근거와 48시간·NAT 5GB·로그 1GB·평균 1 LCU 가정은 $40.64다. 최신 가격 재조회나 청구액 보장이 아니며 세금·환율·제외 비용은 비용 문서를 따른다.

아래 검토 시점에는 전체 plan 적용 전이었다. 최신 적용 결과는 위 절을 따른다. SNS 정책은 기존 적용 정책과 변경 없음이며, S3 공개 상품 이미지 정책은 ARN이 생성 후 확정되어 plan 원문이 unknown이다. 소스의 HTTPS GetObject 공개·HTTP 거부·백엔드 업로드 전용 Role 구조를 검토했으며 실제 생성 후 정책 대조가 남는다. plan/시뮬레이션 성공만으로 모든 생성 API 권한이나 서비스 기동을 보장하지 않는다. 다음은 이 52개 자원 적용 후 실제 연결·기동 검증이다.

[실제 적용 근거](security-evidence/deployment-bootstrap-2026-12-02.json). SNS mock 검사 5개, IAM·정책 통합 회귀 검사 22개가 통과했다. 이 실패는 plan/모의 검사 통과가 실제 provider API 호출 성공을 보장하지 않음을 보여 준다.

정리 완료 시한은 보수적으로 첫 Budget apply(12월 2일 13:46 KST)부터 계산해 **12월 4일 13:46 KST**다. 40시간 시점인 12월 4일 05:46부터는 새 실험을 멈추고 정리를 진행한다. 자동 종료는 없다. EKS 제어 영역·NAT·공인 IPv4가 과금 중이며 서비스가 미완성이어도 비용이 발생한다.

공식 근거: [SNS topic 정책 지원 Action](https://docs.aws.amazon.com/sns/latest/dg/sns-access-policy-language-api-permissions-reference.html), [EIP 속성 조회 API](https://docs.aws.amazon.com/AWSEC2/latest/APIReference/API_DescribeAddressesAttribute.html).

## 지금 내릴 수 있는 판단

**현재는 비용 알림 적용 후 인프라 일부가 생성된 상태입니다. 아래 11월 27일 plan·검사 결과는 준비 당시 기록이며 실제 적용 결과는 위 12월 2일 절을 우선합니다.** 문법 검사, 로컬 테스트, AWS 읽기, AWS 생성/운영은 서로 다른 검증 단계입니다. JSON의 `readyForApply` 값이나 과거 pending 목록도 작성 시점의 기록입니다.

<a id="plans"></a>
## Terraform plan·설정 점검

| 범위 | 결과 | 의미와 한계 |
|---|---|---|
| 최초 서비스 plan | 생성 74개, 수정/삭제/교체 0 | Budget 추가 이전 기록이며 실행할 최신 plan 아님 |
| Budget 포함 전체 plan | 생성 75개, 설정 검사 73개 통과, 미확정 정책/목적지 26개 | AWS 인증으로 plan 성공. 생성 API 성공의 증명 아님 |
| 최초 EKS 단계 plan | 생성 19개·수정/삭제 0, 범위/설정 18개 통과, validate 성공 | VPC·NAT·EKS 제어 영역만. 워커·운영자 접근·Budget/SNS 없음 |
| 전체 Infra 회귀 검사 | 최근 기능 변경 기준 142개 통과 | 모의 검사 포함. 배포·무중단·성능 실측 아님 |

[전체 plan 근거](security-evidence/budget48-plan-2026-11-27.json) · [최초 EKS plan 근거](security-evidence/preapply-eks-plan-2026-11-27.json)

처음 EKS issuer를 얻기 위해 target plan을 사용했습니다. 일상 배포의 기본 절차가 아닙니다. 실제 apply 전 인증·IP·state·정책·최신 plan을 다시 확인하고, EKS 생성 후 전체 plan을 다시 만듭니다. plan 파일에는 비밀이 있을 수 있어 공개하지 않습니다.

<a id="state"></a>
## State 저장소

S3 버킷 1개와 설정 6개를 실제 적용했습니다. AWS 조회 9개와 후속 plan 변경 없음, 로컬 state 암호화 백업을 확인했습니다. Terraform 관리 자원 7개는 버킷 7개라는 뜻이 아닙니다.

[적용 전 plan 근거](security-evidence/bootstrap-plan-2026-11-27.json) · [실제 적용 근거](security-evidence/bootstrap-apply-2026-11-27.json) · [재현용 Role 절차](iam/terraform-bootstrap-role.md)

<a id="iam"></a>
## IAM 연결과 권한

| 확인 | 결과 | 아직 보장하지 않는 것 |
|---|---|---|
| Workload 권한 상한 | 정책 5개 원격 본문 일치 | 해당 workload Role과 서비스 기동 |
| 통합 정책 | 13개 AWS ValidatePolicy findings 0, Role 연결 한도 20 | 모든 실효 권한·SCP·resource policy 조합 |
| 배포 Role 연결 | 신규 13개 + 기존 state/read 2개 = 15개, 원격 본문 일치 | 실제 생성 API 전체 동작 |
| 인증·state 읽기 | 지정 배포 Role 일치, 버킷 읽기 성공, 서비스 state prefix 객체 0 | 실제 배포 성공 |
| 거부 규칙 | state 객체 삭제·배포 Role 자기 정책 연결 explicitDeny | 다른 모든 호출의 허용/거부 |
| 임시 installer | 연결 해제 후 AttachmentCount 0 확인 | 다른 사용자·계정 전체 권한 감사 |

[실제 연결 근거](security-evidence/deploy-policy-connection-2026-11-27.json) · [통합 설계](iam/integrated-iam-review.md)

<a id="application"></a>
## 앱 기동·종료·보안 수정

주문 배열 전체의 수량/입력 검증을 업무 호출 전에 수행하도록 수정했습니다(BE #5). 이후 Java 21·Spring Boot 기반 갱신과 긴 비밀번호 처리, JWT·Redis/MQ/SSE 직렬화 및 HTTP histogram 설정을 수정했습니다(BE #6). 상세 변경은 [BE 보안 기록](https://github.com/leem5514/OrderPage_BE_DevOps/blob/76a6bd04c00835268722f5301f8ab36c85d1171e/docs/security-baseline.md)을 따릅니다.

| 기록 당시 검사 | 결과 | 한계 |
|---|---|---|
| Java 테스트·bootJar | 68건 통과 | 실제 AWS 데이터 서비스 TLS 연결 아님 |
| 로컬 Docker | 기능 13개, 보안·histogram 6개 통과 | EKS·ALB 경로와 분리 |
| DB 장애·복구 | liveness 200/readiness 503 → 복구 후 readiness 200 | 실제 ALB 대상 제외 시간 미측정 |
| SIGTERM·SSE | 정상 EOF, SIGTERM 종료 확인 | FE 재연결·롤링 배포 실패율 미검증 |
| 실행 의존성 OSV 조회 | 당시 Maven 모듈 174개, 버전 일치 권고 0 | 미래 권고·OS/JDK 이미지 검사·침투 테스트 아님 |

[백엔드 실행 검증 근거](security-evidence/backend-runtime-2026-11-17.json). Readiness는 트래픽 준비 상태, Liveness는 앱 생존 상태, Startup은 초기 기동을 다룹니다. SSE 종료가 정상이어도 프론트 재연결까지 보장하지 않습니다.

<a id="vercel"></a>
## Vercel·프론트 배포 경로

Vercel CLI 65.12.1과 후보 65.17.0 모두 당시 npm audit 영향 패키지 38개가 남았습니다. 버전만 바꾸거나 overrides로 번들 내부까지 해결됐다고 주장하지 않고 **CLI를 제거하고 공식 REST API로 전환**했습니다. 업스트림 취약점을 패치한 것이 아닙니다.

[CLI 조사 근거](security-evidence/vercel-cli-2026-11-17.json) · [REST 검증 근거](security-evidence/vercel-rest-2026-11-17.json) · [현재 배포 절차](guides/vercel-rest-deployment.md)

실제 Vercel 토큰 범위·계정·도메인·Jenkins 최초 실행은 남아 있습니다. FE 빌드 도구의 당시 audit 권고 18개는 전체 보안 해결로 처리하지 않습니다. 신뢰한 소스만 토큰 없이 빌드하고 개발 서버를 외부에 노출하지 않는 조건을 유지합니다.

<a id="secrets"></a>
## 비밀정보 노출 점검과 입력 규칙

PR #32 병합 전 공개 파일 302개를 실제 계정·이메일·운영 IP·보호된 서비스 비밀값과 대조해 일치 0건을 확인했습니다. 해당 변경 커밋의 Gitleaks 탐지도 0건이며, 원본 plan 해시와 공개 검토 기록이 일치했습니다. 이는 **당시 확인 범위의 결과**이며 모든 키가 모든 곳에서 안전하다는 보증이 아닙니다.

| 값의 위치 | Git 공개 위험 | 입력 규칙 |
|---|---|---|
| 실제 tfvars/backend/state/plan, `.local/` | ignore로 제외하지만 강제 추가하면 공개 가능 | Git 제외 유지, state 읽기 제한, 원문 PR/채팅 첨부 금지 |
| 추적 중인 example/template/Jenkinsfile/application.yml | 값을 채우면 그대로 커밋될 수 있음 | 예시는 예시로 유지, 실제 값은 별도 비공개 파일/credential |
| Vue `VUE_APP_*` | 빌드된 브라우저 JS에 포함 | 공개 API 주소만 사용, 비밀 토큰 금지 |
| Jenkins credential·Pod Secret | Git 제외만으로 실제 계정 안전성을 보장하지 못함 | 로그·artifact·사용자 권한과 실제 주입 확인 |

Terraform `sensitive`는 state에서 값을 지우지 않습니다. `git add -f`는 ignore를 우회합니다. 노출이 발견되면 파일 삭제만 하지 말고 발급처에서 폐기·재발급하고 Git 이력·로그·artifact를 조사합니다. AWS 계정 ID/ARN은 비밀키와 다르지만 실제 값은 공개 근거에 복사하지 않습니다.

이전 이력 검사: 11월 27일 당시 BE 20·FE 9·Infra 65개 도달 가능 커밋과 스냅샷에서 탐지 0건을 확인했습니다. 삭제 refs·포크·외부 캐시·모든 스크린샷·CI 로그·PC 전체·실제 접근 이력은 범위 밖입니다. 이 숫자를 최신 전체 이력 검사 결과로 재사용하지 않습니다.

<a id="remaining"></a>
## 배포 전과 배포 후에 남은 확인

| 시점 | 확인할 것 | 완료 근거 |
|---|---|---|
| apply 전 | 로그인/Role/IP/state·최신 plan·Budget/SNS 준비 순서·48시간 정리 시한 | 당일 조회와 검토 기록 |
| EKS 생성 후 | 실제 OIDC, operator access entry, IRSA·RBAC·보안 그룹 | 실제 Role/클러스터 동작 |
| 공개 앱 연결 전 | Secret 주입, 데이터 TLS, 이미지·JDK/OS, 컨테이너 권한, Jenkins 접근자/플러그인/Docker 권한, Vercel 토큰 | 실제 배포 이미지와 계정 기준 점검 |
| 공개 앱 연결 후 | HTTPS·CORS, /actuator 외부 차단, 이미지 S3 공개 범위, SNS 수신, Prometheus Targets | 외부/내부 경로별 smoke·관측 |
| 실사용 계정 도입 전 | 비밀번호 변경 후 refresh token 회수·프론트 localStorage/XSS 경계 | 정책 결정과 동작 검증 |
| 실험·종료 | 기준값/변경값 비교, 증거 내보내기, ALB/NAT/EIP/EBS 등 잔여 확인 | 실측 결과·삭제 조회 |

## 이번 문서 정리의 검증

문서 이동 후 로컬 링크 334개·문서 내 앵커 23개를 검사했고 누락은 없었습니다. 원본 근거 JSON 25개는 본문을 바꾸지 않았으며 모두 파싱됩니다. 이 자료를 읽는 비용 계산·plan 분류 회귀 검사 7개가 통과했습니다. 공개 대상 294개 파일의 실제 민감값 대조와 변경분 Gitleaks 탐지 결과는 0건입니다.

Terraform HCL·배포 스크립트·정책·앱 동작은 변경하지 않았습니다. 삭제한 실행 파일은 과거 가격 가정의 중복 계산기뿐이며 현재 계산기와 입력은 유지합니다. 문서 정리 중 AWS apply나 클라우드 변경은 실행하지 않았습니다.

<a id="history"></a>
## 통합한 과거 문서의 원문

본문의 현재 판단과 중복되는 날짜별 파일은 제거했습니다. 변경 전의 재현 설명·SHA·검사 범위는 아래 고정 커밋에서 읽을 수 있습니다. **당시 미완료 항목을 현재 상태로 해석하지 마세요.** 원본 JSON은 [파일별 설명](security-evidence/README.md)과 함께 보존합니다.

- [application-readiness](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/application-readiness.md)
- [lifecycle-readiness](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/lifecycle-readiness.md)
- [backend-security-baseline](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/backend-security-baseline.md)
- [predeploy-security-assessment](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/predeploy-security-assessment.md)
- [deployment-review](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/deployment-review.md)
- [vercel-security-review](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/vercel-security-review.md)
- [credential-exposure-audit](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/credential-exposure-audit.md)
- [secret-audit-2026-11-27](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/secret-audit-2026-11-27.md)
- [service-plan-2026-11-27](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/service-plan-2026-11-27.md)
- [bootstrap-plan-2026-11-27](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/bootstrap-plan-2026-11-27.md)
- [bootstrap-apply-2026-11-27](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/bootstrap-apply-2026-11-27.md)
