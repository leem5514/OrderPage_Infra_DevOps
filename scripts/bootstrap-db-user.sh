#!/usr/bin/env bash
# 일회성 EKS Job 전용. 관리자 암호는 Secret volume, 임시 client 설정은 메모리 volume에만 둔다.
# 기존 앱 사용자가 있으면 비밀번호를 바꾸지 않고 기존 인증이 일치하는지 검증한다.
set -euo pipefail
set +x
umask 077
trap 'rm -f /scratch/admin.cnf /scratch/app.cnf' EXIT
admin_password=$(cat /credentials/admin_password)
app_password=$(cat /credentials/app_password)
[[ "$admin_password" =~ ^[A-Za-z0-9]{32,64}$ && "$app_password" =~ ^[A-Za-z0-9]{32,64}$ ]] || exit 1
[[ "$DB_HOST" =~ ^[a-z0-9.-]+\.ap-northeast-2\.rds\.amazonaws\.com$ ]] || exit 1
write_config() {
  printf '[client]\nhost=%s\nport=3306\nuser=%s\npassword=%s\nssl-ca=/ca/rds.pem\nssl-verify-server-cert\nconnect-timeout=15\n' "$DB_HOST" "$1" "$2" > "$3"
}
write_config orderadmin "$admin_password" /scratch/admin.cnf
write_config orderpage_app "$app_password" /scratch/app.cnf
# SQL을 로그에 남기지 않고 ordersystem 내부 DDL/DML만 허용한다. GRANT OPTION은 부여하지 않는다.
if ! mariadb --defaults-file=/scratch/admin.cnf --batch >/dev/null 2>&1 <<SQL
CREATE USER IF NOT EXISTS 'orderpage_app'@'%' IDENTIFIED BY '$app_password' REQUIRE SSL;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON ordersystem.* TO 'orderpage_app'@'%';
SQL
then echo DB_BOOTSTRAP_FAILED; exit 1; fi
unset admin_password app_password
if ! mariadb --defaults-file=/scratch/app.cnf --database=ordersystem --batch --execute='SELECT 1' >/dev/null 2>&1; then
  echo DB_APP_TLS_LOGIN_FAILED; exit 1
fi
echo DB_APP_TLS_LOGIN_OK
