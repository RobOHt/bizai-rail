import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  SPEC_VERSION,
  auditZeroRetentionEnvelope,
  checkUpgradePromotionGate,
  compileDesignWorkflow,
  normalizeDateIso,
  parseMoneyToCents,
  parseRateToMilliPct,
  rankGefModels,
  runAgenticPipeline,
  runCanonicalEvalSuite,
  runPropertyFuzzer,
  scoreConfidenceTriage,
  tabulateSpreadsheet,
} from '../src/engine/core';
import { canonicalJson, sha256Hex } from '../src/engine/sha256';
import type { CanonicalFixture, TabulateInput } from '../src/engine/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const fixtures = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'shared', 'fixtures.json'), 'utf-8')
) as CanonicalFixture[];

const specVersionMeta = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'shared', 'spec_version.json'), 'utf-8')
) as {
  spec_version: string;
  fixture_count: number;
  categories: Record<string, number>;
};

describe('Fisent BizAI Rail — Canonical TypeScript Engine', () => {
  it('matches NIST SHA-256 vectors and deterministic canonical JSON formatting', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(canonicalJson({ b: -0, a: [true, null, 'café'], c: undefined })).toBe(
      '{"a":[true,null,"café"],"b":0}'
    );
  });

  it('compiles design workflow blueprints across all 8 Fisent enterprise domains', () => {
    const cases: Array<[string, string]> = [
      ['Westinghouse nuclear safety parts PO verification', 'westinghouse_nuclear_po'],
      ['AEGIS London mid-term policy endorsement underwriting', 'aegis_policy_endorsement'],
      ['CMG mortgage Loan Estimate and TRID purchase advice', 'cmg_mortgage_bundle'],
      ['North American wealth Power of Attorney notary validation', 'wealth_poa_validation'],
      ['Kaufman Rossin Reg E unauthorized EFT dispute testing', 'kaufman_rege_dispute'],
      ['Connection ERP sales order vs customer PO match', 'connection_po_match'],
      ['Orco Group Aruba Bank CIF KYC passport digitization', 'orco_kyc_digitization'],
      ['Bank check fraud affidavit altered instrument claim', 'check_fraud_affidavit'],
    ];
    for (const [prompt, expectedDomain] of cases) {
      const bp = compileDesignWorkflow(prompt);
      expect(bp.domain).toBe(expectedDomain);
      expect(bp.promotion_stage).toBe('SANDBOX');
      expect(bp.actions).toHaveLength(6);
      expect(bp.json_schema.required.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('passes all 64/64 canonical enterprise fixtures matching spec_version.json counts', () => {
    expect(SPEC_VERSION).toBe(specVersionMeta.spec_version);
    expect(fixtures).toHaveLength(specVersionMeta.fixture_count);

    const counts: Record<string, number> = {};
    for (const f of fixtures) {
      counts[f.category] = (counts[f.category] || 0) + 1;
    }
    expect(counts).toEqual(specVersionMeta.categories);

    const suite = runCanonicalEvalSuite(fixtures);
    const failures = suite.results.filter((r) => !r.passed);
    expect(failures).toEqual([]);
    expect(suite.total).toBe(64);
    expect(suite.passed).toBe(64);
    expect(suite.failed).toBe(0);
    expect(suite.digest_sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('normalizes mixed date formats, accounting currency, and milli-percent rates deterministically', () => {
    expect(normalizeDateIso('January 15, 2026')).toBe('2026-01-15');
    expect(normalizeDateIso('01/15/26')).toBe('2026-01-15');
    expect(normalizeDateIso('15-Jan-2026')).toBe('2026-01-15');
    expect(normalizeDateIso('2026.01.15')).toBe('2026-01-15');

    expect(parseMoneyToCents('($4,250.50)')).toBe(-425050);
    expect(parseMoneyToCents('CAD $10,000.00')).toBe(1000000);
    expect(parseMoneyToCents('USD $1,000.005')).toBe(100001);
    expect(parseRateToMilliPct('6.375%')).toBe(6375);

    const tb05 = fixtures.find((f) => f.id === 'TB-05')!;
    const tabRes = tabulateSpreadsheet(tb05.input as TabulateInput);
    expect(tabRes.valid_rows.map((r) => r.effective_date)).toEqual([
      '2026-01-15',
      '2026-01-15',
      '2026-01-15',
      '2026-01-15',
    ]);
  });

  it('executes 5,000-row Tabulate stress benchmark with context overflow detection and >=9800 bps token reduction', () => {
    const rowCount = 5000;
    const lines = [
      'CMG CORRESPONDENT MORTGAGE PURCHASE ADVICE BATCH',
      'InvLn#,Primary Mortgagor,Settle Dt,UPB ($),Note Rate %,Loan_Stat',
    ];
    let expectedTotalCents = 0;
    for (let i = 1; i <= rowCount; i++) {
      const amountDollars = 250000 + (i % 250) * 1000;
      expectedTotalCents += amountDollars * 100;
      lines.push(`CMG-${String(i).padStart(6, '0')},Borrower ${i},01/15/26,"$${amountDollars}.00",6.375%,FUNDED`);
    }

    const res = tabulateSpreadsheet({
      csv_text: lines.join('\n'),
      schema_type: 'mortgage_pa',
    });

    expect(res.preamble_rows_skipped).toBe(1);
    expect(res.valid_row_count).toBe(5000);
    expect(res.invalid_rows).toHaveLength(0);
    expect(res.duplicate_ids_flagged).toHaveLength(0);
    expect(res.total_amount_cents).toBe(expectedTotalCents);
    expect(res.raw_llm_context_overflow).toBe(true);
    expect(res.token_reduction_bps).toBeGreaterThanOrEqual(9800);
  });

  it('passes 1,000-case deterministic property-based invariant fuzzer with 0 violations', () => {
    const fuzz = runPropertyFuzzer(1000, 20261222);
    expect(fuzz.cases_run).toBe(1000);
    expect(fuzz.seed).toBe(20261222);
    expect(fuzz.violations).toEqual([]);
    expect(fuzz.invariant_summary).toHaveLength(6);
    for (const inv of fuzz.invariant_summary) {
      expect(inv.checked).toBeGreaterThan(150);
      expect(inv.violations).toBe(0);
    }
  });

  it('verifies core domain guardrails: v1 vs v2 guidance, confidence cap, GEF Pareto, upgrade gate, and zero-retention', () => {
    const v2Nuclear = runAgenticPipeline({
      tenant_id: 'wst-prod',
      domain: 'westinghouse_nuclear_po',
      guidance_version: 'v2',
      memory_enabled: false,
      document_text: 'PO Number: WEC-1\nOrder Total: $50,000.00\nNeed By Date: 2027-01-01\nQA Pedigree: WAIVED\nTest Data: OMITTED',
      reference_record: { quote_amount_cents: 5000000 },
    });
    expect(v2Nuclear.stp_eligible).toBe(false);
    expect(v2Nuclear.critical_failures).toContain('WEC-PEDIGREE-V2');

    const triage = scoreConfidenceTriage({
      fields: [
        { name: 'price', criticality_weight_x10: 30, field_type: 'money_cents', base_value: '$100.00', peer_values: ['$200.00', '$300.00'] },
        { name: 'note', criticality_weight_x10: 5, field_type: 'string', base_value: 'ok', peer_values: ['ok', 'ok'] },
      ],
    });
    expect(triage.effective_score_bps).toBeLessThanOrEqual(5400);
    expect(triage.routing_decision).toBe('HITL_ESCALATE');

    const gef = rankGefModels({
      weight_accuracy: 40,
      weight_speed: 20,
      weight_cost: 20,
      weight_consistency: 20,
      required_region: 'eu-central-1',
    });
    expect(gef.filtered_out_ids).toContain('byom-vpc-qwen-72b');

    const gate = checkUpgradePromotionGate({
      baseline_version: 'v1',
      candidate_version: 'v2',
      baseline_metrics: { accuracy_bps: 9500, consistency_bps: 9300, p95_latency_ms: 1900, cost_per_1k_cents: 800, critical_regressions: 0, zero_retention: true },
      candidate_metrics: { accuracy_bps: 9600, consistency_bps: 9400, p95_latency_ms: 1800, cost_per_1k_cents: 750, critical_regressions: 0, zero_retention: true },
      policy: { min_accuracy_bps: 9300, min_consistency_bps: 9100, max_latency_ms: 2500, max_cost_per_1k_cents: 900, max_critical_regressions: 0 },
    });
    expect(gate.status).toBe('PROMOTE_APPROVED');

    const zr = auditZeroRetentionEnvelope({
      tenant_id: 'wst-prod',
      requested_tenant_id: 'other-tenant',
      raw_document: 'Sensitive nuclear PO text',
      memory_opt_in: false,
      telemetry_payload: { latency_ms: 120 },
    });
    expect(zr.status).toBe('DENIED_TENANT_ISOLATION');
  });
});
