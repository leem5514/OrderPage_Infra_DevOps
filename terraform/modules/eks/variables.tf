variable "cluster_name" {
  type = string
}
variable "kubernetes_version" {
  description = "배포 직전에 표준 지원 상태를 확인한 명시적 버전."
  type        = string
  validation {
    condition     = can(regex("^1\\.[0-9]+$", var.kubernetes_version))
    error_message = "Kubernetes minor version을 명시해야 합니다."
  }
}
variable "cluster_subnet_ids" {
  type = list(string)
}
variable "node_subnet_ids" {
  type = list(string)
}
variable "public_access_cidrs" {
  type = list(string)
  validation {
    condition = length(var.public_access_cidrs) > 0 && alltrue([
      for cidr in var.public_access_cidrs :
      can(cidrnetmask(cidr)) && can(regex("/32$", cidr))
    ])
    error_message = "운영자 IPv4 /32만 허용합니다. 0.0.0.0/0은 사용할 수 없습니다."
  }
}
variable "admin_principal_arn" {
  type = string
  validation {
    condition     = can(regex("^arn:aws:iam::[0-9]{12}:role/.+$", var.admin_principal_arn))
    error_message = "IAM Role ARN이 필요합니다. root/user/STS 세션 ARN은 허용하지 않습니다."
  }
}
variable "addon_versions" {
  description = "빈 맵이면 EKS 기본 self-managed 구성을 유지한다. 관리형 전환 시 세 버전을 모두 지정한다."
  type        = map(string)
  default     = {}
  nullable    = false
  validation {
    condition = (
      length(var.addon_versions) == 0 || (toset(keys(var.addon_versions)) == toset(["vpc-cni", "coredns", "kube-proxy"]) &&
      alltrue([for version in values(var.addon_versions) : can(regex("^v[0-9]+\\.[0-9]+\\.[0-9]+-eksbuild\\.[0-9]+$", version))]))
    )
    error_message = "기본 구성 유지에는 빈 맵, 관리형 전환에는 add-on 3개의 호환 버전(vX.Y.Z-eksbuild.N)이 필요합니다."
  }
}
variable "tags" {
  type    = map(string)
  default = {}
}

variable "cluster_permissions_boundary_arn" {
  description = "관리자 소유 cluster 권한 상한 정책 ARN. 권한 부여 정책과 별개다."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^arn:aws:iam::[0-9]{12}:policy/orderpage-dev-boundary-cluster$", var.cluster_permissions_boundary_arn))
    error_message = "해당 역할용 orderpage-dev-boundary-cluster 정책 ARN이 필요합니다."
  }
}

variable "node_permissions_boundary_arn" {
  description = "관리자 소유 node 권한 상한 정책 ARN. 권한 부여 정책과 별개다."
  type        = string
  nullable    = false
  validation {
    condition     = can(regex("^arn:aws:iam::[0-9]{12}:policy/orderpage-dev-boundary-node$", var.node_permissions_boundary_arn))
    error_message = "해당 역할용 orderpage-dev-boundary-node 정책 ARN이 필요합니다."
  }
}
