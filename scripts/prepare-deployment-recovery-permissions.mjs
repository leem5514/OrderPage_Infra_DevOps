import {validateAccount} from './deploy-identity-scope.mjs';
import {renderDataServicePermissions} from './prepare-data-service-permissions.mjs';

// 실제 생성한 Launch Template·private subnet·cluster SG를 조회한 뒤 전달한다.
// 계정별 결과는 .local에만 저장하며 이 함수는 AWS 권한을 변경하지 않는다.
export function renderDeploymentRecovery({accountId,launchTemplateId,privateSubnetIds,clusterSecurityGroupId}) {
  validateAccount(accountId);
  if(!/^lt-[a-f0-9]{17}$/.test(launchTemplateId)||!/^sg-[a-f0-9]{17}$/.test(clusterSecurityGroupId)||!Array.isArray(privateSubnetIds)||privateSubnetIds.length!==2||new Set(privateSubnetIds).size!==2||privateSubnetIds.some(x=>!/^subnet-[a-f0-9]{17}$/.test(x)))throw Error('검증한 실제 네트워크 식별자가 필요합니다.');
  const arn=s=>`arn:aws:ec2:ap-northeast-2:${accountId}:${s}`;
  const template=arn('launch-template/'+launchTemplateId);
  const common={'aws:RequestedRegion':'ap-northeast-2','aws:PrincipalAccount':accountId,'ec2:LaunchTemplate':template};
  const allow=(Sid,Resource,extra={})=>({Sid,Effect:'Allow',Action:'ec2:RunInstances',Resource,Condition:{...extra,StringEquals:{...common,...extra.StringEquals}}});
  const statements=[
    // EKS 사전 실행 검사의 context에는 request tags나 instance profile이 없다.
    allow('RunBoundEksWorker',[arn('instance/*')],{StringEquals:{'ec2:InstanceType':'m6i.large','ec2:MetadataHttpTokens':'required','ec2:Tenancy':'default'}}),
    allow('BoundEksRootVolume',[arn('volume/*')],{StringEquals:{'ec2:VolumeType':'gp3'},Bool:{'ec2:Encrypted':'true'},NumericLessThanEquals:{'ec2:VolumeSize':'20'}}),
    allow('BoundEksPrivateInterface',[arn('network-interface/*')],{BoolIfExists:{'ec2:AssociatePublicIpAddress':'false'}}),
    // AMI는 EKS가 선정한다. 여기서는 실제 template ARN과 지정 네트워크에 묶는다.
    allow('BoundEksLaunchDependencies',[template,...privateSubnetIds.map(id=>arn('subnet/'+id)),arn('security-group/'+clusterSecurityGroupId),'arn:aws:ec2:ap-northeast-2::image/*'])
  ];
  const redis=JSON.parse(renderDataServicePermissions(accountId)['OrderPageRedisLifecycle.json']).Statement.find(s=>s.Sid==='CreateSmallEncryptedRedis');
  redis.Sid='CreateRedisWithOmittedFalseMultiAz';
  // provider 5.100.0 GetOk는 false인 MultiAZEnabled를 요청에서 생략한다.
  // 생략은 허용하되 true는 허용하지 않는다. TLS/Auth/암호화·micro 제한은 유지한다.
  delete redis.Condition.Bool['elasticache:MultiAZEnabled'];
  redis.Condition.BoolIfExists={'elasticache:MultiAZEnabled':'false'};
  statements.push(redis);
  const policy={Version:'2012-10-17',Statement:statements};
  if(JSON.stringify(policy).length>6144)throw Error('IAM 정책 크기 초과');
  return policy;
}
