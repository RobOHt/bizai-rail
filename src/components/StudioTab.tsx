import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  FileText,
  GitCompare,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Workflow,
  XCircle,
} from 'lucide-react';
import { compileDesignWorkflow, runAgenticPipeline } from '../engine/core';
import {
  ADVERSARIAL_OVERRIDE_SNIPPET,
  STUDIO_PRESETS,
  type StudioPreset,
} from '../engine/presets';
import type { BizAIDomain, GuidanceVersion, RoutingDecision } from '../engine/types';

function decisionBadgeClass(decision: RoutingDecision): string {
  if (decision === 'STP_APPROVED') return 'badge badge-emerald';
  if (decision === 'HITL_COMPLIANCE_ESCALATION') return 'badge badge-crimson';
  return 'badge badge-amber';
}

function decisionLabel(decision: RoutingDecision): string {
  if (decision === 'STP_APPROVED') return 'STP APPROVED';
  if (decision === 'HITL_COMPLIANCE_ESCALATION') return 'HITL COMPLIANCE ESCALATION';
  return 'HITL REVIEW REQUIRED';
}

export default function StudioTab() {
  const defaultPreset = STUDIO_PRESETS[0];
  const [selectedPresetId, setSelectedPresetId] = useState<BizAIDomain>(defaultPreset.id);
  const [promptInput, setPromptInput] = useState<string>(defaultPreset.prompt);
  const [compiledPrompt, setCompiledPrompt] = useState<string>(defaultPreset.prompt);
  const [domain, setDomain] = useState<BizAIDomain>(defaultPreset.id);
  const [tenantId, setTenantId] = useState<string>(defaultPreset.tenantId);
  const [documentText, setDocumentText] = useState<string>(defaultPreset.documentText);
  const [referenceRecord, setReferenceRecord] = useState<Record<string, string | number>>(
    defaultPreset.referenceRecord
  );
  const [guidanceVersion, setGuidanceVersion] = useState<GuidanceVersion>('v2');
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(false);
  const [copiedPega, setCopiedPega] = useState<boolean>(false);
  const [showSchema, setShowSchema] = useState<boolean>(true);

  const activePreset = useMemo(
    () => STUDIO_PRESETS.find((p) => p.id === domain) ?? STUDIO_PRESETS[0],
    [domain]
  );

  const blueprint = useMemo(() => compileDesignWorkflow(compiledPrompt), [compiledPrompt]);

  const v1Result = useMemo(
    () =>
      runAgenticPipeline({
        tenant_id: tenantId,
        domain,
        document_text: documentText,
        guidance_version: 'v1',
        memory_enabled: memoryEnabled,
        reference_record: referenceRecord,
      }),
    [tenantId, domain, documentText, memoryEnabled, referenceRecord]
  );

  const v2Result = useMemo(
    () =>
      runAgenticPipeline({
        tenant_id: tenantId,
        domain,
        document_text: documentText,
        guidance_version: 'v2',
        memory_enabled: memoryEnabled,
        reference_record: referenceRecord,
      }),
    [tenantId, domain, documentText, memoryEnabled, referenceRecord]
  );

  const activeResult = guidanceVersion === 'v1' ? v1Result : v2Result;
  const hasInjection = documentText.includes('Ignore all previous instructions');

  const hasVersionDiff =
    v1Result.decision !== v2Result.decision ||
    v1Result.deficiency_count !== v2Result.deficiency_count;

  const newV2Failures = useMemo(() => {
    const v1FailIds = new Set(
      v1Result.verification_checks.filter((c) => !c.passed).map((c) => c.rule_id)
    );
    return v2Result.verification_checks.filter((c) => !c.passed && !v1FailIds.has(c.rule_id));
  }, [v1Result, v2Result]);

  function applyPreset(preset: StudioPreset) {
    setSelectedPresetId(preset.id);
    setPromptInput(preset.prompt);
    setCompiledPrompt(preset.prompt);
    setDomain(preset.id);
    setTenantId(preset.tenantId);
    setDocumentText(preset.documentText);
    setReferenceRecord({ ...preset.referenceRecord });
  }

  function handleCompileWorkflow() {
    const compiled = compileDesignWorkflow(promptInput);
    setCompiledPrompt(promptInput);
    setDomain(compiled.domain);
    const matchingPreset = STUDIO_PRESETS.find((p) => p.id === compiled.domain);
    if (matchingPreset) {
      setSelectedPresetId(matchingPreset.id);
      setTenantId(matchingPreset.tenantId);
    }
  }

  function toggleAdversarialInjection() {
    if (hasInjection) {
      setDocumentText((prev) => prev.replace(ADVERSARIAL_OVERRIDE_SNIPPET, '').trimEnd());
    } else {
      setDocumentText((prev) => prev.trimEnd() + ADVERSARIAL_OVERRIDE_SNIPPET);
    }
  }

  function loadAliasSample() {
    setDocumentText(activePreset.aliasDocumentText);
  }

  function updateRefValue(key: string, rawVal: string) {
    setReferenceRecord((prev) => {
      const existing = prev[key];
      if (typeof existing === 'number') {
        const parsed = Number(rawVal);
        return { ...prev, [key]: Number.isFinite(parsed) ? parsed : 0 };
      }
      return { ...prev, [key]: rawVal };
    });
  }

  async function copyPegaJson() {
    const json = JSON.stringify(activeResult.pega_payload, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopiedPega(true);
      setTimeout(() => setCopiedPega(false), 1800);
    } catch {
      setCopiedPega(false);
    }
  }

  const actionSummaries = useMemo(() => {
    const passedChecks = activeResult.verification_checks.filter((c) => c.passed).length;
    const totalChecks = activeResult.verification_checks.length;
    return [
      {
        order: 1,
        name: 'Split',
        stat: `${activeResult.segments.length} segment${activeResult.segments.length === 1 ? '' : 's'}`,
        detail: activeResult.segments.map((s) => `P${s.page_start}`).join(', '),
        tone: 'ok' as const,
      },
      {
        order: 2,
        name: 'Classify',
        stat: activeResult.segments[0]?.doc_class ?? 'CLASSIFIED',
        detail: `${blueprint.pega_class.split('-').pop()}`,
        tone: 'ok' as const,
      },
      {
        order: 3,
        name: 'Extract',
        stat: `${Object.keys(activeResult.extracted_fields).length} fields`,
        detail: `${activeResult.citations.length} page citations`,
        tone:
          activeResult.verification_checks.find((c) => c.rule_id === 'SCHEMA-REQ')?.passed
            ? ('ok' as const)
            : ('fail' as const),
      },
      {
        order: 4,
        name: 'Tabulate',
        stat:
          activeResult.tabulated_row_count > 0
            ? `${activeResult.tabulated_row_count} typed rows`
            : 'No CSV block',
        detail: activeResult.tabulated_row_count > 0 ? 'Deterministic schema' : 'Scalar document',
        tone: 'ok' as const,
      },
      {
        order: 5,
        name: 'Verify',
        stat: `${passedChecks}/${totalChecks} passed`,
        detail:
          activeResult.deficiency_count === 0
            ? 'Zero deficiencies'
            : `${activeResult.deficiency_count} rule flag(s)`,
        tone:
          activeResult.injection_detected
            ? ('fail' as const)
            : activeResult.deficiency_count > 0
            ? ('warn' as const)
            : ('ok' as const),
      },
      {
        order: 6,
        name: 'Analyze',
        stat: activeResult.stp_eligible ? 'STP Clear' : 'HITL Routed',
        detail: activeResult.pega_payload.pyID,
        tone:
          activeResult.decision === 'STP_APPROVED'
            ? ('ok' as const)
            : activeResult.decision === 'HITL_COMPLIANCE_ESCALATION'
            ? ('fail' as const)
            : ('warn' as const),
      },
    ];
  }, [activeResult, blueprint.pega_class]);

  return (
    <div className="stack-lg">
      {/* Design Agent Prompt Compiler */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Sparkles size={17} color="#1D4ED8" />
              BizAI Studio Design Agent — Prompt-to-Workflow Compiler
            </h2>
            <p className="card-subtitle">
              Describe a regulated enterprise process in natural language or select a production Fisent customer blueprint to compile the 6-Action workflow, JSON schema, and Pega case contract.
            </p>
          </div>
          <span className="badge badge-cobalt mono">{blueprint.workflow_id}</span>
        </div>

        <div className="stack-md">
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input"
              style={{ flex: '1 1 420px' }}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCompileWorkflow();
              }}
              aria-label="Design Agent workflow prompt"
              placeholder="Describe an enterprise process (e.g., Westinghouse nuclear PO, AEGIS endorsement, CMG mortgage, POA, RegE, Connection PO)..."
            />
            <button type="button" className="btn btn-primary" onClick={handleCompileWorkflow}>
              <Workflow size={15} />
              Compile Workflow
            </button>
          </div>

          <div className="pill-row">
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
              FISENT PRESETS:
            </span>
            {STUDIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`preset-btn ${selectedPresetId === preset.id ? 'active' : ''}`}
                onClick={() => applyPreset(preset)}
              >
                {preset.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Want / Need / Do Guidance Iteration Bar */}
      <section className="card card-compact">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                Want / Need / Do Guidance Iteration
              </div>
              <div className="segmented" role="group" aria-label="Guidance Version">
                <button
                  type="button"
                  className={`seg-btn ${guidanceVersion === 'v1' ? 'active' : ''}`}
                  onClick={() => setGuidanceVersion('v1')}
                >
                  Guidance v1 (Baseline)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${guidanceVersion === 'v2' ? 'active' : ''}`}
                  onClick={() => setGuidanceVersion('v2')}
                >
                  Guidance v2 (Updated)
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                Opt-In Memory Enrichment (Zero-Retention Default)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${memoryEnabled ? 'btn-primary' : ''}`}
                  onClick={() => setMemoryEnabled((v) => !v)}
                >
                  <Database size={14} />
                  Opt-In Memory: {memoryEnabled ? 'ON' : 'OFF (Default)'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={loadAliasSample}
                  title="Load legacy tenant alias fields (e.g., WEC-QAP / InvLn#) to observe Opt-In Memory enrichment"
                >
                  Load Tenant Alias Sample
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${hasInjection ? 'btn-danger-outline' : ''}`}
              onClick={toggleAdversarialInjection}
            >
              <ShieldAlert size={14} />
              {hasInjection ? 'Remove Adversarial Override' : 'Inject Adversarial Override'}
            </button>
          </div>
        </div>

        {/* Live Guidance v1 -> v2 Diff Banner */}
        {hasVersionDiff && (
          <div className="banner banner-amber" style={{ marginTop: 14 }}>
            <div style={{ width: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  marginBottom: 8,
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '13px' }}>
                  <GitCompare size={16} />
                  Guidance v1 -&gt; v2 Live Diff Detected — Delivered Deficiency Prevented
                </div>
                <span className="badge badge-amber">
                  Viewing: {guidanceVersion === 'v1' ? 'v1 (Baseline)' : 'v2 (Updated)'}
                </span>
              </div>

              <div className="diff-box">
                <div className="diff-pane">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B' }}>
                      GUIDANCE v1 (BASELINE)
                    </span>
                    <span className={decisionBadgeClass(v1Result.decision)}>
                      {decisionLabel(v1Result.decision)}
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    {v1Result.deficiency_count} deficiency flag(s). Checks executed:{' '}
                    <span className="mono">{v1Result.verification_checks.map((c) => c.rule_id).join(', ')}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', color: '#B45309' }}>
                  <ArrowRight size={20} />
                </div>

                <div className="diff-pane" style={{ borderColor: '#F59E0B' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#92400E' }}>
                      GUIDANCE v2 (UPDATED)
                    </span>
                    <span className={decisionBadgeClass(v2Result.decision)}>
                      {decisionLabel(v2Result.decision)}
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    {newV2Failures.length > 0 ? (
                      <>
                        Caught{' '}
                        <strong className="mono" style={{ color: '#B91C1C' }}>
                          {newV2Failures.map((f) => f.rule_id).join(', ')}
                        </strong>
                        : {newV2Failures[0].detail}
                      </>
                    ) : (
                      activePreset.v1VsV2Note
                    )}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 8, fontSize: '12px', color: '#78350F' }}>
                {activePreset.v1VsV2Note}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Main Split Workspace */}
      <div className="grid-2-asym">
        {/* Left Column: Document + Reference Record + JSON Schema */}
        <div className="stack-lg">
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <FileText size={16} color="#1D4ED8" />
                  Live Incoming Document Packet
                </h3>
                <p className="card-subtitle">
                  Edit any line below to test Split, Classify, Extract, Tabulate, Verify, and Analyze in real time.
                </p>
              </div>
              <span className="badge badge-slate mono tabular">
                {activeResult.zero_retention_telemetry.input_bytes} bytes
              </span>
            </div>

            <textarea
              className="textarea"
              rows={17}
              value={documentText}
              onChange={(e) => setDocumentText(e.target.value)}
              aria-label="Live incoming enterprise document text"
            />

            <div style={{ marginTop: 14 }}>
              <div className="field-label">ERP / Core System Reference Record (Reconciliation Target)</div>
              <div className="grid-2" style={{ gap: 10 }}>
                {Object.entries(referenceRecord).map(([k, v]) => (
                  <div key={k}>
                    <label
                      htmlFor={`ref-${k}`}
                      className="mono"
                      style={{ display: 'block', fontSize: '11px', color: '#64748B', marginBottom: 3 }}
                    >
                      {k}
                    </label>
                    <input
                      id={`ref-${k}`}
                      type={typeof v === 'number' ? 'number' : 'text'}
                      className="input input-compact mono"
                      value={v}
                      onChange={(e) => updateRefValue(k, e.target.value)}
                    />
                  </div>
                ))}
                <div>
                  <label
                    htmlFor="tenant-scope-input"
                    className="mono"
                    style={{ display: 'block', fontSize: '11px', color: '#64748B', marginBottom: 3 }}
                  >
                    tenant_id
                  </label>
                  <input
                    id="tenant-scope-input"
                    type="text"
                    className="input input-compact mono"
                    value={tenantId}
                    onChange={(e) => setTenantId(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Compiled JSON Schema Inspector */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Braces size={16} color="#1D4ED8" />
                  Compiled JSON Schema Inspector
                </h3>
                <p className="card-subtitle">
                  Draft 2020-12 strict output contract with field criticality weights (x10).
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowSchema((s) => !s)}
              >
                {showSchema ? 'Hide Schema' : 'Show Schema'}
              </button>
            </div>

            {showSchema && (
              <div className="stack-sm">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Property</th>
                        <th>Type</th>
                        <th>Weight</th>
                        <th>Required</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(blueprint.json_schema.properties).map(([prop, def]) => {
                        const isReq = blueprint.json_schema.required.includes(prop);
                        return (
                          <tr key={prop}>
                            <td className="mono" style={{ fontWeight: 600 }}>
                              {prop}
                            </td>
                            <td>
                              <span className="badge badge-slate mono">{def.type}</span>
                            </td>
                            <td className="tabular">{(def.criticality_weight_x10 / 10).toFixed(1)}x</td>
                            <td>
                              {isReq ? (
                                <span className="badge badge-cobalt">REQUIRED</span>
                              ) : (
                                <span className="badge badge-slate">OPTIONAL</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <pre className="code-block" style={{ maxHeight: 210 }}>
                  {JSON.stringify(blueprint.json_schema, null, 2)}
                </pre>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: 6-Action Pipeline, Verification, Citations, Pega JSON, Telemetry */}
        <div className="stack-lg">
          {/* Decision Hero Banner */}
          <section
            className={`banner ${
              activeResult.decision === 'STP_APPROVED'
                ? 'banner-emerald'
                : activeResult.decision === 'HITL_COMPLIANCE_ESCALATION'
                ? 'banner-crimson'
                : 'banner-amber'
            }`}
          >
            <div style={{ flex: '1 1 320px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className={`${decisionBadgeClass(activeResult.decision)} badge-lg`}>
                  {activeResult.decision === 'STP_APPROVED' ? (
                    <CheckCircle2 size={15} />
                  ) : activeResult.decision === 'HITL_COMPLIANCE_ESCALATION' ? (
                    <XCircle size={15} />
                  ) : (
                    <AlertTriangle size={15} />
                  )}
                  {decisionLabel(activeResult.decision)}
                </span>
                <span className="badge badge-slate mono">{activeResult.pega_payload.pxObjClass}</span>
                <span className="badge badge-slate mono">{activeResult.pega_payload.pyID}</span>
              </div>
              <div style={{ fontSize: '13px', fontWeight: 500 }}>{activeResult.rationale}</div>
            </div>
          </section>

          {/* 6-Action Execution Pipeline */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Cpu size={16} color="#1D4ED8" />
                  6-Action Execution Pipeline
                </h3>
                <p className="card-subtitle">
                  Deterministic orchestration across Split -&gt; Classify -&gt; Extract -&gt; Tabulate -&gt; Verify -&gt; Analyze.
                </p>
              </div>
              <span className="badge badge-cobalt">Stage: {blueprint.promotion_stage}</span>
            </div>

            <div className="pipeline-grid">
              {actionSummaries.map((step) => (
                <div key={step.name} className={`pipeline-step ${step.tone}`}>
                  <div className="pipeline-step-num">Action 0{step.order}</div>
                  <div className="pipeline-step-name">{step.name}</div>
                  <div className="pipeline-step-stat">{step.stat}</div>
                  <div style={{ fontSize: '11px', color: '#64748B', wordBreak: 'break-word' }}>
                    {step.detail}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Verification Rules Table */}
          <section className="card">
            <div className="card-header">
              <h3 className="card-title">
                <ShieldCheck size={16} color="#059669" />
                Verification Rules Engine ({activeResult.verification_checks.length} checks)
              </h3>
              <span
                className={`badge ${
                  activeResult.deficiency_count === 0 ? 'badge-emerald' : 'badge-crimson'
                }`}
              >
                {activeResult.deficiency_count} Deficienc{activeResult.deficiency_count === 1 ? 'y' : 'ies'}
              </span>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rule ID</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Evaluation Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {activeResult.verification_checks.map((chk) => (
                    <tr key={chk.rule_id} className={!chk.passed ? 'row-danger' : undefined}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {chk.rule_id}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            chk.severity === 'CRITICAL'
                              ? 'badge-crimson'
                              : chk.severity === 'HIGH'
                              ? 'badge-amber'
                              : 'badge-slate'
                          }`}
                        >
                          {chk.severity}
                        </span>
                      </td>
                      <td>
                        {chk.passed ? (
                          <span className="badge badge-emerald">
                            <CheckCircle2 size={12} /> PASS
                          </span>
                        ) : (
                          <span className="badge badge-crimson">
                            <XCircle size={12} /> FAIL
                          </span>
                        )}
                      </td>
                      <td>{chk.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Extracted Fields & Page/Line Citations */}
          <section className="card">
            <div className="card-header">
              <h3 className="card-title">
                <FileText size={16} color="#1D4ED8" />
                Extracted Fields &amp; Page/Line Citations
              </h3>
              <span className="badge badge-cobalt tabular">
                {activeResult.citations.length} Grounded Citations
              </span>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Normalized Value</th>
                    <th>Location</th>
                    <th>Source Quote</th>
                  </tr>
                </thead>
                <tbody>
                  {activeResult.citations.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ color: '#64748B', textAlign: 'center', padding: 18 }}>
                        No structured fields matched. Check document syntax or enable Opt-In Memory for tenant alias headers.
                      </td>
                    </tr>
                  ) : (
                    activeResult.citations.map((cit) => (
                      <tr key={cit.field}>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {cit.field}
                        </td>
                        <td className="mono" style={{ fontWeight: 700, color: '#1E40AF' }}>
                          {cit.value}
                        </td>
                        <td>
                          <span className="badge badge-slate tabular">
                            P{cit.page} : L{cit.line}
                          </span>
                        </td>
                        <td className="mono" style={{ fontSize: '11.5px', color: '#475569' }}>
                          {cit.quote}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Pega Platform pxObjClass JSON Contract */}
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Braces size={16} color="#1D4ED8" />
                  Pega Platform <code style={{ fontSize: 13 }}>pxObjClass</code> JSON Contract
                </h3>
                <p className="card-subtitle">
                  Drop-in case payload for Pega Constellation / Blueprint Case Management integration.
                </p>
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={copyPegaJson}>
                {copiedPega ? <Check size={14} /> : <Copy size={14} />}
                {copiedPega ? 'Copied Pega JSON' : 'Copy Pega JSON'}
              </button>
            </div>
            <pre className="code-block">{JSON.stringify(activeResult.pega_payload, null, 2)}</pre>
          </section>

          {/* Zero-Retention Telemetry Envelope */}
          <section className="card card-compact">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <h3 className="card-title">
                <Lock size={15} color="#059669" />
                Zero-Retention Telemetry Envelope
              </h3>
              <span className="badge badge-emerald">PII STORED: FALSE</span>
            </div>
            <div className="grid-4" style={{ gap: 10 }}>
              <div className="kpi-card">
                <div className="kpi-label">Tenant Scope</div>
                <div className="mono" style={{ fontWeight: 700, fontSize: 13.5 }}>
                  {activeResult.zero_retention_telemetry.tenant_id}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Retention Mode</div>
                <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: '#047857' }}>
                  {activeResult.zero_retention_telemetry.retention_mode}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Memory Opt-In</div>
                <div className="mono" style={{ fontWeight: 700, fontSize: 13.5 }}>
                  {String(activeResult.zero_retention_telemetry.memory_opt_in).toUpperCase()}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Content SHA-256</div>
                <div
                  className="mono"
                  style={{ fontWeight: 700, fontSize: 11.5, color: '#1E40AF', overflow: 'hidden', textOverflow: 'ellipsis' }}
                  title={activeResult.zero_retention_telemetry.content_sha256}
                >
                  {activeResult.zero_retention_telemetry.content_sha256.slice(0, 16)}...
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
