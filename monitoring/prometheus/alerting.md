# 알림 분류와 소음 제어

## 범위

CloudWatch → SNS 이메일은 AWS 리소스 경보를 담당한다. 이 구성은 Prometheus → Alertmanager → 내부 webhook 기록기로 Kubernetes/API 경보의 그룹핑·억제·복구 전달을 검증한다. **내부 수신 성공을 이메일이나 온콜 호출 성공으로 표현하지 않는다.** SNS 연결은 특정 Topic에만 Publish 가능한 전용 IAM Role을 준비한 뒤 별도 검증한다.

## 정책

| 조건 | 지속 시간 | 심각도 |
| --- | --- | --- |
| 가용 백엔드 replica 0 | 30초 | critical |
| 이미지 pull / CrashLoop 대기 | 2분 | warning |
| 5분 평균 1 RPS 이상이며 5xx 비율 > 5% | 2분 | warning |

30초 동안 같은 environment/service/severity의 경보를 모으고, 변경 알림은 1분 간격으로 전달한다. 동일 장애 반복 알림은 15분이다. 같은 environment/service에 BackendUnavailable critical이 있으면 warning 알림을 억제한다. 다른 서비스 경보까지 억제하지 않는다. 복구 알림도 보낸다.

임계치는 짧은 실습의 시작값이며 장기 트래픽에 최적화됐다는 의미가 아니다. 1 RPS 미만 오류는 비율 경보에서 제외된다. 외부 가용성 확인과 CloudWatch 경보를 함께 사용하며, 수집 지표 자체가 사라진 경우는 이 3개 규칙의 검증 범위 밖이다.

## 적용 및 확인

1. `alertmanager.yaml`을 적용한다. ClusterIP만 사용하고 노드 추가·공개 Ingress는 만들지 않는다.
2. `backend-alerts.yaml`을 적용한다. release label로 기존 Prometheus가 선택한다.
3. Helm values의 `prometheus.prometheusSpec.alertingEndpoints`를 적용한다. 기존 릴리스에 수동 적용할 때는 동일 내용으로 Prometheus CR의 `spec.alerting.alertmanagers`를 갱신한다.
4. Prometheus `/api/v1/alertmanagers`의 active 대상 1개, `/api/v1/rules`의 규칙 3개 health=ok를 확인한다.

Alertmanager 설정은 `/bin/amtool check-config /etc/alertmanager/alertmanager.yml`로 검사한다. 규칙 검증은 `backend-alerts.yaml`의 `spec`를 `rules.yaml`로 내보내고 `alert-rules.test.yaml`과 함께 `/tests`에 mount하여 현재 Prometheus와 같은 버전의 `promtool test rules /tests/tests.yaml`을 실행한다.

## 실제 라우팅 실험

`kubectl -n observability port-forward svc/orderpage-alertmanager 19093:9093 19098:9098 --address 127.0.0.1`로 연결한다. 저장소 루트에서 `.local/experiments/observability`를 준비한 뒤 `node scripts/test-alert-routing.mjs`를 실행한다. 합성 경보만 전송하며 기존 API/Pod에 장애를 주입하지 않는다.

- 10초짜리 경보: 수신 0건.
- 같은 서비스 warning 2개: firing 알림 1건에 2개 포함.
- critical + 같은 서비스 warning: critical만 전달, warning은 inhibited 상태.
- 종료 후: 서비스 그룹별 resolved 알림 1건씩.
- 짧은 실험 동안 추가 firing 알림 없음. 15분 주기의 장기 반복 발송 자체는 별도 검증해야 한다.

기록기는 최대 500건을 메모리에 보관하며 재시작하면 소실된다. `/events` 응답을 `.local`로 export한 후 재시작한다. Alertmanager 저장소도 emptyDir이므로 재시작 뒤 중복 억제 상태가 유지된다고 보장하지 않는다. 상시 운영 시 저장소·인증된 외부 수신기·수신기 장애 경보가 추가로 필요하다.

## 캡처

Alertmanager의 warning 그룹에 Pod 2개가 묶인 화면, critical과 inhibited warning 상태, 수신 기록의 firing/resolved 시각을 남긴다. Prometheus Alerts 화면에서 규칙별 지속 조건도 함께 캡처한다. 완료 후 합성 경보가 사라진 화면은 장애 발생 중 화면을 대신할 수 없다.

공식 동작 기준: https://prometheus.io/docs/alerting/latest/configuration/
