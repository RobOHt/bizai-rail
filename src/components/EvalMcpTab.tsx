import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Fingerprint,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
  Zap,
} from 'lucide-react';
import rawFixtures from '../../shared/fixtures.json';
import {
  auditZeroRetentionEnvelope,
  checkUpgradePromotionGate,
  compileDesignWorkflow,
  rankGefModels,
  runAgenticPipeline,
  runCanonicalEvalSuite,
  runPropertyFuzzer,
  scoreConfidenceTriage,
  tabulateSpreadsheet,
} from '../engine/core';
import { CONFIDENCE_PRESETS, STUDIO_PRESETS, TABULATE_PRESETS, UPGRADE_SCENARIOS } from '../engine/presets';
import type { CanonicalFixture } from '../engine/types';

const fixtures = rawFixtures as unknown as CanonicalFixture[];

type FixtureCategoryFilter = 'ALL' | CanonicalFixture['category'];

const CATEGORY_LABELS: Record<CanonicalFixture['category'], string> = {
  agentic_pipeline: 'Agentic 6-Action Pipeline',
  tabulate: 'Tabulate Compiler',
  confidence_triage: 'Confidence & HITL',
  gef_ranking: 'GEF Model Ranking',
  upgrade_gate: 'Upgrade Promotion Gate',
  zero_retention_envelope: 'Zero-Retention Envelope',
};

type McpToolName =
  | 'compile_design_workflow'
  | 'run_agentic_pipeline'
  | 'tabulate_spreadsheet'
  | 'score_confidence_triage'
  | 'rank_gef_models'
  | 'check_upgrade_promotion_gate'
  | 'audit_zero_retention_envelope';

interface McpToolDef {
  name: McpToolName;
  label: string;
  description: string;
}

const MCP_TOOLS: McpToolDef[] = [
  {
    name: 'compile_design_workflow',
    label: 'compile_design_workflow',
    description: 'Compile a natural-language enterprise workflow request into a governed Fisent BizAI Studio 6-action blueprint and JSON Schema.',
  },
  {
    name: 'run_agentic_pipeline',
    label: 'run_agentic_pipeline',
    description: 'Execute Split -> Classify -> Extract -> Tabulate -> Verify -> Analyze with citations, injection defense, and Pega payload output.',
  },
  {
    name: 'tabulate_spreadsheet',
    label: 'tabulate_spreadsheet',
    description: 'Deterministically parse, header-map, deduplicate, and validate enterprise CSV/spreadsheet schedules with 98%+ token reduction.',
  },
  {
    name: 'score_confidence_triage',
    label: 'score_confidence_triage',
    description: 'Compute weighted multi-model consensus confidence scores and critical-field escalation caps for STP vs HITL routing.',
  },
  {
    name: 'rank_gef_models',
    label: 'rank_gef_models',
    description: 'Rank enterprise LLMs using the GenAI Efficacy Framework (GEF) with region, zero-retention, multimodal, latency, cost, and Pareto filters.',
  },
  {
    name: 'check_upgrade_promotion_gate',
    label: 'check_upgrade_promotion_gate',
    description: 'Evaluate an Actionless Upgrade candidate against baseline regression, consistency, latency, cost, and zero-retention promotion policies.',
  },
  {
    name: 'audit_zero_retention_envelope',
    label: 'audit_zero_retention_envelope',
    description: 'Audit a telemetry envelope for cross-tenant isolation breaches, forbidden PII keys, regex PII patterns, and raw document echoes.',
  },
];

interface McpAuditEntry {
  callId: number;
  timestamp: string;
  tool: McpToolName;
  sessionTenant: string;
  requestedTenant: string;
  piiInjected: boolean;
  status: 'OK_COMPLIANT' | 'DENIED_TENANT_ISOLATION' | 'DENIED_PII_PERSISTENCE';
  contentSha256: string;
}

const ACTIVE_SESSION_TENANT = 'wst-prod';

export default function EvalMcpTab() {
  const evalSuite = useMemo(() => runCanonicalEvalSuite(fixtures), []);
  const [categoryFilter, setCategoryFilter] = useState<FixtureCategoryFilter>('ALL');
  const [copiedDigest, setCopiedDigest] = useState<boolean>(false);

  // Property fuzzer state
  const [fuzzerResult, setFuzzerResult] = useState<{
    elapsedMs: number;
    report: ReturnType<typeof runPropertyFuzzer>;
  } | null>(null);

  // Interactive MCP Console state
  const [selectedTool, setSelectedTool] = useState<McpToolName>('run_agentic_pipeline');
  const [requestedTenant, setRequestedTenant] = useState<string>(ACTIVE_SESSION_TENANT);
  const [injectPii, setInjectPii] = useState<boolean>(false);
  const [callCounter, setCallCounter] = useState<number>(1);
  const [lastRpcRequest, setLastRpcRequest] = useState<string>('');
  const [lastRpcResponse, setLastRpcResponse] = useState<string>('');
  const [lastRpcStatus, setLastRpcStatus] = useState<McpAuditEntry['status'] | null>(null);
  const [auditLog, setAuditLog] = useState<McpAuditEntry[]>([]);

  const categoryStats = useMemo(() => {
    const categories: CanonicalFixture['category'][] = [
      'agentic_pipeline',
      'tabulate',
      'confidence_triage',
      'gef_ranking',
      'upgrade_gate',
      'zero_retention_envelope',
    ];
    return categories.map((cat) => {
      const items = evalSuite.results.filter((r) => r.category === cat);
      const passed = items.filter((r) => r.passed).length;
      return { category: cat, total: items.length, passed };
    });
  }, [evalSuite.results]);

  const titleById = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of fixtures) m.set(f.id, f.title);
    return m;
  }, []);

  const filteredResults = useMemo(() => {
    if (categoryFilter === 'ALL') return evalSuite.results;
    return evalSuite.results.filter((r) => r.category === categoryFilter);
  }, [evalSuite.results, categoryFilter]);

  async function copyDigest() {
    try {
      await navigator.clipboard.writeText(evalSuite.digest_sha256);
      setCopiedDigest(true);
      setTimeout(() => setCopiedDigest(false), 1800);
    } catch {
      setCopiedDigest(false);
    }
  }

  function handleRunFuzzer() {
    const t0 = performance.now();
    const report = runPropertyFuzzer(1000, 20261222);
    const elapsedMs = Math.max(0.1, performance.now() - t0);
    setFuzzerResult({ elapsedMs, report });
  }

  function executeMcpTool() {
    const id = callCounter;
    setCallCounter((c) => c + 1);

    const sampleDoc = STUDIO_PRESETS[0].documentText;
    const telemetryPayload: Record<string, string | number | boolean> = injectPii
      ? {
          tool_name: selectedTool,
          latency_ms: 42,
          borrower_ssn: '123-45-6789',
          leaked_email: 'ops.nuclear@westinghouse.example',
        }
      : {
          tool_name: selectedTool,
          latency_ms: 42,
          action_count: 6,
          zero_retention: true,
        };

    const rpcRequest = {
      jsonrpc: '2.0',
      id,
      method: 'tools/call',
      params: {
        name: selectedTool,
        arguments: {
          session_tenant_id: ACTIVE_SESSION_TENANT,
          requested_tenant_id: requestedTenant,
          memory_opt_in: false,
          telemetry_payload: telemetryPayload,
        },
      },
    };

    const envelope = auditZeroRetentionEnvelope({
      tenant_id: ACTIVE_SESSION_TENANT,
      requested_tenant_id: requestedTenant,
      raw_document: sampleDoc,
      memory_opt_in: false,
      telemetry_payload: telemetryPayload,
    });

    let status: McpAuditEntry['status'] = 'OK_COMPLIANT';
    let rpcResponse: Record<string, unknown>;

    if (envelope.status !== 'COMPLIANT_ZERO_RETENTION') {
      status = envelope.status;
      rpcResponse = {
        jsonrpc: '2.0',
        id,
        error: {
          code: envelope.status === 'DENIED_TENANT_ISOLATION' ? -32001 : -32002,
          message: envelope.status,
          data: {
            violations: envelope.violations,
            sanitized_telemetry: envelope.sanitized_telemetry,
          },
        },
      };
    } else {
      let toolOutput: unknown;
      if (selectedTool === 'compile_design_workflow') {
        toolOutput = compileDesignWorkflow(STUDIO_PRESETS[0].prompt);
      } else if (selectedTool === 'run_agentic_pipeline') {
        toolOutput = runAgenticPipeline({
          tenant_id: ACTIVE_SESSION_TENANT,
          domain: 'westinghouse_nuclear_po',
          document_text: sampleDoc,
          guidance_version: 'v2',
          memory_enabled: false,
          reference_record: STUDIO_PRESETS[0].referenceRecord,
        });
      } else if (selectedTool === 'tabulate_spreadsheet') {
        toolOutput = tabulateSpreadsheet({
          csv_text: TABULATE_PRESETS[0].csvText,
          schema_type: 'mortgage_pa',
        });
      } else if (selectedTool === 'score_confidence_triage') {
        toolOutput = scoreConfidenceTriage({
          fields: CONFIDENCE_PRESETS[0].fields,
          stp_threshold_bps: 8500,
          escalate_threshold_bps: 5500,
        });
      } else if (selectedTool === 'rank_gef_models') {
        toolOutput = rankGefModels({
          weight_accuracy: 50,
          weight_speed: 10,
          weight_cost: 5,
          weight_consistency: 35,
          required_region: 'eu-central-1',
          require_zero_retention: true,
        });
      } else if (selectedTool === 'check_upgrade_promotion_gate') {
        toolOutput = checkUpgradePromotionGate(UPGRADE_SCENARIOS[0].input);
      } else {
        toolOutput = envelope;
      }

      rpcResponse = {
        jsonrpc: '2.0',
        id,
        result: {
          zero_retention_envelope: envelope,
          content: toolOutput,
        },
      };
    }

    setLastRpcRequest(JSON.stringify(rpcRequest, null, 2));
    setLastRpcResponse(JSON.stringify(rpcResponse, null, 2));
    setLastRpcStatus(status);
    setAuditLog((prev) => [
      {
        callId: id,
        timestamp: new Date().toISOString().slice(11, 19) + 'Z',
        tool: selectedTool,
        sessionTenant: ACTIVE_SESSION_TENANT,
        requestedTenant,
        piiInjected: injectPii,
        status,
        contentSha256: envelope.sanitized_telemetry.content_sha256,
      },
      ...prev.slice(0, 14),
    ]);
  }

  return (
    <div className="stack-lg">
      {/* SECTION 1: 64-Case Canonical TS/Python Eval Scoreboard */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Fingerprint size={17} color="#1D4ED8" />
              Canonical Cross-Language Parity Eval Scoreboard (TypeScript &lt;-&gt; Python)
            </h2>
            <p className="card-subtitle">
              Executes every canonical fixture from <code className="mono">shared/fixtures.json</code> live in browser and computes the canonical SHA-256 digest matching <code className="mono">python python/bizai_eval.py</code> bit-for-bit.
            </p>
          </div>
          <span
            className={`badge badge-lg ${
              evalSuite.total > 0 && evalSuite.failed === 0
                ? 'badge-emerald'
                : evalSuite.total === 0
                ? 'badge-amber'
                : 'badge-crimson'
            }`}
          >
            <CheckCircle2 size={14} />
            {evalSuite.passed} / {evalSuite.total} PASSED
          </span>
        </div>

        {/* Bit-Exact SHA-256 Digest Box */}
        <div className="banner banner-cobalt" style={{ marginBottom: 16 }}>
          <div style={{ flex: '1 1 420px' }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
              Bit-Exact Canonical Eval SHA-256 Digest ({evalSuite.spec_version})
            </div>
            <div className="mono" style={{ fontSize: 13, fontWeight: 700, wordBreak: 'break-all' }}>
              {evalSuite.digest_sha256}
            </div>
            <div style={{ fontSize: 11.5, marginTop: 4, opacity: 0.9 }}>
              Verify locally via <code className="mono">npm run eval:ts</code> and{' '}
              <code className="mono">python python/bizai_eval.py</code> — identical SHA-256 digest guaranteed.
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={copyDigest}>
            {copiedDigest ? <Check size={13} /> : <Copy size={13} />}
            {copiedDigest ? 'Copied SHA-256' : 'Copy SHA-256'}
          </button>
        </div>

        {/* Category Breakdown Cards */}
        <div className="grid-6" style={{ marginBottom: 16 }}>
          {categoryStats.map((cs) => {
            const active = categoryFilter === cs.category;
            return (
              <button
                key={cs.category}
                type="button"
                onClick={() => setCategoryFilter(active ? 'ALL' : cs.category)}
                className="kpi-card"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: active ? '#1D4ED8' : undefined,
                  background: active ? '#EFF6FF' : undefined,
                }}
              >
                <div className="kpi-label" style={{ fontSize: 10 }}>
                  {CATEGORY_LABELS[cs.category]}
                </div>
                <div className="kpi-value tabular" style={{ fontSize: 18, color: '#047857' }}>
                  {cs.passed}/{cs.total}
                </div>
                <div className="kpi-meta">{active ? 'Filter active' : 'Click to filter'}</div>
              </button>
            );
          })}
        </div>

        {/* Filterable Fixture Table */}
        <div className="card-header" style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
            Showing {filteredResults.length} of {evalSuite.total} canonical fixtures
          </span>
          {categoryFilter !== 'ALL' && (
            <button type="button" className="btn btn-sm" onClick={() => setCategoryFilter('ALL')}>
              Show All Categories
            </button>
          )}
        </div>

        <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Fixture ID</th>
                <th>Category</th>
                <th>Scenario Title</th>
                <th>Actual Summary Snapshot</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: '#64748B', padding: 20 }}>
                    No fixtures loaded yet in shared/fixtures.json. Once populated, all 64 canonical fixtures evaluate automatically.
                  </td>
                </tr>
              ) : (
                filteredResults.map((row) => (
                  <tr key={row.id} className={!row.passed ? 'row-danger' : undefined}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {row.id}
                    </td>
                    <td>
                      <span className="badge badge-slate mono">{row.category}</span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{titleById.get(row.id) ?? row.id}</td>
                    <td
                      className="mono"
                      style={{ fontSize: 11, color: '#475569', maxWidth: 420, wordBreak: 'break-word' }}
                    >
                      {JSON.stringify(row.actual_summary).slice(0, 140)}
                      {JSON.stringify(row.actual_summary).length > 140 ? '...' : ''}
                    </td>
                    <td>
                      {row.passed ? (
                        <span className="badge badge-emerald">
                          <CheckCircle2 size={12} /> PASS
                        </span>
                      ) : (
                        <span className="badge badge-crimson">
                          <XCircle size={12} /> FAIL
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 2: 1,000-Case Property-Based Invariant Fuzzer */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Zap size={17} color="#1D4ED8" />
              1,000-Case Seeded Property-Based Invariant Fuzzer
            </h2>
            <p className="card-subtitle">
              Deterministically fuzzes 6 universal enterprise safety invariants (Mulberry32 seed <code className="mono">20261222</code>) directly in browser to prove zero PII leakage, zero critical-regression promotions, and zero prompt-injection STP escapes.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            data-testid="btn-run-fuzzer"
            onClick={handleRunFuzzer}
          >
            <Play size={14} />
            Run 1,000-Case Property Fuzzer
          </button>
        </div>

        {fuzzerResult ? (
          <div className="stack-md">
            <div
              className={`banner ${
                fuzzerResult.report.violations.length === 0 ? 'banner-emerald' : 'banner-crimson'
              }`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span
                  className={`badge badge-lg ${
                    fuzzerResult.report.violations.length === 0 ? 'badge-emerald' : 'badge-crimson'
                  }`}
                >
                  <ShieldCheck size={15} />
                  {fuzzerResult.report.cases_run.toLocaleString('en-US')} Cases Checked ·{' '}
                  {fuzzerResult.report.violations.length} Violations
                </span>
                <span className="mono" style={{ fontSize: 12 }}>
                  Elapsed: {fuzzerResult.elapsedMs.toFixed(1)} ms · Seed: {fuzzerResult.report.seed}
                </span>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invariant ID</th>
                    <th>Universal Safety Property</th>
                    <th>Cases Checked</th>
                    <th>Violations</th>
                  </tr>
                </thead>
                <tbody>
                  {fuzzerResult.report.invariant_summary.map((inv) => (
                    <tr key={inv.id}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {inv.id}
                      </td>
                      <td>{inv.name}</td>
                      <td className="mono tabular">{inv.checked}</td>
                      <td>
                        <span
                          className={`badge tabular ${
                            inv.violations === 0 ? 'badge-emerald' : 'badge-crimson'
                          }`}
                        >
                          {inv.violations} violations
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '18px',
              background: '#F8FAFC',
              borderRadius: 10,
              border: '1px dashed #CBD5E1',
              color: '#475569',
              fontSize: 13,
            }}
          >
            Click <strong>Run 1,000-Case Property Fuzzer</strong> to execute all 6 deterministic invariants across 1,000 randomized enterprise payloads in real time.
          </div>
        )}
      </section>

      {/* SECTION 3: Interactive Zero-Retention Scoped MCP Console */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Terminal size={17} color="#1D4ED8" />
              Interactive Zero-Retention Scoped MCP Console (<code style={{ fontSize: 13 }}>python/bizai_mcp.py</code> Mirror)
            </h2>
            <p className="card-subtitle">
              Test tenant-scoped JSON-RPC 2.0 tool execution, cross-tenant denial (<code className="mono">DENIED_TENANT_ISOLATION</code>), and telemetry PII blocking (<code className="mono">DENIED_PII_PERSISTENCE</code>).
            </p>
          </div>
          <span className="badge badge-emerald">
            <Lock size={12} /> Active Session Tenant: {ACTIVE_SESSION_TENANT}
          </span>
        </div>

        {/* MCP Controls */}
        <div className="grid-3" style={{ marginBottom: 14 }}>
          <div>
            <label htmlFor="mcp-tool-select" className="field-label">
              1. Select MCP Tool (7 Registered Tools)
            </label>
            <select
              id="mcp-tool-select"
              className="select mono"
              value={selectedTool}
              onChange={(e) => setSelectedTool(e.target.value as McpToolName)}
            >
              {MCP_TOOLS.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.label}
                </option>
              ))}
            </select>
            <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
              {MCP_TOOLS.find((t) => t.name === selectedTool)?.description}
            </div>
          </div>

          <div>
            <label htmlFor="mcp-tenant-select" className="field-label">
              2. Requested Tenant Scope (vs Session: {ACTIVE_SESSION_TENANT})
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${
                  requestedTenant === ACTIVE_SESSION_TENANT ? 'btn-emerald' : ''
                }`}
                onClick={() => setRequestedTenant(ACTIVE_SESSION_TENANT)}
              >
                wst-prod (Authorized)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  requestedTenant === 'other-tenant-999' ? 'btn-danger-outline' : ''
                }`}
                onClick={() => setRequestedTenant('other-tenant-999')}
              >
                other-tenant-999 (Cross-Tenant Test)
              </button>
            </div>
            <input
              id="mcp-tenant-select"
              type="text"
              className="input input-compact mono"
              style={{ marginTop: 6 }}
              value={requestedTenant}
              onChange={(e) => setRequestedTenant(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
            <div>
              <div className="field-label">3. Zero-Retention Telemetry Guardrail Test</div>
              <button
                type="button"
                className={`btn btn-sm ${injectPii ? 'btn-danger-outline' : ''}`}
                style={{ width: '100%' }}
                onClick={() => setInjectPii((v) => !v)}
              >
                <ShieldAlert size={14} />
                Inject PII into Telemetry: {injectPii ? 'ON (Triggers Denial)' : 'OFF (Clean)'}
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              data-testid="btn-exec-mcp"
              onClick={executeMcpTool}
            >
              <Play size={14} />
              Execute MCP Tool
            </button>
          </div>
        </div>

        {/* Live Request & Response Panes */}
        {lastRpcStatus && (
          <div className="stack-md">
            <div
              className={`banner ${
                lastRpcStatus === 'OK_COMPLIANT' ? 'banner-emerald' : 'banner-crimson'
              }`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className={`badge badge-lg ${
                    lastRpcStatus === 'OK_COMPLIANT' ? 'badge-emerald' : 'badge-crimson'
                  }`}
                >
                  {lastRpcStatus === 'OK_COMPLIANT' ? (
                    <ShieldCheck size={14} />
                  ) : (
                    <ShieldAlert size={14} />
                  )}
                  {lastRpcStatus}
                </span>
                <span style={{ fontSize: 12.5 }}>
                  {lastRpcStatus === 'OK_COMPLIANT'
                    ? 'Tenant isolation & zero-retention envelope verified; tool response returned.'
                    : lastRpcStatus === 'DENIED_TENANT_ISOLATION'
                    ? 'Cross-tenant tool call rejected before execution; zero tenant data accessed.'
                    : 'Telemetry payload contained PII/forbidden keys; blocked before persistence.'}
                </span>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <div className="field-label">JSON-RPC 2.0 Request</div>
                <pre className="code-block" style={{ maxHeight: 280 }}>
                  {lastRpcRequest}
                </pre>
              </div>
              <div>
                <div className="field-label">JSON-RPC 2.0 Response</div>
                <pre className="code-block" style={{ maxHeight: 280 }}>
                  {lastRpcResponse}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* Persistent Session Audit Log */}
        <div style={{ marginTop: 16 }}>
          <div className="field-label">
            Persistent Zero-Retention Session Audit Log ({auditLog.length} calls)
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Call #</th>
                  <th>Time (UTC)</th>
                  <th>MCP Tool</th>
                  <th>Session -&gt; Requested Tenant</th>
                  <th>PII Test</th>
                  <th>Enforcement Outcome</th>
                  <th>Envelope SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: '#64748B', padding: 16 }}>
                      No MCP calls executed yet. Click <strong>Execute MCP Tool</strong> above to test authorized, cross-tenant, or PII-leak calls.
                    </td>
                  </tr>
                ) : (
                  auditLog.map((entry) => (
                    <tr
                      key={entry.callId}
                      className={entry.status !== 'OK_COMPLIANT' ? 'row-danger' : undefined}
                    >
                      <td className="mono tabular">#{entry.callId}</td>
                      <td className="mono tabular">{entry.timestamp}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {entry.tool}
                      </td>
                      <td className="mono">
                        {entry.sessionTenant} -&gt; <strong>{entry.requestedTenant}</strong>
                      </td>
                      <td>
                        <span className={`badge ${entry.piiInjected ? 'badge-crimson' : 'badge-slate'}`}>
                          {entry.piiInjected ? 'INJECTED' : 'CLEAN'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            entry.status === 'OK_COMPLIANT' ? 'badge-emerald' : 'badge-crimson'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, color: '#475569' }}>
                        {entry.contentSha256.slice(0, 18)}...
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
