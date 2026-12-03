import fs from 'node:fs';

const [productionStatus, allStatus] = process.argv.slice(2).map(Number);
const paths = {
  production: '.local/frontend-audit-production.json',
  all: '.local/frontend-audit-all.json',
};
const reports = {};
for (const [scope, file] of Object.entries(paths)) {
  let report;
  try {
    report = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`${scope} audit report is missing or invalid JSON`);
  }
  const counts = report.metadata?.vulnerabilities;
  if (report.error || !counts || !Number.isInteger(counts.total)) {
    throw new Error(`${scope} audit did not return vulnerability counts`);
  }
  reports[scope] = {
    exitCode: scope === 'production' ? productionStatus : allStatus,
    counts: Object.fromEntries(['info', 'low', 'moderate', 'high', 'critical', 'total'].map(k => [k, counts[k] ?? 0])),
  };
  if (![0, 1].includes(reports[scope].exitCode)) {
    throw new Error(`${scope} audit command failed: exit ${reports[scope].exitCode}`);
  }
}

const summary = {
  checkedAt: new Date().toISOString(),
  policy: 'Fail on high or critical production dependencies; report all build-tool findings',
  production: reports.production,
  all: reports.all,
  gatePassed: reports.production.counts.high === 0 && reports.production.counts.critical === 0,
};
fs.writeFileSync('.local/frontend-audit-summary.json', JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ production: summary.production.counts, all: summary.all.counts, gatePassed: summary.gatePassed }));
if (!summary.gatePassed) process.exitCode = 1;
