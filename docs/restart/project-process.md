# 진행 상태와 다음 작업

> **문서 용도:** 프로젝트의 현재 위치와 다음 순서를 한곳에서 확인합니다. 과거 단계별 문서를 전부 읽을 필요는 없습니다. 기준일: 2026-12-02 KST. [문서 지도](README.md)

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

## 11월 27일 준비 완료 시점의 상태

**PR #32까지 병합했고, 서비스 apply 직전의 plan 검토까지 마쳤습니다. VPC·EKS·Jenkins·관리형 데이터와 앱은 아직 생성·배포하지 않았습니다.** 실제 AWS에 생성한 기반은 Terraform state용 S3와 설정, IAM 정책·Role입니다.

| 구분 | 확인된 상태 | 다음 확인 |
|---|---|---|
| 앱·배포 코드 | Spring Boot·Vue, Terraform·K8s·Jenkins·Argo CD·모니터링 코드 준비 | 실제 클라우드 연결·기능·관측 |
| State | S3 버킷 1개와 설정 6개 적용, 사후 조회·변경 없음 확인 | 계속 비공개·권한 제한 유지 |
| IAM | 배포 정책 13개 원격 일치, 기존 2개 유지, 임시 installer 연결 수 0 | 실제 생성 API·OIDC·운영 접근 |
| 전체 plan | Budget 포함 생성 75개, 수정·삭제·교체 0개 | 미확정 정책·목적지 26개와 생성 후 값 확인 |
| 최초 EKS plan | 19개 생성, 수정·삭제 0개, 설정 검사 18개 통과 | 적용 직전 새 plan과 상태 확인 |
| 운영 시간·비용 | 최대 48시간, 가능하면 8만 원 이하, Budget 입력 $45 | 시작 시각·정리 시한 확정, 비용 알림 준비 |
| 실험 | E01~E05 비교군과 기록 양식 준비 | 기준값·개선값 모두 아직 미측정 |

[점검 결과와 한계](checks.md) · [비용 계산과 단가](costs.md) · [구조와 학습 목표](../../README.md)

## 이후 전체 배포 순서

12월 2일 배포를 재개했습니다. 현재는 조회 권한 보완 후 부분 생성 state를 기준으로 재검토하는 단계입니다. 아래 순서는 전체 흐름이며 첫 apply와 Budget/SNS 생성은 이미 수행했습니다.

1. CLI 임시 로그인, 지정 Role, 운영 PC IP 제한, 원격 state·정책과 최신 plan을 확인합니다. Budget/SNS를 준비할 적용 순서와 구독 수신 확인도 점검합니다.
2. 실제 진행 시각을 기록하고 최초 EKS 단계 apply를 실행합니다. 생성되는 유료 자원부터 과금되므로 운영 시간은 첫 apply 시작부터 보수적으로 계산합니다.
3. 실제 EKS OIDC issuer를 정책에 연결하고 전체 plan을 다시 검토합니다. 최초 단계에는 워커 노드와 운영자 access entry가 없으므로 kubectl 운영 준비 완료가 아닙니다.
4. 나머지 인프라, Jenkins·Argo CD, 앱·도메인·관측을 연결합니다. SNS 수신·Prometheus Targets·앱 기능을 확인합니다.
5. 기준값과 변경값을 동일 조건으로 측정하고 증거를 내보냅니다. 40시간 즈음 정리를 시작해 **48시간 전에 삭제와 잔여 자원 확인까지** 끝냅니다.

현재 19개 plan에는 Budget/SNS가 없습니다. Budget은 코드와 입력만 준비된 상태이며, 알림이 이미 활성화됐다고 가정해서 인프라를 켜지 않습니다. 예산 알림은 자동 중지가 아닙니다.

## 지금까지 거친 과정

| 과정 | 왜 했는가 | 결과를 읽을 곳 |
|---|---|---|
| 요구사항 재정의 | 기능 개선 대신 배포·운영 비교 실험으로 범위 제한 | [프로젝트 목표](../../README.md) |
| 앱 기동·종료·보안 점검 | 잘못된 주문, 비밀번호 처리, 의존성·로그 노출 문제로 운영을 막지 않기 위해 | [앱 점검](checks.md#application) |
| IaC·배포·관측 구성 | 수동 환경과 재현 가능한 비교 실험 기반 준비 | [실행 안내](guides/README.md) |
| 계정·state 분리 | 장기 키를 코드에 넣지 않고 상태 장부를 보호 | [state 결과](checks.md#state), [IAM 설계](iam/README.md) |
| 서비스별 권한 설계·통합 | 임의 Role·자기 권한 확대를 막고 정책 수 제한 내에서 배포 | [IAM 결과](checks.md#iam) |
| 비용·plan 검토 | 실제 생성 전에 수량·사양·정리 가능성을 확인 | [비용](costs.md), [plan 결과](checks.md#plans) |
| 문서 통합 | 과거 미완료 기록과 현재 상태의 혼동을 없애기 위해 | [문서 관리 기준](README.md) |

세부 변경 SHA·당시 실패 및 46단계 작업 원문은 [정리 전 진행서](https://github.com/leem5514/OrderPage_Infra_DevOps/blob/0676378d1fb7b1f125172a9dd3a88c2c47c94108/docs/restart/project-process.md)에 보존했습니다. 과거 72시간·Jenkins 일부 시간 가정은 현행 운영 기준이 아닙니다. 앞으로는 이 문서의 현재 표를 갱신하고, 점검은 점검표에 추가합니다.
