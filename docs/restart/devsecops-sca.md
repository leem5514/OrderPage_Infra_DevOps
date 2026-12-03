# DevSecOps 1: CI 의존성 검사

2026-12-03 기준 npm 잠금 파일을 검사했다. Jenkins 프런트엔드 Job은 토큰을 주입하기 전에 `npm audit` 결과를 보관한다.

| 범위 | low | moderate | high | critical | 합계 | CI 처리 |
|---|---:|---:|---:|---:|---:|---|
| 프런트엔드 런타임 (`--omit=dev`) | 0 | 0 | 0 | 0 | 0 | high/critical 발견 시 배포 전 실패 |
| 프런트엔드 전체 (빌드 도구 포함) | 1 | 10 | 9 | 2 | 22 | 보고서 보관 및 별도 조치 |
| Infra 루트 전체 | 0 | 0 | 0 | 0 | 0 | 기준선 확인 |

검사 단계의 산출물은 `frontend-audit-production.json`, `frontend-audit-all.json`, `frontend-audit-summary.json`이다. 검사 API 오류·잘못된 JSON도 빌드 실패로 처리한다. high 런타임 취약점을 주입한 게이트 테스트는 실패, 빌드 도구 발견만 있을 때는 통과함을 확인했다.

전체 22건은 브라우저에 배포되는 런타임 의존성 22건을 뜻하지 않는다. 그러나 Vue CLI 기반 빌드·개발 도구의 위험을 무시한다는 뜻도 아니다. `cross-spawn`, `websocket-driver`가 critical로 집계됐다. npm의 자동 수정안 일부는 Vue CLI 버전의 큰 변경을 요구하므로 `npm audit fix --force`를 자동 실행하지 않는다. 다음 작업은 Vue CLI 전환 또는 해당 도구의 안전한 교체와 빌드·배포 검증이다.

이 검사는 npm 레지스트리의 공개 권고와 잠금 파일을 비교한다. Java/Maven, 컨테이너 OS·JRE, Terraform 설정, Git 비밀값, 실제 공격 가능성은 별도 검사 범위다. 0건은 안전성의 보증이 아니다.
