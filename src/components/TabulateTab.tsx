import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Filter,
  Gauge,
  Layers,
  Zap,
} from 'lucide-react';
import { tabulateSpreadsheet } from '../engine/core';
import {
  TABULATE_PRESETS,
  formatCents,
  formatMilliPct,
  generateStress5000Csv,
  type TabulatePreset,
} from '../engine/presets';
import type { TabulateSchemaType } from '../engine/types';

const PAGE_SIZE = 50;

export default function TabulateTab() {
  const [schemaType, setSchemaType] = useState<TabulateSchemaType>(TABULATE_PRESETS[0].id);
  const [csvText, setCsvText] = useState<string>(TABULATE_PRESETS[0].csvText);
  const [stressStats, setStressStats] = useState<{ rows: number; elapsedMs: number } | null>(null);
  const [page, setPage] = useState<number>(1);

  const result = useMemo(
    () => tabulateSpreadsheet({ csv_text: csvText, schema_type: schemaType }),
    [csvText, schemaType]
  );

  const totalPages = Math.max(1, Math.ceil(result.valid_rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return result.valid_rows.slice(start, start + PAGE_SIZE);
  }, [result.valid_rows, safePage]);

  const isLargeStressPayload = csvText.length > 60000;
  const previewText = useMemo(() => {
    if (!isLargeStressPayload) return csvText;
    const lines = csvText.split('\n');
    return `${lines.slice(0, 32).join('\n')}\n\n... [${(lines.length - 32).toLocaleString('en-US')} additional rows omitted from editor preview for 60fps UI responsiveness] ...`;
  }, [csvText, isLargeStressPayload]);

  function selectPreset(preset: TabulatePreset) {
    setSchemaType(preset.id);
    setCsvText(preset.csvText);
    setStressStats(null);
    setPage(1);
  }

  function runStress5000() {
    const stressCsv = generateStress5000Csv();
    const t0 = performance.now();
    const bench = tabulateSpreadsheet({ csv_text: stressCsv, schema_type: 'mortgage_pa' });
    const elapsedMs = Math.max(0.1, performance.now() - t0);
    setSchemaType('mortgage_pa');
    setCsvText(stressCsv);
    setStressStats({ rows: bench.valid_row_count, elapsedMs });
    setPage(1);
  }

  function downloadFile(content: string, filename: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleDownloadJson() {
    downloadFile(
      JSON.stringify(
        {
          schema_type: result.schema_type,
          valid_row_count: result.valid_row_count,
          total_amount_cents: result.total_amount_cents,
          mapped_headers: result.mapped_headers,
          rows: result.valid_rows,
        },
        null,
        2
      ),
      `bizai-tabulate-${result.schema_type}.json`,
      'application/json'
    );
  }

  function handleDownloadCsv() {
    const header = 'record_id,entity_name,effective_date,amount_usd,rate_pct,status,source_row';
    const body = result.valid_rows.map((r) => {
      const safeName = `"${r.entity_name.replace(/"/g, '""')}"`;
      const amount = (r.amount_cents / 100).toFixed(2);
      const rate = (r.rate_milli_pct / 1000).toFixed(3);
      return `${r.record_id},${safeName},${r.effective_date},${amount},${rate},${r.status},${r.source_row}`;
    });
    downloadFile(
      [header, ...body].join('\n'),
      `bizai-tabulate-${result.schema_type}.csv`,
      'text/csv;charset=utf-8'
    );
  }

  // Cost estimate per 1,000 sheets (@ $6 blended per 1M tokens)
  const rawCostPer1k = (result.raw_llm_estimated_tokens / 1_000_000) * 6 * 1000;
  const tabCostPer1k = (result.tabulate_tokens / 1_000_000) * 6 * 1000;
  const chartMaxTokens = Math.max(128000, result.raw_llm_estimated_tokens * 1.08);
  const rawBarPct = Math.min(100, (result.raw_llm_estimated_tokens / chartMaxTokens) * 100);
  const tabBarPct = Math.max(1.2, Math.min(100, (result.tabulate_tokens / chartMaxTokens) * 100));
  const limit128kPct = (128000 / chartMaxTokens) * 100;

  return (
    <div className="stack-lg">
      {/* Controls & Stress Benchmark */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <FileSpreadsheet size={17} color="#1D4ED8" />
              BizAI Tabulate — Deterministic Spreadsheet-to-Schema Compiler
            </h2>
            <p className="card-subtitle">
              Discovers messy column aliases once (fixed token budget), strips preamble, subtotals, and repeated headers, normalizes currency/dates, and outputs Snowflake/Pega-ready typed records without LLM context overflow.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              data-testid="btn-stress-5000"
              onClick={runStress5000}
            >
              <Zap size={15} />
              Run 5,000-Row Stress Benchmark
            </button>
            <button type="button" className="btn" onClick={handleDownloadJson}>
              <Download size={14} />
              Download Clean JSON
            </button>
            <button type="button" className="btn" onClick={handleDownloadCsv}>
              <Download size={14} />
              Download Clean CSV
            </button>
          </div>
        </div>

        <div className="pill-row">
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
            SPREADSHEET PRESETS:
          </span>
          {TABULATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-btn ${
                !stressStats && schemaType === preset.id ? 'active' : ''
              }`}
              onClick={() => selectPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
          {stressStats && (
            <span className="badge badge-emerald badge-lg tabular">
              <Gauge size={14} />
              5,000-Row Stress Complete: {stressStats.rows.toLocaleString('en-US')} valid rows in{' '}
              {stressStats.elapsedMs.toFixed(1)} ms
            </span>
          )}
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid-6">
        <div className="kpi-card">
          <div className="kpi-label">Valid Rows Standardized</div>
          <div className="kpi-value tabular">{result.valid_row_count.toLocaleString('en-US')}</div>
          <div className="kpi-meta">Schema: {result.schema_type}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Exact Total (Integer Cents)</div>
          <div className="kpi-value tabular" style={{ color: '#047857', fontSize: 18 }}>
            {formatCents(result.total_amount_cents)}
          </div>
          <div className="kpi-meta">Zero floating-point drift</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Token Reduction</div>
          <div className="kpi-value tabular" style={{ color: '#1D4ED8' }}>
            {(result.token_reduction_bps / 100).toFixed(1)}%
          </div>
          <div className="kpi-meta tabular">
            {result.tabulate_tokens.toLocaleString('en-US')} vs{' '}
            {result.raw_llm_estimated_tokens.toLocaleString('en-US')} tok
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Raw LLM Context Status</div>
          <div style={{ marginTop: 2 }}>
            {result.raw_llm_context_overflow ? (
              <span className="badge badge-crimson badge-lg">OVERFLOW &gt;128K</span>
            ) : (
              <span className="badge badge-emerald badge-lg">Fits (&lt;128K)</span>
            )}
          </div>
          <div className="kpi-meta tabular">
            Tabulate fixed: {result.tabulate_tokens.toLocaleString('en-US')} tokens
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Noise Rows Filtered</div>
          <div className="kpi-value tabular">
            {result.preamble_rows_skipped +
              result.subtotal_rows_filtered +
              result.repeated_header_rows_filtered}
          </div>
          <div className="kpi-meta">
            {result.preamble_rows_skipped} preamble · {result.subtotal_rows_filtered} subtotals ·{' '}
            {result.repeated_header_rows_filtered} headers
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Duplicates Flagged</div>
          <div
            className="kpi-value tabular"
            style={{ color: result.duplicate_ids_flagged.length > 0 ? '#D97706' : '#0F172A' }}
          >
            {result.duplicate_ids_flagged.length}
          </div>
          <div className="kpi-meta">
            {result.invalid_rows.length} invalid row{result.invalid_rows.length === 1 ? '' : 's'} isolated
          </div>
        </div>
      </div>

      {/* Middle Split: Editable CSV + Inline SVG Token & Cost Comparison Chart */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Layers size={16} color="#1D4ED8" />
                Raw Messy Spreadsheet Input (CSV)
              </h3>
              <p className="card-subtitle">
                {isLargeStressPayload
                  ? 'Showing first 32 lines of 5,000-row stress tape. Select a preset above to edit inline.'
                  : 'Edit cells, add subtotals, rename headers, or duplicate IDs to verify real-time deterministic compilation.'}
              </p>
            </div>
            {isLargeStressPayload && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => selectPreset(TABULATE_PRESETS[0])}
              >
                Restore Editable Preset
              </button>
            )}
          </div>

          <textarea
            className="textarea"
            rows={13}
            value={previewText}
            readOnly={isLargeStressPayload}
            onChange={(e) => {
              if (!isLargeStressPayload) {
                setCsvText(e.target.value);
                setPage(1);
              }
            }}
            aria-label="Raw CSV input"
          />
        </section>

        {/* Crisp Inline SVG Token & Cost Comparison Chart */}
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Gauge size={16} color="#1D4ED8" />
                Raw-LLM vs. BizAI Tabulate — Token &amp; Cost Comparison
              </h3>
              <p className="card-subtitle">
                Schema inference runs once on header + 3 sample rows; compilation executes deterministically at O(n).
              </p>
            </div>
            <span className="badge badge-cobalt tabular">
              {(result.token_reduction_bps / 100).toFixed(2)}% Saved
            </span>
          </div>

          <svg
            viewBox="0 0 560 225"
            width="100%"
            role="img"
            aria-label="Raw LLM versus BizAI Tabulate token comparison chart"
            style={{ display: 'block', background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}
          >
            {/* Gridlines */}
            <line x1="150" y1="26" x2="150" y2="175" stroke="#CBD5E1" strokeWidth="1" />
            <line x1="520" y1="26" x2="520" y2="175" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />

            {/* 128K context limit marker */}
            <line
              x1={150 + (limit128kPct / 100) * 370}
              y1="20"
              x2={150 + (limit128kPct / 100) * 370}
              y2="180"
              stroke="#DC2626"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={Math.min(460, 150 + (limit128kPct / 100) * 370 + 5)}
              y="32"
              fill="#B91C1C"
              fontSize="10.5"
              fontWeight="700"
            >
              128K LLM Context Limit
            </text>

            {/* Row 1: Raw LLM */}
            <text x="16" y="72" fill="#0F172A" fontSize="12" fontWeight="700">
              Raw LLM Pass
            </text>
            <text x="16" y="88" fill="#64748B" fontSize="10.5">
              Full sheet + JSON out
            </text>
            <rect
              x="150"
              y="55"
              width={Math.max(4, (rawBarPct / 100) * 370)}
              height="34"
              rx="6"
              fill={result.raw_llm_context_overflow ? '#DC2626' : '#64748B'}
            />
            <text
              x={Math.min(400, 158 + (rawBarPct / 100) * 370)}
              y="76"
              fill={rawBarPct > 65 ? '#FFFFFF' : '#0F172A'}
              fontSize="11.5"
              fontWeight="700"
              dx={rawBarPct > 65 ? -135 : 0}
            >
              {result.raw_llm_estimated_tokens.toLocaleString('en-US')} tokens
            </text>

            {/* Row 2: BizAI Tabulate */}
            <text x="16" y="136" fill="#0F172A" fontSize="12" fontWeight="700">
              BizAI Tabulate
            </text>
            <text x="16" y="152" fill="#047857" fontSize="10.5" fontWeight="600">
              Fixed header sample
            </text>
            <rect
              x="150"
              y="119"
              width={Math.max(8, (tabBarPct / 100) * 370)}
              height="34"
              rx="6"
              fill="#059669"
            />
            <text
              x={160 + Math.max(8, (tabBarPct / 100) * 370)}
              y="140"
              fill="#047857"
              fontSize="11.5"
              fontWeight="700"
            >
              {result.tabulate_tokens.toLocaleString('en-US')} tokens (O(1) LLM budget)
            </text>

            {/* Footer axis ticks */}
            <text x="150" y="198" fill="#64748B" fontSize="10">
              0 tokens
            </text>
            <text x="445" y="198" fill="#64748B" fontSize="10">
              {Math.round(chartMaxTokens).toLocaleString('en-US')} tok
            </text>
          </svg>

          <div className="grid-2" style={{ marginTop: 12, gap: 10 }}>
            <div className="kpi-card">
              <div className="kpi-label">Est. Raw LLM Cost / 1,000 Sheets</div>
              <div className="kpi-value tabular" style={{ fontSize: 17, color: '#B91C1C' }}>
                ${rawCostPer1k.toFixed(2)}
              </div>
              <div className="kpi-meta">
                {result.raw_llm_context_overflow
                  ? 'Requires brittle chunking & loses global totals'
                  : 'Linear token spend per row'}
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Est. BizAI Tabulate Cost / 1,000 Sheets</div>
              <div className="kpi-value tabular" style={{ fontSize: 17, color: '#047857' }}>
                ${tabCostPer1k.toFixed(2)}
              </div>
              <div className="kpi-meta">Constant schema cost regardless of row count</div>
            </div>
          </div>
        </section>
      </div>

      {/* Mapped Header Aliases Chips */}
      <section className="card card-compact">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <h3 className="card-title">
            <Filter size={15} color="#1D4ED8" />
            Mapped Column Header Aliases (Row {result.header_row_index + 1})
          </h3>
          <span className="badge badge-slate">
            {Object.keys(result.mapped_headers).length} Canonical Columns Mapped
          </span>
        </div>

        <div className="pill-row">
          {Object.entries(result.mapped_headers).map(([raw, canon]) => (
            <span key={raw} className="alias-chip">
              <span className="mono" style={{ color: '#475569' }}>
                {raw}
              </span>
              <ArrowRight size={12} color="#1D4ED8" />
              <strong className="mono" style={{ color: '#1E40AF' }}>
                {canon}
              </strong>
            </span>
          ))}
          {result.unmapped_headers.map((unmapped) => (
            <span key={unmapped} className="badge badge-slate">
              Unmapped passthrough: {unmapped}
            </span>
          ))}
        </div>
      </section>

      {/* Standardized Typed Output Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <CheckCircle2 size={16} color="#059669" />
              Standardized Typed Output Table (Snowflake / Pega Ready)
            </h3>
            <p className="card-subtitle tabular">
              Showing rows {result.valid_rows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, result.valid_rows.length)} of{' '}
              {result.valid_rows.length.toLocaleString('en-US')} standardized records.
            </p>
          </div>
          {totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <span className="mono tabular" style={{ fontSize: '12px', color: '#475569' }}>
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Src Row</th>
                <th>Record ID</th>
                <th>Entity / Description</th>
                <th>Effective Date (ISO)</th>
                <th style={{ textAlign: 'right' }}>Exact Amount</th>
                <th style={{ textAlign: 'right' }}>Rate</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={`${row.record_id}-${row.source_row}`}>
                  <td className="mono tabular" style={{ color: '#64748B' }}>
                    #{row.source_row}
                  </td>
                  <td className="mono" style={{ fontWeight: 700, color: '#1E40AF' }}>
                    {row.record_id}
                  </td>
                  <td>{row.entity_name}</td>
                  <td className="mono tabular">{row.effective_date}</td>
                  <td
                    className="mono tabular"
                    style={{
                      textAlign: 'right',
                      fontWeight: 600,
                      color: row.amount_cents < 0 ? '#B91C1C' : '#0F172A',
                    }}
                  >
                    {formatCents(row.amount_cents)}
                  </td>
                  <td className="mono tabular" style={{ textAlign: 'right' }}>
                    {formatMilliPct(row.rate_milli_pct)}
                  </td>
                  <td>
                    <span className="badge badge-emerald">{row.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(result.duplicate_ids_flagged.length > 0 || result.invalid_rows.length > 0) && (
          <div className="grid-2" style={{ marginTop: 14, gap: 12 }}>
            {result.duplicate_ids_flagged.length > 0 && (
              <div className="banner banner-amber">
                <div>
                  <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <AlertTriangle size={15} />
                    Duplicate Record IDs Excluded ({result.duplicate_ids_flagged.length})
                  </div>
                  <div className="mono" style={{ fontSize: 11.5 }}>
                    {result.duplicate_ids_flagged.slice(0, 12).join(', ')}
                    {result.duplicate_ids_flagged.length > 12
                      ? ` ... (+${result.duplicate_ids_flagged.length - 12} more)`
                      : ''}
                  </div>
                </div>
              </div>
            )}

            {result.invalid_rows.length > 0 && (
              <div className="banner banner-crimson">
                <div>
                  <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <AlertTriangle size={15} />
                    Invalid Rows Quarantined ({result.invalid_rows.length})
                  </div>
                  <div className="mono" style={{ fontSize: 11.5 }}>
                    {result.invalid_rows
                      .slice(0, 5)
                      .map((ir) => `Row ${ir.source_row}: ${ir.reason}`)
                      .join(' | ')}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
