# Failed GitOps release and recovery drill, 2026-12-03 UTC

Purpose: exercise a reviewed PR, intentionally failed new backend image, continued service from old Pods, and a Git-based rollback PR. This is a dev-only single run; Jenkins CI was not triggered in this drill.

## Baseline and injection

- Before: Argo Synced/Healthy, automated sync disabled, backend 2/2 Ready on the known-good image, RollingUpdate maxUnavailable=0 and maxSurge=1.
- Private Env PR #7 changed only the image digest to a nonexistent all-zero digest. Kustomize render and one-line diff review passed; PR merged at 08:45:10 UTC.
- Manual sync requested at 08:45:36.532 UTC. At 08:46:02.114 UTC, one new Pod was observed in ImagePullBackOff; both old-image Pods were Ready.
- Argo sync operation was `Succeeded` while application Health was `Progressing`. Therefore sync completion alone was not a release-success signal.

## Recovery

- Private Env PR #8 restored only the known-good digest. The PR merged at 08:48:06 UTC and manual sync was requested at 08:48:26.647 UTC.
- First sampled Synced/Healthy with two updated/ready good-image Pods and no active bad-image Pod: 08:48:53.816 UTC.
- Observed failed Pod to observed recovery: about 2m52s. Recovery PR merge to observed Healthy: about 48s; recovery sync request to observed Healthy: about 27s. These include sampling delay and are not exact controller event durations.

## Public API availability

- k6 ran from 08:44:48.924 to 08:51:49.271 UTC at 2 RPS against the HTTPS product-list route (1,000 marked test products in the DB).
- Result: 841/841 HTTP 200 checks, 0 HTTP 5xx, 0 transport failures, 0 dropped iterations, p95 25.30ms, k6 exit 0.
- Raw k6 summary, samples, and metadata: `../ci-cd/after/run-4-20261203T084448Z/`.
- Final: Argo Synced/Healthy, automated sync still disabled, backend 2/2 Ready, no active bad-image Pod, zero Pod restarts, public API 200.

Limitations: one controlled read-only workload at 2 RPS; no simultaneous checkout, purchase, or payment. This proves availability only for sampled product-list requests in this run. The bad image failed at pull time, so it did not test a running application that later fails readiness. Kubernetes did not automatically roll back; recovery required the reviewed Git PR and manual Argo sync. Do not treat `operation.phase=Succeeded` as equivalent to `status.health=Healthy`.


## 증거 보관 범위

이 문서는 당시 실험 기록에서 옮긴 결과 보고서다. 본문에 언급한 JSON·로그·상대 경로는 로컬 원본의 식별 정보이며 저장소에서 내려받을 수 있는 첨부 파일이 아니다. 스크린샷은 아직 공개 보고서에 첨부하지 않았다. 단일 실험의 관측값이며 운영 SLO 보장으로 해석하지 않는다.
