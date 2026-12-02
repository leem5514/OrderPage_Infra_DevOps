import test from 'node:test';
import assert from 'node:assert/strict';
import {renderDeploymentRecovery} from '../prepare-deployment-recovery-permissions.mjs';
import {evaluate} from './helpers/delegation-policy-evaluator.mjs';
const accountId='123456789012';
const input={accountId,launchTemplateId:'lt-0123456789abcdef0',privateSubnetIds:['subnet-0123456789abcdef0','subnet-0123456789abcdef1'],clusterSecurityGroupId:'sg-0123456789abcdef0'};
const policy=renderDeploymentRecovery(input),arn=s=>`arn:aws:ec2:ap-northeast-2:${accountId}:${s}`;
const context={'aws:RequestedRegion':'ap-northeast-2','aws:PrincipalAccount':accountId,'ec2:LaunchTemplate':arn('launch-template/'+input.launchTemplateId),'ec2:InstanceType':'m6i.large','ec2:MetadataHttpTokens':'required','ec2:Tenancy':'default'};
const run=(resource,c)=>evaluate([policy],{action:'ec2:RunInstances',resource,context:c});
test('EKS 사전검사처럼 태그·profile 없는 요청도 지정 template과 사양일 때만 허용',()=>{
  assert.equal(run(arn('instance/example'),context),'allowed');
  for(const [key,value]of [['ec2:LaunchTemplate',arn('launch-template/lt-fffffffffffffffff')],['ec2:InstanceType','m6i.16xlarge'],['ec2:MetadataHttpTokens','optional'],['aws:RequestedRegion','us-east-1']])assert.equal(run(arn('instance/example'),{...context,[key]:value}),'implicitDeny');
  const noTemplate={...context};delete noTemplate['ec2:LaunchTemplate'];assert.equal(run(arn('instance/example'),noTemplate),'implicitDeny');
});
test('private subnet·SG·암호화 20GiB·공인 IP 제약을 유지',()=>{
  assert.equal(run(arn('subnet/'+input.privateSubnetIds[0]),context),'allowed');
  assert.equal(run(arn('subnet/subnet-fffffffffffffffff'),context),'implicitDeny');
  assert.equal(run(arn('security-group/sg-fffffffffffffffff'),context),'implicitDeny');
  const volume={...context,'ec2:VolumeType':'gp3','ec2:Encrypted':true,'ec2:VolumeSize':20};
  assert.equal(run(arn('volume/example'),volume),'allowed');
  assert.equal(run(arn('volume/example'),{...volume,'ec2:VolumeSize':200}),'implicitDeny');
  assert.equal(run(arn('network-interface/example'),{...context,'ec2:AssociatePublicIpAddress':true}),'implicitDeny');
});
test('Redis MultiAZ 생략과 false만 허용하고 인증·암호화·micro 제한은 유지',()=>{
  const s=policy.Statement.at(-1),c={...s.Condition.StringEquals,...s.Condition.StringEqualsIgnoreCase,...s.Condition.Bool,'elasticache:SnapshotRetentionLimit':1};
  const check=x=>evaluate([policy],{action:'elasticache:CreateReplicationGroup',resource:s.Resource[0],context:x});
  assert.equal(check(c),'allowed');assert.equal(check({...c,'elasticache:MultiAZEnabled':false}),'allowed');
  for(const [key,value]of [['elasticache:MultiAZEnabled',true],['elasticache:AuthTokenEnabled',false],['elasticache:TransitEncryptionEnabled',false],['elasticache:AtRestEncryptionEnabled',false],['elasticache:CacheNodeType','cache.r7g.16xlarge']])assert.equal(check({...c,[key]:value}),'implicitDeny');
});
test('다른 자원 입력·중복 subnet·잘못된 식별자는 거부',()=>{
  assert.throws(()=>renderDeploymentRecovery({...input,launchTemplateId:'*'}));
  assert.throws(()=>renderDeploymentRecovery({...input,privateSubnetIds:[input.privateSubnetIds[0],input.privateSubnetIds[0]]}));
  assert.ok(JSON.stringify(policy).length<=6144);
});
