# 주문 요청과 배포 경로

[문서 목록](../README.md) · [구축 기록](history.md) · [실험 결과](results.md)

## 요청이 처리되는 경로

![네트워크 구성](orderpage-devops-architecture.png)

Vercel에서 Vue 정적 파일을 내려받은 브라우저가 HTTPS로 ALB에 직접 요청했다. AWS Load Balancer Controller가 Ingress와 Service 설정을 읽고 대상 그룹에 Pod IP를 등록했다. ALB는 8080 포트로 요청을 보냈다. 애플리케이션이 요청을 받기 전에 발생한 오류까지 추적하려고 ALB와 Spring의 5xx를 따로 수집했다.

주문 데이터는 MariaDB에 저장했다. Redis와 RabbitMQ는 각각 ElastiCache와 Amazon MQ로 운영했다. 상품 이미지 업로드는 백엔드 서비스 계정에 IRSA로 권한을 부여했다. DB 연결에는 RDS CA를 적용했다.

## 인프라와 접근 권한

Terraform 상태를 보관하는 S3 버킷을 서비스 환경과 별도로 만들었다. 클러스터를 만든 뒤 확정되는 OIDC 발급자 정보를 신뢰 정책에 반영했다. 초기 구성 권한과 서비스 배포 권한을 분리하고, 워크로드 역할별로 허용할 작업을 제한했다.

- [원격 상태](../terraform/bootstrap/remote-state/README.md)와 [서비스 구성](../terraform/envs/dev/README.md)
- [위임 정책](../iam/deploy-delegation/README.md)과 [워크로드 권한 경계](../iam/workload-boundaries/README.md)
- [단가 자료](restart/pricing-evidence/README.md)와 [배포 전 검사 자료](restart/security-evidence/README.md)

## 빌드와 운영 반영

![배포와 관측 흐름](orderpage-delivery-observability.png)

Jenkins는 EC2 에이전트에서 이미지를 빌드해 ECR에 올렸다. 비공개 환경 저장소의 PR에서 이미지 digest를 검토한 뒤 병합했다. Argo CD는 수동으로 동기화했다. 이 방식으로 빌드 성공, 변경 승인, 실제 Pod 준비 시점을 구분할 수 있었다.

프런트엔드는 Jenkins에서 검증한 정적 파일을 Vercel REST API로 배포했다. API 주소는 빌드 때 번들에 들어가므로 주소를 바꾸면 다시 빌드해야 한다.

Prometheus로 두 Pod의 요청과 지연을 수집하고 Grafana에서 가용 복제본 수와 함께 확인했다. CloudWatch 경보는 SNS 이메일로, Alertmanager 그룹화 실험은 내부 웹훅으로 수신했다.
