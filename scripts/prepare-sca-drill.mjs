import fs from 'node:fs';

const scenario = process.argv[2];
const cases = ['clean', 'production-high', 'production-critical', 'audit-error'];
if (!cases.includes(scenario)) throw new Error('Unknown SCA drill scenario');
const dir = '.local/sca-drill/.local';
// Refuse stale evidence: Jenkins must start from an empty, dedicated workspace.
if (fs.existsSync('.local/sca-drill')) throw new Error('Drill directory already exists');
fs.mkdirSync(dir, { recursive: true });
const counts = (high = 0, critical = 0) => ({ info: 0, low: 0, moderate: 0, high, critical, total: high + critical });
const production = scenario === 'audit-error'
  ? { error: { code: 'SIMULATED_AUDIT_UNAVAILABLE' } }
  : { metadata: { vulnerabilities: counts(scenario === 'production-high' ? 1 : 0, scenario === 'production-critical' ? 1 : 0) } };
fs.writeFileSync(`${dir}/frontend-audit-production.json`, JSON.stringify(production));
fs.writeFileSync(`${dir}/frontend-audit-all.json`, JSON.stringify({ metadata: { vulnerabilities: counts(1, 2) } }));
fs.writeFileSync(`${dir}/scenario.json`, JSON.stringify({ scenario, syntheticInput: true, expectedPass: scenario === 'clean' }, null, 2));
