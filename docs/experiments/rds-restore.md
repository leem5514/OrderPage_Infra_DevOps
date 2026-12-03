# RDS 격리 PITR 복원 검증 — 2026-12-03 KST

- 원본: `orderpage-dev-mariadb` (서비스 변경 없음). 복원 대상: `orderpage-restore-test-20261203`.
- 원본 기준 읽기: 21:24:40 KST, 상품 ID 2 해시·재고 41 및 상품 총 1,002건.
- RDS `InstanceCreateTime`: 22:12:32.909 KST. `Available` 최초 관측: 22:23:22.516 KST. 복원 DB에서 TLS로 SQL 읽기 성공: 22:23:43.099 KST.
- **측정 RTO 대용치**: RDS 인스턴스 생성 시각부터 SQL 읽기 성공까지 **670.2초 (11분 10초)**. 콘솔 복원 버튼 클릭 시각은 별도로 확보하지 못했으므로 실제 사용자가 겪는 전체 RTO는 이보다 길 수 있다.
- 복원 DB의 상품 ID 2 해시·재고 및 전체 상품 수가 원본 기준과 일치했다. `source.json`·`restored.json`에 비밀값과 상품명 없이 결과 저장.
- **RPO 미측정**: 복원 시점 직전의 고유 쓰기 마커와 실제 선택된 복원 시각을 확보하지 않았다. 기준 데이터가 복구된 것만 확인했으며, 데이터 손실이 0이었다고 일반화하지 않는다.
- 임시 SQL 조회 Job은 양쪽 모두 삭제했다. 새 RDS 인스턴스는 관리자 계정의 콘솔에서 삭제했고 `aws rds wait db-instance-deleted` 통과를 확인했다. 원본 RDS는 `available` 상태다.
- 자동 백업 보존이 1일로 생성됐다. 현재 배포 역할에는 `DescribeDBSnapshots` 및 `DescribeDBInstanceAutomatedBackups` 권한이 없다. 관리자 콘솔 캡처로 테스트 DB의 **보존된 자동 백업 1개**와 수동 `orderpage-restore-test-20261203-snapshot` **1개**가 남아 있음을 확인했다. 사용자가 이후 보존 백업·수동 및 관련 시스템 스냅샷 삭제 완료를 보고했다. API로 잔여 백업 0개를 독립 검증하지는 못했다.
- 정리 후 원본 `orderpage-dev-mariadb` 상태는 AWS CLI에서 다시 `available` 확인.


## 증거 보관 범위

이 문서는 당시 실험 기록에서 옮긴 결과 보고서다. 본문에 언급한 JSON·로그·상대 경로는 로컬 원본의 식별 정보이며 저장소에서 내려받을 수 있는 첨부 파일이 아니다. 스크린샷은 아직 공개 보고서에 첨부하지 않았다. 단일 실험의 관측값이며 운영 SLO 보장으로 해석하지 않는다.
