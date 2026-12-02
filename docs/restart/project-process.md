# 진행 상태와 다음 작업

> **문서 용도:** 프로젝트의 현재 위치와 다음 순서를 한곳에서 확인합니다. 과거 단계별 문서를 전부 읽을 필요는 없습니다. 기준일: 2026-12-02 KST. [문서 지도](README.md)

## 현재 배포 상태 — 기본 EKS 구성 유지, CI/CD 준비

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
