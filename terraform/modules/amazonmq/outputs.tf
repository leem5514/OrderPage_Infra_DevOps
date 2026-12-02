locals {
  # AWS 목록에는 HTTPS 주소가 먼저 올 수 있다. 배열 순서 대신 AMQPS 프로토콜로 선택한다.
  amqps_endpoint = one([for endpoint in aws_mq_broker.this.instances[0].endpoints : endpoint if startswith(endpoint, "amqps://")])
}
output "broker_id" {
  value = aws_mq_broker.this.id
}
output "broker_arn" {
  value = aws_mq_broker.this.arn
}
output "amqps_endpoint" {
  value = local.amqps_endpoint
  precondition {
    condition     = can(regex("^amqps://[a-z0-9.-]+:5671$", local.amqps_endpoint))
    error_message = "5671 TLS AMQPS 주소가 필요합니다. HTTPS 주소나 다른 포트를 자동 사용하지 않습니다."
  }
}
output "rabbitmq_host" {
  value = trimsuffix(trimprefix(local.amqps_endpoint, "amqps://"), ":5671")
}
output "rabbitmq_port" {
  value = 5671
}
output "security_group_id" {
  value = aws_security_group.this.id
}
output "broker_name" {
  description = "CloudWatch Broker dimension은 이름이다."
  value       = aws_mq_broker.this.broker_name
}
