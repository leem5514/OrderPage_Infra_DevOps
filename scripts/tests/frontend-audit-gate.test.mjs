import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const evaluator = path.resolve('scripts/evaluate-frontend-audit.mjs');
const counts = (high, critical = 0) => ({ info: 0, low: 0, moderate: 0, high, critical, total: high + critical });

test('production high finding blocks deployment while build-tool findings are reported', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orderpage-audit-gate-'));
  try {
    const output = path.join(dir, '.local');
    fs.mkdirSync(output);
    fs.writeFileSync(path.join(output, 'frontend-audit-production.json'), JSON.stringify({ metadata: { vulnerabilities: counts(1) } }));
    fs.writeFileSync(path.join(output, 'frontend-audit-all.json'), JSON.stringify({ metadata: { vulnerabilities: counts(1, 2) } }));
    const failed = spawnSync(process.execPath, [evaluator, '1', '1'], { cwd: dir, encoding: 'utf8' });
    assert.equal(failed.status, 1);
    assert.equal(JSON.parse(fs.readFileSync(path.join(output, 'frontend-audit-summary.json'))).gatePassed, false);

    fs.writeFileSync(path.join(output, 'frontend-audit-production.json'), JSON.stringify({ metadata: { vulnerabilities: counts(0) } }));
    const passed = spawnSync(process.execPath, [evaluator, '0', '1'], { cwd: dir, encoding: 'utf8' });
    assert.equal(passed.status, 0);
    assert.equal(JSON.parse(fs.readFileSync(path.join(output, 'frontend-audit-summary.json'))).gatePassed, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
