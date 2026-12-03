# Argo CD PR-gated GitOps exercise, 2026-12-03 UTC

Purpose: test the CD portion of a reviewed release and show drift detection/reconciliation. This run did not trigger Jenkins CI or change the backend image.

## Reviewed promotion

- Private Env PR #5 changed only a backend Pod template release annotation. Render and secret-pattern check passed.
- Merged 08:28:22 UTC. Argo first observed OutOfSync at 08:28:44 UTC (a sampled observation, not an exact event timestamp).
- Manual sync requested 08:28:59 UTC. First sampled Synced/Healthy with two updated/ready Pods at 08:30:37 UTC.
- PR merge to first sampled Healthy: about 2m15s. Sync request to Healthy: about 1m38s.
- During the promotion, 4m at 2 RPS: 480/480 public product-list requests returned HTTP 200; 0 failed checks, 0 dropped iterations, p95 33.49ms. Raw k6 data is in `../ci-cd/after/run-3-20261203T082800Z/`.

## Live drift and repair

- Git declared replicas=2. Live Deployment was briefly scaled to 3 at 08:33:02 UTC.
- Argo first sampled OutOfSync at 08:33:26 UTC, about 24s later. With automated sync enabled=false, it stayed at 3/3 Ready and the public product-list API returned 200.
- Manual sync requested 08:34:23 UTC. First sampled Synced/Healthy at 2/2 Ready was 08:34:45 UTC, about 22s later.

## Git-based rollback of experiment marker

- Private Env PR #6 removed only the temporary annotation; merged 08:36:39 UTC.
- Manual sync requested 08:36:56 UTC. First sampled Synced/Healthy at 2/2 Ready with the annotation removed was 08:38:22 UTC.
- Final public API returned 200 with 1,000 marked test products; both backend Pods Running with 0 restarts.

These are single-run observations, not an availability guarantee or a controlled manual-vs-GitOps improvement rate. PR #5/#6 changed only configuration metadata and exercised same-image rolling replacement. Automated sync/self-heal was not tested because the current approval-gated environment keeps it disabled. Direct live drift is an intentionally unapproved change for the experiment; it was repaired and no permanent replica change remains.


## 증거 보관 범위

이 문서는 당시 실험 기록에서 옮긴 결과 보고서다. 본문에 언급한 JSON·로그·상대 경로는 로컬 원본의 식별 정보이며 저장소에서 내려받을 수 있는 첨부 파일이 아니다. 스크린샷은 아직 공개 보고서에 첨부하지 않았다. 단일 실험의 관측값이며 운영 SLO 보장으로 해석하지 않는다.
