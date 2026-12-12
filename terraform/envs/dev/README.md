# Dev 기반 구성

현재 root는 **VPC + ECR + EKS/OIDC + RDS/Redis/MQ + ACM/IRSA/상품 이미지 S3**를 연결한다.
ALB는 이후 Controller가 Ingress를 보고 생성한다. 선택 모듈 Jenkins EC2(enable_jenkins=false 기본)도 연결했다.
실험 환경에서 Jenkins, Argo CD와 Prometheus, Grafana를 운영했다. CloudWatch와 SNS를 연결해 API 경보를 확인했다.

## 자격증명 없이 검사

저장소 루트에서 Terraform >= 1.11을 사용한다. 최초 init은 provider 다운로드에 네트워크가 필요하다.

```powershell
terraform fmt -check -recursive terraform
terraform -chdir=terraform/envs/dev init -backend=false -input=false -lockfile=readonly
terraform -chdir=terraform/envs/dev validate
terraform -chdir=terraform/envs/dev test
```

test는 mock provider를 사용하며 AWS API를 호출하지 않는다. 일부 정책 검사는 mock apply로 평가한다.
이 결과가 실제 AWS 호환성/권한/Node 기동 성공을 의미하지는 않는다.

## 실제 AWS plan 전 준비

1. 전용 실습 AWS 계정/프로필, 배포 권한 및 assume 가능한 운영자 Role을 확인한다.
2. `terraform.tfvars.example`을 복사하고 /32 공인 IP와 Role ARN을 채운다.
3. 서울 EKS 1.35, MariaDB 10.11.x patch와 데이터 서비스 타입/버전을 조회해 고정한다. RDS 관리자 암호는 난수 영문/숫자 32~41자, Redis/MQ는 서로 다른 32~64자로 보호된 입력을 사용한다.
4. 별도 S3 bootstrap을 검토·생성하고 `backend.hcl.example`의 실제 bucket을 채운다.
5. `terraform init -reconfigure -backend-config=backend.hcl`로 원격 state를 연결한다.
6. `terraform plan -input=false -out=foundation.tfplan` 결과, 비용/종료 시각과 생성 범위를 확인한 후 적용한다.

읽기 전용 조회 예시:

```powershell
aws sts get-caller-identity
aws eks describe-cluster-versions --region ap-northeast-2 --cluster-versions 1.35
aws eks describe-addon-versions --region ap-northeast-2 --kubernetes-version 1.35 --addon-name vpc-cni
aws eks describe-addon-versions --region ap-northeast-2 --kubernetes-version 1.35 --addon-name coredns
aws eks describe-addon-versions --region ap-northeast-2 --kubernetes-version 1.35 --addon-name kube-proxy
aws rds describe-db-engine-versions --region ap-northeast-2 --engine mariadb --query "DBEngineVersions[?starts_with(EngineVersion, '10.11.')].[EngineVersion,DBParameterGroupFamily]"
aws elasticache describe-cache-engine-versions --region ap-northeast-2 --engine redis --engine-version 7.1
aws mq describe-broker-instance-options --region ap-northeast-2 --engine-type RabbitMQ --host-instance-type mq.m7g.medium
```

예시의 IP/계정은 문서용이다. 기본 eks_addon_versions={}는 self-managed 구성을 유지한다. 관리형 전환을 선택할 때만 위 조회로 세 호환 버전을 모두 지정한다. 기존 관리형 자원이 있다면 빈 맵 변경 전 삭제 계획을 별도 검토한다. 복사만으로 배포가 준비되지 않는다.
state/plan/tfvars에는 계정 정보와 민감 값이 포함될 수 있으므로 Git에 올리지 않는다.

[적용 중 발생한 문제와 해결 과정](../../../docs/history.md)
