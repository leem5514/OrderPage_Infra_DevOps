# 운영 지표와 경보

[CloudWatch](../terraform/modules/operations-monitoring/README.md) 경보 10개를 적용했다. RDS·Redis·MQ 6개, Jenkins 1개, ALB 3개로 구성했다. RDS 식별자를 수정한 뒤 경보 세 개가 OK로 돌아왔고 이메일을 수신했다.

[Prometheus](prometheus/README.md) · [Grafana](grafana/README.md) · [그룹화와 억제](prometheus/alerting.md) · [실험 결과](../docs/results.md)
