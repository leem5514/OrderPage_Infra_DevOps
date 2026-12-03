# Grafana

`orderpage-dashboard.yaml`은 Git으로 관리하는 8개 패널의 ConfigMap이다. API RPS·5xx/s·p95·5xx 비율, Pod CPU·메모리, 가용 Replica, 이미지 가져오기 또는 재시작 반복에 실패한 백엔드 Pod 수를 보여준다. 5xx 비율은 요청이 초당 1건을 넘을 때만 표시한다. 차트 설치 후 적용하며 UI는 ClusterIP와 localhost port-forward로만 접근한다.

실측 시계열이 없는 패널은 성능 0으로 해석하지 않는다. [검증 순서와 한계](../../docs/restart/guides/prometheus-grafana.md)를 참고한다.
