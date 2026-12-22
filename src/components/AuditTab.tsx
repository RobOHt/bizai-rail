import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react';
import { FISENT_LIVE_AUDIT_FINDINGS, type AuditFinding } from '../engine/auditData';

type SeverityFilter = 'ALL' | 'HIGH' | 'MEDIUM';
type CategoryFilter = 'ALL' | AuditFinding['category'];

const CATEGORIES: CategoryFilter[] = [
  'ALL',
  'Broken Link',
  'Broken Video Embed',
  'Content Bug',
  'Metadata & SEO',
  'Theme & Security',
];

export default function AuditTab() {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const f of FISENT_LIVE_AUDIT_FINDINGS) {
      initial[f.id] = true;
    }
    return initial;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const highCount = useMemo(
    () => FISENT_LIVE_AUDIT_FINDINGS.filter((f) => f.severity === 'HIGH').length,
    []
  );
  const mediumCount = useMemo(
    () => FISENT_LIVE_AUDIT_FINDINGS.filter((f) => f.severity === 'MEDIUM').length,
    []
  );

  const filteredFindings = useMemo(() => {
    return FISENT_LIVE_AUDIT_FINDINGS.filter((f) => {
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      return true;
    });
  }, [severityFilter, categoryFilter]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function setAllExpanded(open: boolean) {
    const next: Record<string, boolean> = {};
    for (const f of FISENT_LIVE_AUDIT_FINDINGS) {
      next[f.id] = open;
    }
    setExpandedIds(next);
  }

  async function copyFix(finding: AuditFinding) {
    try {
      await navigator.clipboard.writeText(finding.drop_in_fix_code);
      setCopiedId(finding.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <div className="stack-lg">
      {/* Header & KPI Strip */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <SearchCheck size={17} color="#1D4ED8" />
              Firsthand Live Production Audit — fisent.com
            </h2>
            <p className="card-subtitle">
              Actionable defects reproduced directly on live fisent.com marketing, BizAI Studio, vertical use-case, FAQ, and security header responses — each paired with a copy-ready drop-in fix.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={() => setAllExpanded(true)}>
              Expand All Fixes
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setAllExpanded(false)}>
              Collapse All Fixes
            </button>
          </div>
        </div>

        <div className="grid-4" style={{ marginBottom: 16 }}>
          <div className="kpi-card">
            <div className="kpi-label">Total Verified Findings</div>
            <div className="kpi-value tabular">{FISENT_LIVE_AUDIT_FINDINGS.length} Findings</div>
            <div className="kpi-meta">AUD-01 through AUD-08</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">High Severity</div>
            <div className="kpi-value tabular" style={{ color: '#DC2626' }}>
              {highCount} High
            </div>
            <div className="kpi-meta">404 hero link, broken video embeds, vertical copy bug</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Medium Severity</div>
            <div className="kpi-value tabular" style={{ color: '#D97706' }}>
              {mediumCount} Medium
            </div>
            <div className="kpi-meta">FAQ accuracy wording, SEO metadata, CSP/HSTS</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Reproduced On</div>
            <div className="kpi-value mono tabular" style={{ fontSize: 18 }}>
              2026-12-22
            </div>
            <div className="kpi-meta">Direct HTTP &amp; DOM verification</div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="stack-sm">
          <div className="pill-row">
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
              SEVERITY:
            </span>
            {(['ALL', 'HIGH', 'MEDIUM'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                className={`preset-btn ${severityFilter === sev ? 'active' : ''}`}
                onClick={() => setSeverityFilter(sev)}
              >
                {sev === 'ALL'
                  ? `All (${FISENT_LIVE_AUDIT_FINDINGS.length})`
                  : sev === 'HIGH'
                  ? `High (${highCount})`
                  : `Medium (${mediumCount})`}
              </button>
            ))}
          </div>

          <div className="pill-row">
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', marginRight: 4 }}>
              CATEGORY:
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`preset-btn ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Findings List */}
      <div className="stack-md">
        {filteredFindings.map((finding) => {
          const isExpanded = Boolean(expandedIds[finding.id]);
          const isHigh = finding.severity === 'HIGH';
          return (
            <article key={finding.id} className="card">
              <div className="card-header" style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 480px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-slate mono">{finding.id}</span>
                    <span className={`badge ${isHigh ? 'badge-crimson' : 'badge-amber'}`}>
                      {isHigh ? <ShieldAlert size={12} /> : <AlertTriangle size={12} />}
                      {finding.severity}
                    </span>
                    <span className="badge badge-cobalt">{finding.category}</span>
                    <span style={{ fontSize: 11.5, color: '#64748B' }}>
                      Verified: {finding.reproduced_on}
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: '#0F172A' }}>
                    {finding.title}
                  </h3>
                  <a
                    href={finding.live_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mono"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 12,
                      color: '#1D4ED8',
                      textDecoration: 'none',
                      wordBreak: 'break-all',
                    }}
                  >
                    <Globe size={13} style={{ flexShrink: 0 }} />
                    {finding.live_url}
                    <ExternalLink size={12} style={{ flexShrink: 0 }} />
                  </a>
                </div>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => toggleExpand(finding.id)}
                >
                  <Code2 size={14} />
                  {isExpanded ? 'Hide Drop-In Fix' : 'Show Drop-In Fix'}
                  {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>

              <div className="grid-2" style={{ gap: 12, marginBottom: isExpanded ? 12 : 0 }}>
                <div
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: 8,
                    padding: '10px 12px',
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#475569',
                      marginBottom: 4,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <AlertCircle size={13} /> Observed Evidence
                  </div>
                  <div style={{ fontSize: 12.5, color: '#1E293B' }}>{finding.observed_evidence}</div>
                </div>

                <div
                  style={{
                    background: isHigh ? '#FEF2F2' : '#FFFBEB',
                    border: `1px solid ${isHigh ? '#FECACA' : '#FDE68A'}`,
                    borderRadius: 8,
                    padding: '10px 12px',
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: isHigh ? '#991B1B' : '#92400E',
                      marginBottom: 4,
                    }}
                  >
                    Enterprise Buyer Impact
                  </div>
                  <div style={{ fontSize: 12.5, color: isHigh ? '#7F1D1D' : '#78350F' }}>
                    {finding.customer_impact}
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>
                      Drop-In Fix: {finding.drop_in_fix_title}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => copyFix(finding)}
                    >
                      {copiedId === finding.id ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === finding.id ? 'Copied Fix' : 'Copy Code Fix'}
                    </button>
                  </div>
                  <pre className="code-block">{finding.drop_in_fix_code}</pre>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
