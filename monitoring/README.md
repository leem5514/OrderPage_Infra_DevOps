# 운영 모니터링

현재 AWS 기본 관측은 [Terraform 모듈](../terraform/modules/operations-monitoring/README.md)에서 관리한다.
RDS/Redis/MQ 6개 경보, 옵션 Jenkins 1개/ALB 3개, SNS 이메일, Dashboard와 선택 Budget을 구성했다.
AWS 경보 10개(RDS·Redis·MQ 6개, Jenkins 1개, ALB 3개)를 적용했다. RDS 알람의 조회 식별자를 수정해 3개 모두 OK로 회복했으며 SNS 정상 복구 이메일 수신을 확인했다. ALB 정상 대상 수는 2로 수집된다. 실제 장애 감지·비용 조회 검증은 후속이며 최신 상태는 [통합 점검표](../docs/restart/checks.md)를 따른다.

- [파일 역할·적용 순서·장애 비교·비용과 미검증 범위](../docs/restart/guides/cloudwatch-cost-monitoring.md)
- cost-settings.example.json: Cost Explorer 조회 입력 예시. 실제 값은 .local에 복사한다.
- [Prometheus·Grafana·Metrics Server 구성과 실험 원본 내보내기](../docs/restart/guides/prometheus-grafana.md): 실제 설치와 백엔드·노드 수집을 확인했다. 대시보드는 localhost 포트포워딩으로 접근한다.

관리형 서비스 경보는 CloudWatch, Kubernetes/애플리케이션 지표는 Prometheus가 담당한다.

실제 수집 전 점검과 다섯 비교 실험의 원본 목록은 [실험 자료](../docs/restart/guides/experiment-plan-review.md)를 따른다.
