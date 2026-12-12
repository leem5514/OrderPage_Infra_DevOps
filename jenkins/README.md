# Jenkins 작업 구성

- Jenkinsfile.backend는 Java 21 검사와 이미지 빌드를 수행하고 ECR에 게시한다. CREATE_DEPLOYMENT_PR을 켜면 비공개 환경 저장소에 이미지 변경 PR을 만든다.
- Jenkinsfile.frontend는 의존성 검사, 테스트, lint, 정적 빌드를 수행한다. 배포를 선택하면 Vercel REST API로 정적 파일을 게시한다.
- Jenkinsfile.sca-drill은 합성 보고서로 검사 실패 시 다음 단계가 생략되는지 확인한다.
- Jenkinsfile.infra는 Terraform 형식과 정적 설정, mock 테스트를 검사한다.

[실행 결과](../docs/results.md)
