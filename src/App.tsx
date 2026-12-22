import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileSpreadsheet,
  Fingerprint,
  Lock,
  Scale,
  SearchCheck,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import rawFixtures from '../shared/fixtures.json';
import { FISENT_LIVE_AUDIT_FINDINGS } from './engine/auditData';
import { SPEC_VERSION, runCanonicalEvalSuite } from './engine/core';
import type { CanonicalFixture } from './engine/types';
import AuditTab from './components/AuditTab';
import ConfidenceTab from './components/ConfidenceTab';
import EvalMcpTab from './components/EvalMcpTab';
import GefTab from './components/GefTab';
import StudioTab from './components/StudioTab';
import TabulateTab from './components/TabulateTab';

type ActiveTabId = 'studio' | 'tabulate' | 'confidence' | 'gef' | 'audit' | 'eval';

const fixtures = rawFixtures as unknown as CanonicalFixture[];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTabId>('studio');

  const evalSummary = useMemo(() => runCanonicalEvalSuite(fixtures), []);

  const tabs: Array<{
    id: ActiveTabId;
    testId: string;
    label: string;
    icon: typeof Workflow;
    badge?: string;
  }> = [
    { id: 'studio', testId: 'tab-studio', label: 'Studio & 6 Actions', icon: Workflow },
    { id: 'tabulate', testId: 'tab-tabulate', label: 'Tabulate Compiler', icon: FileSpreadsheet },
    { id: 'confidence', testId: 'tab-confidence', label: 'Confidence & HITL', icon: Scale },
    { id: 'gef', testId: 'tab-gef', label: 'GEF & Upgrades', icon: Cpu },
    {
      id: 'audit',
      testId: 'tab-audit',
      label: 'Live fisent.com Audit',
      icon: SearchCheck,
      badge: String(FISENT_LIVE_AUDIT_FINDINGS.length),
    },
    {
      id: 'eval',
      testId: 'tab-eval',
      label: 'Eval Parity & MCP',
      icon: Fingerprint,
      badge: evalSummary.total > 0 ? `${evalSummary.passed}/${evalSummary.total}` : 'MCP',
    },
  ];

  return (
    <div className="app-shell">
      {/* Deep Navy Enterprise Command Header */}
      <header className="command-header">
        <div className="header-inner">
          <div className="header-top">
            <div className="brand-group">
              <div className="brand-mark" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M8.5 12H15.5M12 8.5V15.5"
                    stroke="#93C5FD"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div>
                <h1 className="brand-title">BizAI Rail</h1>
                <p className="brand-sub">
                  Applied GenAI Process Automation &amp; GEF Workbench for Fisent
                </p>
              </div>
            </div>

            <div className="status-pills">
              <span className="header-pill mono" title="Canonical Specification Version">
                <ShieldCheck size={13} />
                Spec {SPEC_VERSION}
              </span>
              <span
                className="header-pill cobalt mono tabular"
                title={`Canonical Eval Digest: ${evalSummary.digest_sha256}`}
              >
                <CheckCircle2 size={13} />
                Parity {evalSummary.passed}/{evalSummary.total} SHA-256
              </span>
              <span className="header-pill emerald">
                <Lock size={13} />
                Zero Data Retention Active
              </span>
              <a
                href="https://github.com/RobOHt/bizai-rail"
                target="_blank"
                rel="noopener noreferrer"
                className="header-pill"
              >
                GitHub Repo
                <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {/* 6-Tab Navigation Bar */}
          <nav className="tab-nav" aria-label="BizAI Rail Workbench Sections">
            {tabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={t.testId}
                  className={`tab-btn ${isActive ? 'active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActiveTab(t.id)}
                >
                  <Icon size={15} />
                  <span>{t.label}</span>
                  {t.badge && <span className="tab-count tabular">{t.badge}</span>}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Active Tab Content */}
      <main className="main-content">
        {activeTab === 'studio' && <StudioTab />}
        {activeTab === 'tabulate' && <TabulateTab />}
        {activeTab === 'confidence' && <ConfidenceTab />}
        {activeTab === 'gef' && <GefTab />}
        {activeTab === 'audit' && <AuditTab />}
        {activeTab === 'eval' && <EvalMcpTab />}
      </main>

      {/* Enterprise Footer */}
      <footer className="app-footer">
        <div className="footer-inner">
          <span>
            BizAI Rail Interactive Workbench — Deterministic Client-Side Engine &amp; Bit-Exact Python Parity
          </span>
          <span className="mono">
            {SPEC_VERSION} · Zero Data Retention · No Raw Document Storage
          </span>
        </div>
      </footer>
    </div>
  );
}
