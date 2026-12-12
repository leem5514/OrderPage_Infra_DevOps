import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const prepare = path.resolve('scripts/prepare-sca-drill.mjs');
const evaluator = path.resolve('scripts/evaluate-frontend-audit.mjs');
for (const scenario of ['clean', 'production-high', 'production-critical', 'audit-error']) {
  test(`isolated SCA evaluator: ${scenario}`, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sca-drill-'));
    try {
      const fixture = spawnSync(process.execPath, [prepare, scenario], { cwd: dir, encoding: 'utf8' });
      assert.equal(fixture.status, 0, fixture.stderr);
      const result = spawnSync(process.execPath, [evaluator, '0', '1'], { cwd: path.join(dir, '.local/sca-drill'), encoding: 'utf8' });
      assert.equal(result.status, scenario === 'clean' ? 0 : 1, result.stderr);
      if (scenario === 'audit-error') assert.match(result.stderr, /did not return vulnerability counts/);
      else {
        const summary = JSON.parse(fs.readFileSync(path.join(dir, '.local/sca-drill/.local/frontend-audit-summary.json')));
        assert.equal(summary.gatePassed, scenario === 'clean');
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
