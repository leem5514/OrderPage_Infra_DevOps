import test from 'node:test';import assert from 'node:assert/strict';
import {renderJenkinsSetupPermissions} from '../prepare-operator-review-permissions.mjs';
import {evaluate} from './helpers/delegation-policy-evaluator.mjs';
const account='123456789012',id='i-0123456789abcdef0',policy=renderJenkinsSetupPermissions(account,id);
const host=`arn:aws:ec2:ap-northeast-2:${account}:instance/${id}`;
const scope={'aws:PrincipalAccount':account,'aws:RequestedRegion':'ap-northeast-2'};
const tagged={...scope,'ssm:resourceTag/Project':'orderpage','ssm:resourceTag/Environment':'dev','ssm:resourceTag/Name':'orderpage-dev-jenkins'};
const run=(action,resource,context=tagged)=>evaluate([policy],{action,resource,context});
test('설치는 실제 Jenkins 한 대와 RunShellScript 문서로 제한한다',()=>{
 assert.equal(run('ssm:SendCommand',host),'allowed');
 assert.equal(run('ssm:SendCommand','arn:aws:ssm:ap-northeast-2::document/AWS-RunShellScript',scope),'allowed');
 for(const other of [host+'1',host.replace(account,'111122223333'),host.replace('ap-northeast-2','us-east-1'),'arn:aws:ssm:ap-northeast-2::document/AWS-RunPowerShellScript'])assert.equal(run('ssm:SendCommand',other),'implicitDeny');
 for(const key of Object.keys(tagged)){const c={...tagged};delete c[key];assert.equal(run('ssm:SendCommand',host,c),'implicitDeny');}
 assert.equal(run('ssm:SendCommand',host,{...tagged,'ssm:resourceTag/Name':'other'}),'implicitDeny');
});
test('상태 조회 외 IAM·Parameter Store·다른 리전 작업은 허용하지 않는다',()=>{
 assert.equal(run('ssm:GetCommandInvocation','*',scope),'allowed');
 assert.equal(run('ssm:DescribeInstanceInformation','*',{...scope,'aws:RequestedRegion':'us-east-1'}),'implicitDeny');
 for(const action of ['iam:PassRole','ssm:GetParameter','ssm:StartSession','ec2:TerminateInstances'])assert.equal(run(action,'*'),'implicitDeny');
 assert.throws(()=>renderJenkinsSetupPermissions(account,'*'));
 assert.throws(()=>renderJenkinsSetupPermissions('000000000000',id));
});
