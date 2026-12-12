# GitOps 환경 관리

공개 저장소에는 기본 매니페스트를 두고 계정별 설정은 비공개 환경 저장소에서 관리했다. Jenkins는 이미지 digest와 release.json 변경을 PR로 올렸다. 병합 후 Argo CD에서 수동으로 동기화하고 Ready 수와 서비스 응답을 확인했다.

[배포와 복구 결과](../docs/results.md)
