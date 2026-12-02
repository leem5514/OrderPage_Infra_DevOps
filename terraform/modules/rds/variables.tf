variable "identifier" {
  description = "실습 리소스 이름."
  type        = string
}
variable "vpc_id" {
  description = "보안 그룹을 생성할 VPC."
  type        = string
}
variable "subnet_ids" {
  description = "private subnet ID 목록."
  type        = list(string)
}
variable "allowed_security_group_id" {
  description = "접속을 허용할 EKS Node 보안 그룹. CIDR 허용은 지원하지 않는다."
  type        = string
  validation {
    condition     = can(regex("^sg-[0-9a-f]+$", var.allowed_security_group_id))
    error_message = "허용 출발지는 유효한 보안 그룹 ID여야 합니다."
  }
}
variable "tags" {
  description = "공통 태그."
  type        = map(string)
  default     = {}
}
variable "engine_version" {
  description = "서울에서 사용 가능한 MariaDB 10.11의 정확한 patch 버전."
  type        = string
  validation {
    condition     = can(regex("^10\\.11\\.[0-9]+$", var.engine_version))
    error_message = "RDS API에서 확인한 MariaDB 10.11.x patch 버전을 명시해야 합니다."
  }
}
variable "master_password" {
  description = "초기 DB 관리자 비밀번호. sensitive라도 state에는 저장된다."
  type        = string
  sensitive   = true
  nullable    = false
  validation {
    # MariaDB CreateDBInstance의 비밀번호 상한은 41자다.
    condition     = can(regex("^[A-Za-z0-9]{32,41}$", var.master_password)) && try(length(distinct(split("", var.master_password))) >= 4, false)
    error_message = "MariaDB 인증값은 서로 다른 문자 4개 이상을 포함한 영문/숫자 32~41자로 외부에서 주입해야 합니다."
  }
}
