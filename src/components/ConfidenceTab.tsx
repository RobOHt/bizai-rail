import { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Scale,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { scoreConfidenceTriage } from '../engine/core';
import {
  CALIBRATION_CURVE_500,
  CONFIDENCE_PRESETS,
  formatBps,
  type ConfidencePreset,
} from '../engine/presets';
import type { ConfidenceFieldInput, SemanticConfidence } from '../engine/types';

function semanticBadgeClass(rating: SemanticConfidence): string {
  if (rating === 'VERY_HIGH' || rating === 'HIGH') return 'badge badge-emerald badge-lg';
  if (rating === 'MEDIUM') return 'badge badge-amber badge-lg';
  return 'badge badge-crimson badge-lg';
}

function interpolateCalibration(thresholdPct: number): {
  falseNegativeRiskPct: number;
  humanReviewDragPct: number;
} {
  const pts = CALIBRATION_CURVE_500;
  if (thresholdPct <= pts[0].thresholdPct) return pts[0];
  if (thresholdPct >= pts[pts.length - 1].thresholdPct) return pts[pts.length - 1];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (thresholdPct >= a.thresholdPct && thresholdPct <= b.thresholdPct) {
      const t = (thresholdPct - a.thresholdPct) / (b.thresholdPct - a.thresholdPct);
      return {
        falseNegativeRiskPct: a.falseNegativeRiskPct + t * (b.falseNegativeRiskPct - a.falseNegativeRiskPct),
        humanReviewDragPct: a.humanReviewDragPct + t * (b.humanReviewDragPct - a.humanReviewDragPct),
      };
    }
  }
  return pts[pts.length - 1];
}

export default function ConfidenceTab() {
  const [activePresetId, setActivePresetId] = useState<string>(CONFIDENCE_PRESETS[0].id);
  const [fields, setFields] = useState<ConfidenceFieldInput[]>(() =>
    CONFIDENCE_PRESETS[0].fields.map((f) => ({ ...f, peer_values: [...f.peer_values] }))
  );
  const [stpThresholdBps, setStpThresholdBps] = useState<number>(CONFIDENCE_PRESETS[0].stpThresholdBps);
  const [escalateThresholdBps, setEscalateThresholdBps] = useState<number>(
    CONFIDENCE_PRESETS[0].escalateThresholdBps
  );

  const result = useMemo(
    () =>
      scoreConfidenceTriage({
        fields,
        stp_threshold_bps: stpThresholdBps,
        escalate_threshold_bps: escalateThresholdBps,
      }),
    [fields, stpThresholdBps, escalateThresholdBps]
  );

  function loadPreset(preset: ConfidencePreset) {
    setActivePresetId(preset.id);
    setFields(preset.fields.map((f) => ({ ...f, peer_values: [...f.peer_values] })));
    setStpThresholdBps(preset.stpThresholdBps);
    setEscalateThresholdBps(preset.escalateThresholdBps);
  }

  function updateBaseValue(idx: number, value: string) {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, base_value: value } : f)));
  }

  function updatePeerValue(idx: number, peerIdx: number, value: string) {
    setFields((prev) =>
      prev.map((f, i) => {
        if (i !== idx) return f;
        const nextPeers = [...f.peer_values];
        nextPeers[peerIdx] = value;
        return { ...f, peer_values: nextPeers };
      })
    );
  }

  function updateWeight(idx: number, weightX10: number) {
    setFields((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, criticality_weight_x10: weightX10 } : f))
    );
  }

  function toggleComplianceCritical(idx: number) {
    setFields((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, compliance_critical: !f.compliance_critical } : f))
    );
  }

  const currentStpPct = stpThresholdBps / 100;
  const activeCalib = useMemo(() => interpolateCalibration(currentStpPct), [currentStpPct]);

  // SVG Chart geometry
  const W = 680;
  const H = 250;
  const padL = 56;
  const padR = 26;
  const padT = 24;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xForThreshold = (pct: number) => padL + ((pct - 60) / (98 - 60)) * plotW;
  const yForPct = (val: number) => padT + plotH - (Math.min(70, Math.max(0, val)) / 70) * plotH;

  const fnLinePoints = CALIBRATION_CURVE_500.map(
    (p) => `${xForThreshold(p.thresholdPct).toFixed(1)},${yForPct(p.falseNegativeRiskPct).toFixed(1)}`
  ).join(' ');

  const dragLinePoints = CALIBRATION_CURVE_500.map(
    (p) => `${xForThreshold(p.thresholdPct).toFixed(1)},${yForPct(p.humanReviewDragPct).toFixed(1)}`
  ).join(' ');

  const markerX = xForThreshold(currentStpPct);
  const markerFnY = yForPct(activeCalib.falseNegativeRiskPct);
  const markerDragY = yForPct(activeCalib.humanReviewDragPct);

  const isPenaltyCapped = result.critical_disagreement_fields.length > 0;

  return (
    <div className="stack-lg">
      {/* Top Preset & Threshold Controls */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Scale size={17} color="#1D4ED8" />
              Multi-Model Peer Confidence Rating &amp; HITL Triage Lab
            </h2>
            <p className="card-subtitle">
              Scores field-level agreement across a 4-model peer ensemble using dynamic criticality weights and hard compliance-critical disagreement caps — preventing false STP approvals.
            </p>
          </div>
          <span className={semanticBadgeClass(result.semantic_rating)}>
            Semantic: {result.semantic_rating.replace('_', ' ')}
          </span>
        </div>

        <div className="pill-row" style={{ marginBottom: 16 }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
            ENSEMBLE SCENARIOS:
          </span>
          {CONFIDENCE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-btn ${activePresetId === preset.id ? 'active' : ''}`}
              onClick={() => loadPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid-2" style={{ gap: 18 }}>
          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="kpi-label">
                <Sliders size={13} /> STP Auto-Approval Threshold
              </span>
              <strong className="mono tabular" style={{ color: '#1D4ED8', fontSize: 14 }}>
                {formatBps(stpThresholdBps, 0)}
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={6000}
              max={9800}
              step={100}
              value={stpThresholdBps}
              onChange={(e) => {
                const next = Number(e.target.value);
                setStpThresholdBps(next);
                if (escalateThresholdBps > next - 500) {
                  setEscalateThresholdBps(Math.max(4000, next - 500));
                }
              }}
              aria-label="STP threshold slider"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748B' }}>
              <span>60% (Aggressive STP)</span>
              <span>85% (Recommended)</span>
              <span>98% (Ultra-Conservative)</span>
            </div>
          </div>

          <div className="kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="kpi-label">
                <ShieldAlert size={13} /> HITL Escalation Threshold
              </span>
              <strong className="mono tabular" style={{ color: '#DC2626', fontSize: 14 }}>
                {formatBps(escalateThresholdBps, 0)}
              </strong>
            </div>
            <input
              type="range"
              className="range-slider"
              min={4000}
              max={8000}
              step={100}
              value={escalateThresholdBps}
              onChange={(e) => {
                const next = Number(e.target.value);
                setEscalateThresholdBps(Math.min(next, stpThresholdBps - 500));
              }}
              aria-label="Escalation threshold slider"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748B' }}>
              <span>40%</span>
              <span>55% (Default Floor)</span>
              <span>80%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Hero Score & Routing Readout */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">Routing Decision</div>
          <div style={{ marginTop: 4 }}>
            <span
              className={`badge badge-lg ${
                result.routing_decision === 'STP_APPROVED'
                  ? 'badge-emerald'
                  : result.routing_decision === 'HITL_ESCALATE'
                  ? 'badge-crimson'
                  : 'badge-amber'
              }`}
            >
              {result.routing_decision === 'STP_APPROVED' ? (
                <CheckCircle2 size={14} />
              ) : result.routing_decision === 'HITL_ESCALATE' ? (
                <AlertOctagon size={14} />
              ) : (
                <AlertTriangle size={14} />
              )}
              {result.routing_decision}
            </span>
          </div>
          <div className="kpi-meta">Deterministic policy gate</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Semantic Confidence Rating</div>
          <div style={{ marginTop: 4 }}>
            <span className={semanticBadgeClass(result.semantic_rating)}>
              {result.semantic_rating}
            </span>
          </div>
          <div className="kpi-meta">5-tier enterprise scale</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Weighted Ensemble Score</div>
          <div className="kpi-value tabular">{formatBps(result.weighted_score_bps, 1)}</div>
          <div className="kpi-meta">Before critical-field penalty cap</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Effective Triage Score</div>
          <div
            className="kpi-value tabular"
            style={{
              color:
                result.effective_score_bps >= stpThresholdBps
                  ? '#047857'
                  : result.effective_score_bps < escalateThresholdBps
                  ? '#B91C1C'
                  : '#B45309',
            }}
          >
            {formatBps(result.effective_score_bps, 1)}
          </div>
          <div className="kpi-meta">
            {isPenaltyCapped
              ? 'Capped <= 54.0% due to critical disagreement'
              : 'No critical-field cap triggered'}
          </div>
        </div>
      </div>

      {isPenaltyCapped && (
        <div className="banner banner-crimson">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <AlertOctagon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                Critical-Field Disagreement Cap Triggered on:{' '}
                <span className="mono">{result.critical_disagreement_fields.join(', ')}</span>
              </div>
              <div style={{ fontSize: 12.5, marginTop: 3 }}>
                Even though raw weighted score is{' '}
                <strong className="tabular">{formatBps(result.weighted_score_bps, 1)}</strong>, peer agreement on a compliance-critical or high-weight (&ge;2.5x) field fell below 75%. BizAI deterministically caps effective confidence at{' '}
                <strong className="tabular">{formatBps(result.effective_score_bps, 1)}</strong> and forces{' '}
                <strong>HITL_ESCALATE</strong>.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive 4-Model Peer Ensemble Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Activity size={16} color="#1D4ED8" />
              Interactive 4-Model Peer Ensemble Matrix
            </h3>
            <p className="card-subtitle">
              Edit any model output cell, adjust field criticality weight (0.5x–3.0x), or toggle Compliance-Critical to watch consensus and routing recalculate live.
            </p>
          </div>
          <span className="badge badge-slate">Type-Aware Normalization (Money / ISO Date / Enum / Jaccard)</span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Field &amp; Type</th>
                <th style={{ minWidth: 130 }}>Criticality (0.5x–3.0x)</th>
                <th>Critical</th>
                <th>Base Model</th>
                <th>Claude Sonnet</th>
                <th>GPT-4o</th>
                <th>Gemini Pro</th>
                <th>Peer Score</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((f, idx) => {
                const fr = result.field_results[idx];
                const isCritDisagree = fr?.critical_disagreement ?? false;
                return (
                  <tr key={f.name} className={isCritDisagree ? 'row-danger' : undefined}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>
                        {f.name}
                      </div>
                      <span className="badge badge-slate mono" style={{ marginTop: 3 }}>
                        {f.field_type}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="range"
                          className="range-slider"
                          min={5}
                          max={30}
                          step={5}
                          value={f.criticality_weight_x10}
                          onChange={(e) => updateWeight(idx, Number(e.target.value))}
                          aria-label={`${f.name} criticality weight`}
                        />
                        <span className="mono tabular" style={{ fontWeight: 700, minWidth: 34 }}>
                          {(f.criticality_weight_x10 / 10).toFixed(1)}x
                        </span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(f.compliance_critical)}
                        onChange={() => toggleComplianceCritical(idx)}
                        aria-label={`${f.name} compliance critical`}
                        style={{ width: 16, height: 16, accentColor: '#DC2626', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="input input-compact mono"
                        value={f.base_value}
                        onChange={(e) => updateBaseValue(idx, e.target.value)}
                        aria-label={`${f.name} Base Model`}
                      />
                    </td>
                    {[0, 1, 2].map((peerIdx) => (
                      <td key={peerIdx}>
                        <input
                          type="text"
                          className="input input-compact mono"
                          value={f.peer_values[peerIdx] ?? ''}
                          onChange={(e) => updatePeerValue(idx, peerIdx, e.target.value)}
                          aria-label={`${f.name} Peer ${peerIdx + 1}`}
                        />
                      </td>
                    ))}
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <span
                          className={`badge tabular ${
                            isCritDisagree
                              ? 'badge-crimson'
                              : (fr?.field_score_bps ?? 0) >= 8500
                              ? 'badge-emerald'
                              : 'badge-amber'
                          }`}
                        >
                          {formatBps(fr?.field_score_bps ?? 0, 1)} ({fr?.agreeing_peers ?? 0}/
                          {fr?.total_peers ?? 3})
                        </span>
                        {isCritDisagree && (
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: '#B91C1C' }}>
                            CRITICAL DISAGREE
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Crisp Inline SVG 500-Case Calibration Trade-Off Chart */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Activity size={16} color="#1D4ED8" />
              500-Case Empirical Calibration Trade-Off Curve
            </h3>
            <p className="card-subtitle">
              Balances missed-defect False-Negative Risk (%) against Human Review Drag (%) across STP threshold settings.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span className="badge badge-crimson tabular">
              False-Negative Risk @ {currentStpPct.toFixed(0)}%: {activeCalib.falseNegativeRiskPct.toFixed(1)}%
            </span>
            <span className="badge badge-cobalt tabular">
              Human Review Drag @ {currentStpPct.toFixed(0)}%: {activeCalib.humanReviewDragPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="500-case calibration trade-off chart"
          style={{ display: 'block', background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}
        >
          {/* Horizontal gridlines */}
          {[0, 15, 30, 45, 60].map((v) => {
            const y = yForPct(v);
            return (
              <g key={v}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                <text x={padL - 8} y={y + 4} textAnchor="end" fill="#64748B" fontSize="10.5">
                  {v}%
                </text>
              </g>
            );
          })}

          {/* X-axis ticks */}
          {[60, 65, 70, 75, 80, 85, 90, 95, 98].map((t) => {
            const x = xForThreshold(t);
            return (
              <g key={t}>
                <line x1={x} y1={padT + plotH} x2={x} y2={padT + plotH + 5} stroke="#94A3B8" strokeWidth="1" />
                <text x={x} y={padT + plotH + 19} textAnchor="middle" fill="#64748B" fontSize="10.5">
                  {t}%
                </text>
              </g>
            );
          })}

          <text
            x={padL + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            fill="#475569"
            fontSize="11"
            fontWeight="600"
          >
            STP Auto-Approval Confidence Threshold
          </text>

          {/* Series 2: Human Review Drag */}
          <polyline
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeLinejoin="round"
            points={dragLinePoints}
          />
          {CALIBRATION_CURVE_500.map((p) => (
            <circle
              key={`drag-${p.thresholdPct}`}
              cx={xForThreshold(p.thresholdPct)}
              cy={yForPct(p.humanReviewDragPct)}
              r="3.2"
              fill="#1D4ED8"
            />
          ))}

          {/* Series 1: False-Negative Risk */}
          <polyline
            fill="none"
            stroke="#DC2626"
            strokeWidth="2.5"
            strokeLinejoin="round"
            points={fnLinePoints}
          />
          {CALIBRATION_CURVE_500.map((p) => (
            <circle
              key={`fn-${p.thresholdPct}`}
              cx={xForThreshold(p.thresholdPct)}
              cy={yForPct(p.falseNegativeRiskPct)}
              r="3.2"
              fill="#DC2626"
            />
          ))}

          {/* Active STP Threshold vertical indicator */}
          <line
            x1={markerX}
            y1={padT}
            x2={markerX}
            y2={padT + plotH}
            stroke="#0F172A"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <circle cx={markerX} cy={markerDragY} r="6" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2.5" />
          <circle cx={markerX} cy={markerFnY} r="6" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" />
          <rect
            x={Math.min(W - padR - 120, Math.max(padL + 6, markerX - 58))}
            y={6}
            width="116"
            height="18"
            rx="9"
            fill="#0F172A"
          />
          <text
            x={Math.min(W - padR - 62, Math.max(padL + 64, markerX))}
            y={18.5}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.5"
            fontWeight="700"
          >
            Active STP: {currentStpPct.toFixed(0)}%
          </text>

          {/* Legend */}
          <g transform={`translate(${padL + 12}, ${padT + 10})`}>
            <rect x="0" y="0" width="210" height="44" rx="6" fill="#FFFFFF" stroke="#E2E8F0" />
            <line x1="10" y1="15" x2="28" y2="15" stroke="#DC2626" strokeWidth="2.5" />
            <text x="35" y="19" fill="#0F172A" fontSize="11" fontWeight="600">
              False-Negative Risk (%)
            </text>
            <line x1="10" y1="32" x2="28" y2="32" stroke="#1D4ED8" strokeWidth="2.5" />
            <text x="35" y="36" fill="#0F172A" fontSize="11" fontWeight="600">
              Human Review Drag (%)
            </text>
          </g>
        </svg>
      </section>
    </div>
  );
}
