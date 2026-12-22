import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Globe,
  Lock,
  Rocket,
  ShieldCheck,
  ShieldX,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { checkUpgradePromotionGate, rankGefModels } from '../engine/core';
import {
  GEF_PROFILES,
  UPGRADE_SCENARIOS,
  formatBps,
  formatCents,
  type GefProfilePreset,
  type UpgradeScenarioPreset,
} from '../engine/presets';
import type { GefRankingInput, UpgradeGateInput } from '../engine/types';

const LABEL_OFFSETS: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' }> = {
  'bedrock-claude-sonnet-4': { dx: -16, dy: -12, anchor: 'end' },
  'vertex-gemini-2.5-pro': { dx: -10, dy: -10, anchor: 'end' },
  'azure-gpt-4o': { dx: -10, dy: 16, anchor: 'end' },
  'bedrock-claude-haiku-4': { dx: 10, dy: -8, anchor: 'start' },
  'byom-vpc-qwen-72b': { dx: 10, dy: 4, anchor: 'start' },
  'bedrock-llama-3.3-70b': { dx: 10, dy: 14, anchor: 'start' },
};

const SHORT_NAMES: Record<string, string> = {
  'bedrock-claude-sonnet-4': 'Claude Sonnet 4',
  'vertex-gemini-2.5-pro': 'Gemini 2.5 Pro',
  'azure-gpt-4o': 'GPT-4o (Azure)',
  'bedrock-claude-haiku-4': 'Claude Haiku 4',
  'byom-vpc-qwen-72b': 'BYOM Qwen-72B',
  'bedrock-llama-3.3-70b': 'Llama 3.3 70B',
};

export default function GefTab() {
  const [activeProfileId, setActiveProfileId] = useState<string>(GEF_PROFILES[0].id);
  const [gefInput, setGefInput] = useState<GefRankingInput>({ ...GEF_PROFILES[0].input });

  const [activeScenarioId, setActiveScenarioId] = useState<string>(UPGRADE_SCENARIOS[0].id);
  const [upgradeInput, setUpgradeInput] = useState<UpgradeGateInput>(() => ({
    ...UPGRADE_SCENARIOS[0].input,
    baseline_metrics: { ...UPGRADE_SCENARIOS[0].input.baseline_metrics },
    candidate_metrics: { ...UPGRADE_SCENARIOS[0].input.candidate_metrics },
    policy: { ...UPGRADE_SCENARIOS[0].input.policy },
  }));
  const [copiedSha, setCopiedSha] = useState<boolean>(false);

  const gefResult = useMemo(() => rankGefModels(gefInput), [gefInput]);
  const upgradeResult = useMemo(() => checkUpgradePromotionGate(upgradeInput), [upgradeInput]);

  const totalWeight = Math.max(
    1,
    gefInput.weight_accuracy +
      gefInput.weight_speed +
      gefInput.weight_cost +
      gefInput.weight_consistency
  );

  function applyProfile(profile: GefProfilePreset) {
    setActiveProfileId(profile.id);
    setGefInput({ ...profile.input });
  }

  function applyUpgradeScenario(scenario: UpgradeScenarioPreset) {
    setActiveScenarioId(scenario.id);
    setUpgradeInput({
      ...scenario.input,
      baseline_metrics: { ...scenario.input.baseline_metrics },
      candidate_metrics: { ...scenario.input.candidate_metrics },
      policy: { ...scenario.input.policy },
    });
  }

  async function copyApprovalSha() {
    try {
      await navigator.clipboard.writeText(upgradeResult.approval_sha256);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      setCopiedSha(false);
    }
  }

  // Pareto SVG Geometry (Accuracy vs Cost per 1K docs)
  const W = 540;
  const H = 295;
  const padL = 56;
  const padR = 24;
  const padT = 24;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // X: Cost 100c ($1.00) .. 950c ($9.50)
  const xForCost = (cents: number) => padL + ((cents - 100) / (950 - 100)) * plotW;
  // Y: Accuracy 8700 (87%) .. 9800 (98%)
  const yForAcc = (bps: number) => padT + plotH - ((bps - 8700) / (9800 - 8700)) * plotH;

  const paretoFrontierPoints = useMemo(() => {
    const byCost = [...gefResult.ranked_models].sort(
      (a, b) => a.cost_per_1k_cents - b.cost_per_1k_cents || b.accuracy_bps - a.accuracy_bps
    );
    const frontier2d: typeof byCost = [];
    let bestAcc = -1;
    for (const m of byCost) {
      if (m.accuracy_bps > bestAcc) {
        frontier2d.push(m);
        bestAcc = m.accuracy_bps;
      }
    }
    return frontier2d
      .map((m) => `${xForCost(m.cost_per_1k_cents).toFixed(1)},${yForAcc(m.accuracy_bps).toFixed(1)}`)
      .join(' ');
  }, [gefResult.ranked_models]);

  const isApproved = upgradeResult.status === 'PROMOTE_APPROVED';

  return (
    <div className="stack-lg">
      {/* PART 1: GEF Multi-Model Configurator */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Cpu size={17} color="#1D4ED8" />
              GenAI Efficacy Framework (GEF) — Multi-Cloud Model Configurator
            </h2>
            <p className="card-subtitle">
              Empirically score models across AWS Bedrock, Azure OpenAI, GCP Vertex AI, and private customer VPC (BYOM) by business priority, data residency, and zero-retention guarantees.
            </p>
          </div>
          {gefResult.recommended_model_id && (
            <span className="badge badge-emerald badge-lg">
              <Award size={14} /> #1 Recommended: {SHORT_NAMES[gefResult.recommended_model_id] ?? gefResult.recommended_model_id}
            </span>
          )}
        </div>

        {/* Quick Profiles */}
        <div className="pill-row" style={{ marginBottom: 16 }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
            WORKLOAD PROFILES:
          </span>
          {GEF_PROFILES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset-btn ${activeProfileId === p.id ? 'active' : ''}`}
              onClick={() => applyProfile(p)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* 4 Weight Sliders */}
        <div className="grid-4" style={{ marginBottom: 14 }}>
          {(
            [
              ['weight_accuracy', 'Accuracy Weight', '#1D4ED8'],
              ['weight_speed', 'Speed Weight', '#059669'],
              ['weight_cost', 'Cost Efficiency Weight', '#D97706'],
              ['weight_consistency', 'Consistency Weight', '#7C3AED'],
            ] as const
          ).map(([key, label, color]) => {
            const val = gefInput[key];
            const pctShare = Math.round((val / totalWeight) * 100);
            return (
              <div key={key} className="kpi-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="kpi-label">{label}</span>
                  <strong className="mono tabular" style={{ color, fontSize: 13 }}>
                    {val} ({pctShare}%)
                  </strong>
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min={0}
                  max={100}
                  step={5}
                  value={val}
                  onChange={(e) => {
                    setActiveProfileId('custom');
                    setGefInput((prev) => ({ ...prev, [key]: Number(e.target.value) }));
                  }}
                  aria-label={label}
                />
              </div>
            );
          })}
        </div>

        {/* Enterprise Constraints Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
            padding: '10px 14px',
            background: '#F8FAFC',
            borderRadius: 10,
            border: '1px solid #E2E8F0',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Globe size={15} color="#475569" />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>Region Residency:</span>
            <div className="segmented" role="group" aria-label="Region constraint">
              {(['ANY', 'us-east-1', 'eu-central-1'] as const).map((region) => (
                <button
                  key={region}
                  type="button"
                  className={`seg-btn ${gefInput.required_region === region ? 'active' : ''}`}
                  onClick={() => {
                    setActiveProfileId('custom');
                    setGefInput((prev) => ({ ...prev, required_region: region }));
                  }}
                >
                  {region}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${gefInput.require_zero_retention ? 'btn-emerald' : ''}`}
            onClick={() => {
              setActiveProfileId('custom');
              setGefInput((prev) => ({
                ...prev,
                require_zero_retention: !prev.require_zero_retention,
              }));
            }}
          >
            <Lock size={13} />
            Zero Retention: {gefInput.require_zero_retention ? 'REQUIRED' : 'Optional'}
          </button>

          <button
            type="button"
            className={`btn btn-sm ${gefInput.require_multimodal ? 'btn-primary' : ''}`}
            onClick={() => {
              setActiveProfileId('custom');
              setGefInput((prev) => ({
                ...prev,
                require_multimodal: !prev.require_multimodal,
              }));
            }}
          >
            <Sparkles size={13} />
            Multimodal Vision/PDF: {gefInput.require_multimodal ? 'REQUIRED' : 'Any'}
          </button>

          {gefResult.filtered_out_ids.length > 0 && (
            <span className="badge badge-amber">
              Excluded ({gefResult.filtered_out_ids.length}): {gefResult.filtered_out_ids.join(', ')}
            </span>
          )}
        </div>
      </section>

      {/* Ranked Scorecard + Pareto Frontier Scatter */}
      <div className="grid-2-asym">
        {/* SVG Accuracy vs Cost Pareto Frontier */}
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Sliders size={16} color="#1D4ED8" />
                Accuracy vs. Cost Pareto Frontier
              </h3>
              <p className="card-subtitle">
                Upper-left quadrant = higher accuracy at lower unit cost per 1,000 documents.
              </p>
            </div>
            <span className="badge badge-cobalt">
              {gefResult.ranked_models.filter((m) => m.pareto_optimal).length} Pareto Optimal
            </span>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            width="100%"
            role="img"
            aria-label="Accuracy versus Cost Pareto Frontier scatter plot"
            style={{ display: 'block', background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}
          >
            {/* Horizontal gridlines (Accuracy %) */}
            {[8800, 9000, 9200, 9400, 9600, 9800].map((acc) => {
              const y = yForAcc(acc);
              return (
                <g key={acc}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fill="#64748B" fontSize="10.5">
                    {(acc / 100).toFixed(0)}%
                  </text>
                </g>
              );
            })}

            {/* Vertical gridlines (Cost / 1K docs) */}
            {[200, 400, 600, 800].map((c) => {
              const x = xForCost(c);
              return (
                <g key={c}>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#E2E8F0" strokeWidth="1" />
                  <text x={x} y={padT + plotH + 18} textAnchor="middle" fill="#64748B" fontSize="10.5">
                    ${(c / 100).toFixed(0)}
                  </text>
                </g>
              );
            })}

            <text
              x={padL + plotW / 2}
              y={H - 8}
              textAnchor="middle"
              fill="#475569"
              fontSize="11"
              fontWeight="600"
            >
              Cost per 1,000 Documents (USD — Lower is Better)
            </text>

            {/* Pareto Frontier Dashed Curve */}
            {paretoFrontierPoints && (
              <polyline
                fill="none"
                stroke="#059669"
                strokeWidth="2"
                strokeDasharray="5 4"
                points={paretoFrontierPoints}
              />
            )}

            {/* Eligible Model Points */}
            {gefResult.ranked_models.map((m) => {
              const cx = xForCost(m.cost_per_1k_cents);
              const cy = yForAcc(m.accuracy_bps);
              const isTop = m.rank === 1;
              const offset = LABEL_OFFSETS[m.model_id] ?? { dx: 8, dy: -6, anchor: 'start' as const };
              return (
                <g key={m.model_id}>
                  {isTop && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r="12"
                      fill="rgba(29, 78, 216, 0.16)"
                      stroke="#1D4ED8"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isTop ? 6.5 : 5.5}
                    fill={isTop ? '#1D4ED8' : m.pareto_optimal ? '#059669' : '#64748B'}
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                  />
                  <text
                    x={cx + offset.dx}
                    y={cy + offset.dy}
                    textAnchor={offset.anchor}
                    fill={isTop ? '#1E3A8A' : '#1E293B'}
                    fontSize="10.5"
                    fontWeight={isTop ? '700' : '600'}
                  >
                    {isTop ? `#1 ` : ''}
                    {SHORT_NAMES[m.model_id] ?? m.model_id}
                  </text>
                </g>
              );
            })}

            {/* Legend */}
            <g transform={`translate(${W - 196}, ${padT + plotH - 54})`}>
              <rect x="0" y="0" width="166" height="46" rx="6" fill="#FFFFFF" stroke="#E2E8F0" />
              <circle cx="14" cy="14" r="5" fill="#1D4ED8" />
              <text x="25" y="18" fill="#0F172A" fontSize="10.5" fontWeight="600">
                #1 Ranked Model
              </text>
              <circle cx="14" cy="32" r="5" fill="#059669" />
              <text x="25" y="36" fill="#0F172A" fontSize="10.5" fontWeight="600">
                Pareto Frontier
              </text>
            </g>
          </svg>
        </section>

        {/* Ranked 6-Model Scorecard Table */}
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Award size={16} color="#059669" />
                Ranked Multi-Host Model Scorecard ({gefResult.eligible_count} Eligible)
              </h3>
              <p className="card-subtitle">
                Deterministic basis-point scoring across Bedrock, Azure OpenAI, Vertex AI, and Private VPC.
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Model &amp; Cloud Host</th>
                  <th>Composite</th>
                  <th>Accuracy</th>
                  <th>Consistency</th>
                  <th>P95 Lat</th>
                  <th>Cost / 1K</th>
                  <th>Frontier</th>
                </tr>
              </thead>
              <tbody>
                {gefResult.ranked_models.map((m) => (
                  <tr key={m.model_id} className={m.rank === 1 ? 'row-highlight' : undefined}>
                    <td>
                      <span
                        className={`badge tabular ${
                          m.rank === 1 ? 'badge-cobalt' : 'badge-slate'
                        }`}
                      >
                        #{m.rank}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0F172A' }}>{m.display_name}</div>
                      <div style={{ fontSize: 11, color: '#64748B' }}>
                        {m.provider_host} · {m.regions.join(', ')}
                      </div>
                    </td>
                    <td className="mono tabular" style={{ fontWeight: 700, color: '#1D4ED8' }}>
                      {formatBps(m.composite_score_bps, 2)}
                    </td>
                    <td className="mono tabular">{formatBps(m.accuracy_bps, 1)}</td>
                    <td className="mono tabular">{formatBps(m.consistency_bps, 1)}</td>
                    <td className="mono tabular">{m.p95_latency_ms} ms</td>
                    <td className="mono tabular">{formatCents(m.cost_per_1k_cents)}</td>
                    <td>
                      {m.pareto_optimal ? (
                        <span className="badge badge-emerald">Pareto Optimal</span>
                      ) : (
                        <span className="badge badge-slate">Dominated</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* PART 2: Actionless Upgrade Sandbox -> QA -> Production Promotion Gate */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Rocket size={17} color="#1D4ED8" />
              &ldquo;Actionless Upgrade&rdquo; — Sandbox -&gt; QA -&gt; Production Promotion Gate
            </h2>
            <p className="card-subtitle">
              Replay production golden sets when swapping frontier models or prompts; cryptographically sign safe promotions or block regressions before they reach Pega Production.
            </p>
          </div>
          <div className="stage-track">
            <span className="stage-node done">SANDBOX</span>
            <ArrowRight size={14} color="#64748B" />
            <span className={`stage-node ${isApproved ? 'done' : 'blocked'}`}>
              {isApproved ? 'QA VERIFIED' : 'SANDBOX HOLD'}
            </span>
            <ArrowRight size={14} color="#64748B" />
            <span className={`stage-node ${isApproved ? 'done' : ''}`}>PRODUCTION</span>
          </div>
        </div>

        {/* 4 Enterprise Upgrade Scenarios */}
        <div className="pill-row" style={{ marginBottom: 16 }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
            UPGRADE SCENARIOS:
          </span>
          {UPGRADE_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`preset-btn ${activeScenarioId === sc.id ? 'active' : ''}`}
              onClick={() => applyUpgradeScenario(sc)}
            >
              {sc.label}
            </button>
          ))}
        </div>

        {/* Gate Status Banner */}
        <div className={`banner ${isApproved ? 'banner-emerald' : 'banner-crimson'}`} style={{ marginBottom: 16 }}>
          <div style={{ flex: '1 1 420px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className={`badge badge-lg ${isApproved ? 'badge-emerald' : 'badge-crimson'}`}>
                {isApproved ? <ShieldCheck size={15} /> : <ShieldX size={15} />}
                {upgradeResult.status}
              </span>
              <span className="badge badge-slate mono">
                Target Stage: {upgradeResult.target_stage}
              </span>
              <span className="badge badge-slate mono">
                {upgradeInput.baseline_version} -&gt; {upgradeInput.candidate_version}
              </span>
            </div>

            {upgradeResult.block_reasons.length > 0 ? (
              <div style={{ fontSize: 12.5 }}>
                <strong>Blocking Policy Violations ({upgradeResult.block_reasons.length}):</strong>{' '}
                <span className="mono">{upgradeResult.block_reasons.join(' | ')}</span>
              </div>
            ) : (
              <div style={{ fontSize: 12.5 }}>
                Candidate passed all accuracy, consistency, P95 latency SLA, unit cost budget, zero-retention, and zero-critical-regression gates. Approved for Actionless Upgrade to Production.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span
                className={`badge tabular ${
                  upgradeResult.accuracy_delta_bps >= 0 ? 'badge-emerald' : 'badge-crimson'
                }`}
              >
                Acc Δ: {upgradeResult.accuracy_delta_bps >= 0 ? '+' : ''}
                {formatBps(upgradeResult.accuracy_delta_bps, 2)}
              </span>
              <span
                className={`badge tabular ${
                  upgradeResult.cost_delta_cents <= 0 ? 'badge-emerald' : 'badge-amber'
                }`}
              >
                Cost Δ: {upgradeResult.cost_delta_cents >= 0 ? '+' : ''}
                {formatCents(upgradeResult.cost_delta_cents)}
              </span>
              <span
                className={`badge tabular ${
                  upgradeResult.latency_delta_ms <= 0 ? 'badge-emerald' : 'badge-amber'
                }`}
              >
                Lat Δ: {upgradeResult.latency_delta_ms >= 0 ? '+' : ''}
                {upgradeResult.latency_delta_ms} ms
              </span>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="mono" style={{ fontSize: 11 }}>
                SHA-256: {upgradeResult.approval_sha256.slice(0, 24)}...
              </span>
              <button type="button" className="btn btn-sm" onClick={copyApprovalSha}>
                {copiedSha ? <Check size={12} /> : <Copy size={12} />}
                {copiedSha ? 'Copied' : 'Copy Digest'}
              </button>
            </div>
          </div>
        </div>

        {/* Live Candidate Sliders */}
        <div className="grid-3">
          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="kpi-label">Candidate Accuracy</span>
              <strong className="mono tabular" style={{ color: '#1D4ED8' }}>
                {formatBps(upgradeInput.candidate_metrics.accuracy_bps, 2)}
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={8500}
              max={9900}
              step={10}
              value={upgradeInput.candidate_metrics.accuracy_bps}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setUpgradeInput((prev) => ({
                  ...prev,
                  candidate_metrics: { ...prev.candidate_metrics, accuracy_bps: Number(e.target.value) },
                }));
              }}
              aria-label="Candidate accuracy"
            />
            <div className="kpi-meta tabular">
              Policy floor: {formatBps(upgradeInput.policy.min_accuracy_bps, 1)} | Baseline:{' '}
              {formatBps(upgradeInput.baseline_metrics.accuracy_bps, 1)}
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="kpi-label">Candidate Consistency</span>
              <strong className="mono tabular" style={{ color: '#7C3AED' }}>
                {formatBps(upgradeInput.candidate_metrics.consistency_bps, 2)}
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={8400}
              max={9900}
              step={10}
              value={upgradeInput.candidate_metrics.consistency_bps}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setUpgradeInput((prev) => ({
                  ...prev,
                  candidate_metrics: {
                    ...prev.candidate_metrics,
                    consistency_bps: Number(e.target.value),
                  },
                }));
              }}
              aria-label="Candidate consistency"
            />
            <div className="kpi-meta tabular">
              Policy floor: {formatBps(upgradeInput.policy.min_consistency_bps, 1)}
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="kpi-label">Candidate P95 Latency</span>
              <strong className="mono tabular">
                {upgradeInput.candidate_metrics.p95_latency_ms} ms
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={500}
              max={5500}
              step={50}
              value={upgradeInput.candidate_metrics.p95_latency_ms}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setUpgradeInput((prev) => ({
                  ...prev,
                  candidate_metrics: {
                    ...prev.candidate_metrics,
                    p95_latency_ms: Number(e.target.value),
                  },
                }));
              }}
              aria-label="Candidate P95 latency"
            />
            <div className="kpi-meta tabular">
              SLA cap: {upgradeInput.policy.max_latency_ms} ms
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="kpi-label">Candidate Cost / 1K Docs</span>
              <strong className="mono tabular">
                {formatCents(upgradeInput.candidate_metrics.cost_per_1k_cents)}
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={150}
              max={1500}
              step={10}
              value={upgradeInput.candidate_metrics.cost_per_1k_cents}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setUpgradeInput((prev) => ({
                  ...prev,
                  candidate_metrics: {
                    ...prev.candidate_metrics,
                    cost_per_1k_cents: Number(e.target.value),
                  },
                }));
              }}
              aria-label="Candidate cost per 1K documents"
            />
            <div className="kpi-meta tabular">
              Budget cap: {formatCents(upgradeInput.policy.max_cost_per_1k_cents)}
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="kpi-label">Critical Regressions</span>
              <strong
                className="mono tabular"
                style={{
                  color: upgradeInput.candidate_metrics.critical_regressions > 0 ? '#DC2626' : '#059669',
                }}
              >
                {upgradeInput.candidate_metrics.critical_regressions}
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={5}
              step={1}
              value={upgradeInput.candidate_metrics.critical_regressions}
              onChange={(e) => {
                setActiveScenarioId('custom');
                setUpgradeInput((prev) => ({
                  ...prev,
                  candidate_metrics: {
                    ...prev.candidate_metrics,
                    critical_regressions: Number(e.target.value),
                  },
                }));
              }}
              aria-label="Critical regressions count"
            />
            <div className="kpi-meta">Max allowed: {upgradeInput.policy.max_critical_regressions}</div>
          </div>

          <div className="kpi-card" style={{ justifyContent: 'space-between' }}>
            <div className="kpi-label">Contractual Zero Data Retention</div>
            <button
              type="button"
              className={`btn btn-sm ${
                upgradeInput.candidate_metrics.zero_retention ? 'btn-emerald' : 'btn-danger-outline'
              }`}
              onClick={() => {
                setActiveScenarioId('custom');
                setUpgradeInput((prev) => ({
                  ...prev,
                  candidate_metrics: {
                    ...prev.candidate_metrics,
                    zero_retention: !prev.candidate_metrics.zero_retention,
                  },
                }));
              }}
            >
              {upgradeInput.candidate_metrics.zero_retention ? (
                <>
                  <CheckCircle2 size={14} /> Enabled (Compliant)
                </>
              ) : (
                <>
                  <ShieldX size={14} /> Disabled (Violation)
                </>
              )}
            </button>
            <div className="kpi-meta">Required for regulated Fisent deployments</div>
          </div>
        </div>
      </section>
    </div>
  );
}
