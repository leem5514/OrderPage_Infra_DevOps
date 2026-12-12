# OrderPage | AWS 인프라와 배포

Spring Boot 주문 API를 서울 리전 EKS에 배포하고 Vue 화면은 Vercel에서 제공했다. 배포 중 주문이 저장되는지, 장애가 어느 지점에서 보이는지, 백업을 실제로 읽을 수 있는지 확인했다. 2026년 12월 4일 실험 환경을 정리했다.

| 문서 | 내용 |
|---|---|
| [구성도와 설계 근거](docs/architecture.md) | 요청 경로, 권한 분리, 이미지 배포와 관측 |
| [구축부터 종료까지](docs/history.md) | 초기 구성, 배포 중 막힌 지점, 복구와 자원 삭제 |
| [실험 조건과 측정 결과](docs/results.md) | 배포, 장애 탐지, 복구, 확장, 보안 |

![주문 서비스의 요청 경로](docs/orderpage-devops-architecture.png)

## 배포 방식을 결정한 결과

같은 이미지로 Pod 두 개를 교체했다. Recreate는 약 54초 만에 끝났지만 조회 361건 중 68건이 실패했다. RollingUpdate는 약 87초가 걸렸고 조회 360건이 모두 성공했다. 주문을 받는 동안 기존 Pod가 계속 요청을 처리하도록 RollingUpdate를 유지했다.

반면 JVM을 직접 종료한 실험에서는 ALB가 502를 7번 반환했다. 배포 중 요청 성공과 갑작스러운 프로세스 종료에 대한 복구를 따로 측정한 이유다.

## 코드 위치

[Terraform](terraform/README.md) · [Jenkins](jenkins/README.md) · [Kubernetes](k8s/README.md) · [Argo CD](argocd/README.md) · [모니터링](monitoring/README.md)

[백엔드](https://github.com/leem5514/OrderPage_BE_DevOps) · [프런트엔드](https://github.com/leem5514/OrderPage_FE_DevOps)
