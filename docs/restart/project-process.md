# 진행 상태와 다음 작업

> **문서 용도:** 프로젝트의 현재 위치와 다음 순서를 한곳에서 확인합니다. 과거 단계별 문서를 전부 읽을 필요는 없습니다. 기준일: 2026-12-02 KST. [문서 지도](README.md)

## 2026-12-02 실제 적용 — 비용 알림 완료, EIP 조회 권한 보완 대기

AWS 임시 로그인과 배포 Role을 재확인했다. 통합 정책 13개는 기존 검토본과 일치하고, 운영 IP 제한도 일치했다. Kubernetes 1.35의 서울 표준 지원 상태를 실제 조회했다.

Budget/SNS만 포함한 4개 target plan을 적용하다 SNS topic 정책의 SNS:*가 실제 API에서 거부됐다. 공식 지원 Action 11개를 열거해 HTTP 거부와 CloudWatch/Budget의 계정·source 제한을 유지했다. 새 plan은 기존 topic을 유지하고 나머지 3개만 생성했으며 적용 성공, Budget $45·80/100% ACTUAL 알림과 이메일 구독 승인 1개를 AWS 조회로 확인했다. 비용 초과 알림 자체의 전달 시험은 아직 하지 않았다.

EIP 속성 조회 권한 수정과 실제 할당 확인 후 EIP의 tainted 표시를 해제했다. 재검토한 복구 plan(생성 9개·변경/삭제 0)을 적용해 NAT와 private 라우팅을 생성했지만, S3 Gateway Endpoint 생성 후 ec2:DescribePrefixLists 조회 권한 누락으로 중단됐다. 현재 state에는 VPC 자원 15개가 있으며 S3 Endpoint 1개만 tainted다. EKS·워커는 아직 생성되지 않았다. OrderPageServicePlanRead에 해당 조회 Action 하나만 추가한 수정본은 AWS ValidatePolicy findings 0건이며 서울 제한을 유지한다. 콘솔 수정 후 실제 Endpoint 상태를 확인하고 새 복구 plan을 검토해야 한다. provider 5.100.0의 Endpoint·EKS·IAM Role·로그 그룹 주요 Read 경로를 확인했으나 전체 배포 성공을 보장하는 검증은 아니다.

[실제 적용 근거](security-evidence/deployment-bootstrap-2026-12-02.json). SNS mock 검사 5개, IAM·정책 통합 회귀 검사 22개가 통과했다. 이 실패는 plan/모의 검사 통과가 실제 provider API 호출 성공을 보장하지 않음을 보여 준다.

정리 완료 시한은 보수적으로 첫 Budget apply(12월 2일 13:46 KST)부터 계산해 **12월 4일 13:46 KST**다. 40시간 시점인 12월 4일 05:46부터는 새 실험을 멈추고 정리를 진행한다. 자동 종료는 없다. 실제 EIP가 남아 있어 서비스가 미완성이어도 비용이 완전히 0은 아니다.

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
