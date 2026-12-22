import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCanonicalEvalSuite, runPropertyFuzzer } from '../src/engine/core';
import type { CanonicalFixture } from '../src/engine/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturesPath = path.resolve(__dirname, '..', 'shared', 'fixtures.json');

const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf-8')) as CanonicalFixture[];
const suite = runCanonicalEvalSuite(fixtures);
const fuzzer = runPropertyFuzzer(1000, 20261222);

const failedFixtures = suite.results
  .filter((r) => !r.passed)
  .map((r) => ({ id: r.id, category: r.category, mismatches: r.mismatches }));

const summary = {
  engine: 'typescript',
  spec_version: suite.spec_version,
  fixtures_total: suite.total,
  fixtures_passed: suite.passed,
  fixtures_failed: suite.failed,
  digest_sha256: suite.digest_sha256,
  fuzzer_cases_run: fuzzer.cases_run,
  fuzzer_seed: fuzzer.seed,
  fuzzer_violations: fuzzer.violations.length,
  invariant_summary: fuzzer.invariant_summary,
  failed_fixtures: failedFixtures,
};

console.log(JSON.stringify(summary, null, 2));

if (suite.failed > 0 || fuzzer.violations.length > 0) {
  process.exit(1);
}
