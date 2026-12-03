import fs from 'node:fs';
import assert from 'node:assert/strict';
const am='http://127.0.0.1:19093', receiver='http://127.0.0.1:19098';
const start=new Date().toISOString(), id='routing-'+Date.now();
const alert=(name,service,severity,pod)=>({labels:{alertname:name,environment:'lab',service,severity,pod,experiment:id},annotations:{summary:'Synthetic routing verification'},startsAt:start,endsAt:new Date(Date.now()+240000).toISOString()});
const grouped=[alert('OrderpageBackendPodFailure','lab-group','warning','a'),alert('OrderpageBackendPodFailure','lab-group','warning','b')];
const critical=alert('OrderpageBackendUnavailable','lab-inhibit','critical','service');
const warning=alert('OrderpageBackendPodFailure','lab-inhibit','warning','a');
const short=alert('OrderpageBackendPodFailure','lab-short','warning','a');
const all=[...grouped,critical,warning,short];
async function post(items){const r=await fetch(am+'/api/v2/alerts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(items)});assert.equal(r.status,200);}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const events=async()=> (await (await fetch(receiver+'/events')).json()).filter(e=>e.alerts.some(a=>a.labels.experiment===id));
let evidence={id,start};
try{
 await post(all);console.log('Synthetic alerts submitted.');
 await sleep(10000);short.endsAt=new Date().toISOString();await post([short]);
 await sleep(35000);
 evidence.firing=await events();
 evidence.alertStates=await (await fetch(am+'/api/v2/alerts')).json();
 assert.equal(evidence.firing.filter(e=>e.groupLabels.service==='lab-short').length,0);
 const groups=evidence.firing.filter(e=>e.status==='firing'&&e.groupLabels.service==='lab-group');
 assert.equal(groups.length,1);assert.equal(groups[0].alerts.length,2);
 assert.equal(evidence.firing.filter(e=>e.groupLabels.service==='lab-inhibit'&&e.groupLabels.severity==='warning').length,0);
 assert.ok(evidence.alertStates.some(a=>a.labels.experiment===id&&a.labels.service==='lab-inhibit'&&a.labels.severity==='warning'&&a.status.inhibitedBy.length>0));
 console.log('PASS: short alert suppressed; 2 warnings grouped; subordinate warning inhibited.');
}finally{const end=new Date().toISOString();for(const a of all)a.endsAt=end;await post(all);}
await sleep(65000);
evidence.events=await events();
assert.equal(evidence.events.filter(e=>e.status==='resolved'&&e.groupLabels.service==='lab-group').length,1);
assert.equal(evidence.events.filter(e=>e.status==='resolved'&&e.groupLabels.service==='lab-inhibit').length,1);
assert.equal(evidence.events.filter(e=>e.status==='firing').length,2);
evidence.finished=new Date().toISOString();evidence.passed=true;
fs.writeFileSync('.local/experiments/observability/alert-routing-'+Date.now()+'.json',JSON.stringify(evidence,null,2));
console.log('PASS: two resolved notifications; no extra firing notifications. Evidence saved.');
