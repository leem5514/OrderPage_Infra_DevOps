# Prometheus와 Metrics Server

`values.dev.yaml`은 EKS 내부의 Prometheus Operator, Prometheus, Grafana, kube-state-metrics, node-exporter를 설치할 때 사용한다. `backend-servicemonitor.yaml`은 `orderpage` Service의 `/actuator/prometheus`를 발견한다. `metrics-server-values.dev.yaml`은 별도 Metrics API를 설치해 HPA의 CPU 지표를 제공한다.

두 Pod의 수집 상태는 up 지표로 확인했다. [부하 및 장애 관측 결과](../../docs/results.md)
