# 통합 점검표 — 완료 근거와 남은 확인

> **문서 용도:** 앱·비밀정보·IAM·Terraform 점검을 한곳에서 읽습니다. 기준일: 2026-12-02, 11월 27일 준비 검사와 12월 2일 실제 적용 결과를 구분합니다. 아래 숫자는 기록 당시 검사 결과이며 이번 문서 정리에서 앱 전체를 다시 검사했다는 뜻이 아닙니다. [문서 지도](README.md)

## 권한 진단 결과와 복구 준비

임시 진단 권한으로 EKS 거부 메시지를 해독했다. 거부 대상은 배포 Role의 ec2:RunInstances이며, instance/*에 대한 Allow가 없었다. 기존 Jenkins 전용 권한에는 Jenkins 이름/profile 조건이 있어 EKS 사전 검사에 사용할 수 없다. 실제 Launch Template·private subnet 두 개·cluster SG와 m6i.large·IMDSv2·암호화 gp3 20GiB로 제한한 별도 복구 정책을 준비했다. 실제 실패 context에 후보 정책을 추가한 AWS IAM 시뮬레이션은 allowed이며 누락 context는 없다. 실제 생성 성공이나 모든 보조 자원 권한까지 증명하는 것은 아니다.

Redis CloudTrail 오류에는 requestParameters가 없어 단일 실패 조건을 확정할 수 없었다. 공식 provider 5.100.0은 MultiAZ=false를 GetOk로 걸러 요청에서 생략한다. 복구 정책은 이 키만 BoolIfExists=false로 처리하며 true는 거부한다. TLS·Auth·저장 암호화·micro·엔진·백업 조건은 유지한다. 실제 재시도로 원인을 추가 확인해야 한다.

정책은 scripts/prepare-deployment-recovery-permissions.mjs로 생성하며 실제 식별자가 들어간 결과는 .local/deployment-recovery-20261202/OrderPageDeploymentRecovery.json에만 저장했다. AWS ValidatePolicy findings 0건, 관련 회귀 검사 16개 통과다. 관리자가 새 정책을 orderpage-terraform-deploy Role에 연결하는 단계가 남아 있다. 진단 정책은 재시도 확인 후 제거한다.

RDS Parameter Group의 실제 이름·family·프로젝트 태그를 확인한 뒤 tainted만 해제했다. 최신 복구 plan은 생성 14개·유지 60개·Parameter Group 수정 1개·삭제/교체 0개이며 98개 검토 항목을 통과했다. 아직 적용하지 않았다. RabbitMQ는 AWS가 user 정보를 반환하지 않아 no-op의 빈 user만 예외로 검토한다. 신규 생성/수정 시 비밀값 검사는 유지하며 실제 로그인 검증은 별도로 남긴다.

근거: [EKS Launch Template 실행 권한](https://docs.aws.amazon.com/eks/latest/userguide/launch-templates.html), [사용 중인 provider의 Redis 요청 생성](https://github.com/hashicorp/terraform-provider-aws/blob/v5.100.0/internal/service/elasticache/replication_group.go), [RabbitMQ 사용자 조회 제한](https://github.com/hashicorp/terraform-provider-aws/blob/v5.100.0/website/docs/r/mq_broker.html.markdown).

## 전체 인프라 적용 결과 — 부분 완료, 권한 진단 대기

검토한 생성 52개·유지 23개 plan을 실제 적용했으나 3개 오류로 중단됐다. state에는 총 61개 managed 자원이 있으며 RDS Parameter Group 1개가 tainted다. Amazon MQ는 생성 완료, Jenkins EC2는 running·공인 IP 없음·IMDSv2 필수를 확인했다. OIDC, 운영자 access entry, ECR, 상품 이미지 S3 및 관련 Role도 생성됐다. 워커·Redis·RDS 인스턴스와 앱은 아직 없다. ACM은 인증서 자원 생성과 DNS 검증 완료를 구분해야 한다.

실패는 EKS CreateNodegroup의 Launch Template 실행 권한 거부, Redis CreateReplicationGroup 허용 조건 불충족, RDS slow_query_log 파라미터 미지원이다. EKS·Redis의 상세 거부 원인은 아직 확정하지 않았으며, 임시 진단 정책(sts:DecodeAuthorizationMessage 및 서울 cloudtrail:LookupEvents) 연결을 요청했다. 읽기 전용 진단 정책은 AWS ValidatePolicy findings 0건이다. 인코딩된 오류와 이벤트 원문은 Git에 올리지 않는다.

RDS는 실제 mariadb10.11 파라미터 목록을 조회해 log_slow_query·log_slow_query_time으로 수정했고, 이전 이름을 거부하는 회귀 테스트를 추가했다. 테스트 11개와 Terraform validate가 통과했다. 이 수정은 아직 AWS에 적용하지 않았다. 다음 복구 plan에서 이미 생성된 자원을 재생성하지 않도록 실제 상태와 tainted 원인을 먼저 확인한다. [MariaDB 공식 파라미터 변경 설명](https://mariadb.com/docs/server/server-management/server-monitoring-logs/slow-query-log/slow-query-log-overview).

EKS·NAT·IPv4 외 Jenkins EC2·EBS·Amazon MQ도 생성돼 비용이 발생한다. 정리 완료 시한은 12월 4일 13:46 KST로 유지한다.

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
