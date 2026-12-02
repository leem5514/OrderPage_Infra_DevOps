# Argo CD

공식 chart 10.14.0에 app v3.6.3을 명시해 설치했다. 기존 v3.6.1의 후속 보안 수정 7건을 반영한다.
values.dev.yaml은 비HA/ClusterIP, ApplicationSet replicas=0, Dex/Notifications 비활성이다.
AppProject는 비공개 OrderPage_Env_DevOps 저장소와 orderpage namespace의 기본 리소스만 허용한다.
Application은 main의 gitops/environments/dev를 읽고 최초 자동 동기화는 꺼져 있다.

실제 AWS 식별자와 내부 주소는 비공개 환경 저장소에서 관리한다. Argo CD는 해당 저장소만 읽는 deploy key를 사용하며 키는 Kubernetes Secret에 저장한다. 비밀번호·JWT·관리자 이메일은 환경 저장소에도 넣지 않는다.

환경 저장소는 k8s/base 사본과 gitops/environments/dev overlay를 갖는다. 공개 Infra의 base 변경은 자동 반영되지 않으므로 환경 저장소에서 별도로 검토해야 한다. Jenkins의 기존 공개 Infra 배포 PR 경로는 아직 비공개 저장소에 맞게 전환하지 않았다. 전환 전 CREATE_DEPLOYMENT_PR=true로 실행하지 않는다.

최초 수동 sync를 실행했으며 자동 동기화는 아직 꺼져 있다. 최신 검증 결과는 [통합 점검표](../docs/restart/checks.md)를 따른다.
Secret은 Git에서 관리하지 않는다. UI는 port-forward로만 접속한다.
설치·최초 적용·복구 및 측정 절차는 [CI/CD 진행서](../docs/restart/guides/jenkins-argocd.md)를 따른다.
