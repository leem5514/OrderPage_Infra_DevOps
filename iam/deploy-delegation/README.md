# 배포 Role의 IAM·EKS 접근 관리 권한 검토본

이 묶음은 IAM 위임 부분의 검토본이며 서비스 apply에 필요한 전체 정책이 아니다. 일부 Allow만 먼저 연결하면 함께 검토한 Deny 보호 조건이 빠진다.

생성: `node scripts/prepare-deploy-delegation.mjs <12자리 계정 ID>`

결과는 Git 제외 경로 `.local/iam-deploy-foundation-review`에 들여쓴 JSON 6개와 manifest로 저장한다. 이 단계는 OIDC 변경을 전부 거부한다. 기존 PR #24의 `.local/iam-deploy-delegation-review` 결과는 덮어쓰지 않는다. 계정 ID를 소스에 직접 넣거나 결과를 Git에 추가하지 않는다.

EKS 생성 후에는 `node scripts/prepare-deploy-delegation.mjs <12자리 계정 ID> --bind-oidc`를 사용한다. `orderpage-deploy`의 STS와 서울 `orderpage-dev`를 조회하고 계정·Role·ACTIVE 상태를 확인한 뒤 실제 issuer 하나에 묶은 결과를 `.local/iam-deploy-oidc-bound-review`에 만든다. 이 명령도 AWS 정책 생성/연결이나 apply는 하지 않는다. 조회 실패 시 파일을 만들지 않으며 두 출력 폴더 모두 덮어쓰기를 거부한다.

| 파일 | 책임 |
|---|---|
| `OrderPageWorkloadRoleLifecycle.json` | 지정 Role 5개 생성·갱신·삭제 및 역할별 상한 요구 |
| `OrderPageWorkloadRolePermissions.json` | 승인한 관리형 정책 연결, 두 Role의 inline 정책, 3개 Role의 PassRole |
| `OrderPageWorkloadIamResources.json` | Controller 정책 하나, Jenkins instance profile 하나, 연결 단계에서만 정확한 OIDC 공급자 하나 관리 |
| `OrderPageDeploymentGuardrails.json` | 경계 제거·보호 정책 변경·실행자 수정·잘못된 PassRole 등의 명시적 거부 |
| `OrderPageEksAccessManagement.json` | 지정 운영자 하나의 Access Entry와 관리자 정책 연결·해제 |
| `OrderPageServiceLinkedRoleCreation.json` | AWS 서비스 연결 Role 7개의 생성·조회·생성 의존 권한, 공유 Role 삭제 거부 |

[서비스 권한 참조](authorization-reference.json)

Allow와 Deny 정책을 함께 검토했다.
