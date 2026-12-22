# BizAI Rail

**Interactive BizAI Studio 6-Action Sandbox, Deterministic Tabulate Spreadsheet Compiler, Multi-Model Confidence Rating & HITL Triage Lab, GenAI Efficacy Framework (GEF) Actionless Upgrade Gate, Live `fisent.com` Audit, 64-Case TS/Python SHA-256 Parity Harness, and Zero-Retention Scoped Stdio MCP Server built for [Fisent Technologies](https://fisent.com/).**

- **Live Workbench:** https://roboht.github.io/bizai-rail/
- **Canonical Spec:** `bizai-rail-v2026.12.22` (`shared/spec_version.json`)
- **Bit-Exact TS <-> Python Parity Digest (64/64 cases):** `0d9d83c5dd82c9812106766d94a8b28b771555565c9c2726ecee2e1ed9fc8217`

![BizAI Rail Studio Workbench](docs/uat/01-studio-westinghouse-diff.png)

## Why This Exists

Built after auditing Fisent's live public surfaces (`fisent.com/`, `/bizai/`, `/bizai-studio/`, `/faq/`, `/bizai-use-case-loan-estimate-package-automation/`, `/bizai-use-case-a-processing-automation/`, `/pegaworld-2026-click-ship-done-westinghouse-accelerates-orders-with-pega-fisent-bizai/`, `poc.bizai-studio.fisent.com`, `trust.fisent.com`), Pega Marketplace listings, the *Applied GenAI Process Automation* whitepaper, Adrian Murray's December 14, 2026 *"Beyond Build vs. Buy"* essay, and the PegaWorld 2026 Westinghouse + Fisent production deployment session.

Because `poc.bizai-studio.fisent.com` requires invite-only Amazon Cognito authentication with no public self-serve sandbox, **BizAI Rail** provides an interactive, stateless, zero-retention workbench modeling Fisent's core production architecture:

1. **BizAI Studio & 6 Agentic Actions (`Studio & 6 Actions` tab):** Natural-language **Design Agent** workflow compiler + 6 Fisent enterprise presets (**Westinghouse Nuclear PO**, **AEGIS London Policy Endorsement**, **CMG Mortgage Bundle**, **North American Wealth POA**, **Kaufman Rossin RegE Dispute**, **Connection PO vs. ERP Match**). Chains `Split -> Classify -> Extract -> Tabulate -> Verify -> Analyze`, demonstrates live **Want/Need/Do Guidance v1 vs. v2** diffing (catching missing `ASME Section III / 10 CFR 21` nuclear QA pedigree clauses that v1 missed), toggles **Opt-In Memory** alias recall, neutralizes adversarial prompt injections (`SEC-INJ`), emits Draft 2020-12 JSON Schema, Page/Line Citations, copyable **Pega `pxObjClass` JSON payloads**, and **Zero-Retention Telemetry Envelopes**.
2. **Deterministic Tabulate Spreadsheet Compiler (`Tabulate Compiler` tab):** Mirrors Fisent's March 2026 **Tabulate** capability across messy mortgage Purchase Advice tapes, insurance policy schedules, and commercial PO line schedules. Skips preamble rows, maps 30+ investor header aliases (`InvLn#`, `UPB ($)`, `Settle Dt`, `Note Rate %`), filters repeated headers and subtotal/grand-total rows, normalizes mixed dates and accounting negative currencies (`($4,250.50)`) to exact integer cents, flags duplicate IDs, exports Snowflake/Pega-ready JSON/CSV, and runs a live **5,000-Row Stress Benchmark** proving >99% token reduction and eliminating raw-LLM >128K context overflow.
3. **Multi-Model Confidence Rating & HITL Triage (`Confidence & HITL` tab):** Mirrors Fisent's August 2025 **Confidence Rating** architecture. Computes multi-model peer similarity across 4 LLMs with interactive **Dynamic Field-Criticality Weights (`0.5x`–`3.0x`)**, enforces a critical-field penalty cap so a borrower/price/QA disagreement can never be masked by agreeing low-weight fields, outputs **Semantic Confidence Ratings (`VERY_LOW`–`VERY_HIGH`)**, routes `STP_APPROVED` / `HITL_REVIEW` / `HITL_ESCALATE`, and plots a 500-case False-Negative Risk vs. Review-Drag calibration curve.
4. **GenAI Efficacy Framework & Actionless Upgrade Gate (`GEF & Upgrades` tab):** Interactive Accuracy / Speed / Cost / Consistency weighting across 6 enterprise cloud/BYOM hosts (`AWS Bedrock`, `Azure OpenAI`, `GCP Vertex`, `Customer VPC BYOM`) with regional residency (`us-east-1` / `eu-central-1`), zero-retention, and multimodal filters, Accuracy-vs-Cost Pareto frontier plot, and a Sandbox -> QA -> Production **Actionless Upgrade Promotion Gate** blocking candidate upgrades on any critical regression, zero-retention violation, latency SLA breach, or cost overrun with an immutable approval SHA-256.
5. **Live `fisent.com` Audit (`Live fisent.com Audit` tab):** Eight reproducible findings observed firsthand on December 22, 2026 (`AUD-01`..`AUD-08`), including the broken homepage `READ MORE` 404 link, malformed Vimeo iframe with truncated privacy hash on `/bizai-studio/`, empty YouTube iframe on the PegaWorld 2026 Westinghouse page, healthcare `"caregiver invoices"` copy pasted onto the Mortgage Loan Estimate and AEGIS Policy Endorsement pages, inverted `"unapparelled accuracy or hallucinations"` copy on `/faq/`, concatenated Orco Group `<title>` on `/connection-case-study/`, Startit theme demo leftovers, and wildcard CSP — each paired with a copyable drop-in fix.
6. **64-Case TS/Python Parity Eval & Zero-Retention Scoped MCP Server (`Eval Parity & MCP` tab):** Runs all 64 canonical fixtures identically in browser TypeScript and zero-dependency Python (`python/bizai_eval.py`) to the exact same SHA-256 digest (`0d9d83c5...`), executes a 1,000-case property-based invariant fuzzer (`0` violations across 6 universal invariants), and pairs with a runnable zero-dependency stdio JSON-RPC 2.0 MCP server (`python/bizai_mcp.py`) exposing 7 tenant-scoped zero-retention tools with `DENIED_TENANT_ISOLATION`, `DENIED_PII_PERSISTENCE`, and hash-chained zero-PII audit logging.

## Verification & Testing

```bash
# Install & build production web workbench
npm install
npm run build

# Run TypeScript Vitest suite and 64-case CLI eval + 1,000-case property fuzzer
npm test
npm run eval:ts

# Run zero-dependency Python parity CLI (must match TS SHA-256 bit-for-bit)
python python/bizai_eval.py

# Run Python pytest suite (64-case parity, subprocess SHA-256 check, 5,000-row Tabulate, 1,000-case fuzzer, stdio MCP server)
pytest python/test_bizai.py -v

# Run standalone zero-dependency stdio MCP server
python python/bizai_mcp.py --tenant wst-prod
```

## Live End-to-End UAT Screenshots

Verified live in the T3 Code Chromium browser against `https://roboht.github.io/bizai-rail/` with zero console errors:
- [`docs/uat/01-studio-westinghouse-diff.png`](docs/uat/01-studio-westinghouse-diff.png) — Studio & 6 Actions tab showing Westinghouse Nuclear PO v1 -> v2 guidance diff catching missing ASME Section III pedigree + Pega `pxObjClass` JSON contract
- [`docs/uat/02-tabulate-stress-5000.png`](docs/uat/02-tabulate-stress-5000.png) — Tabulate Compiler tab running the live 5,000-row mortgage Purchase Advice stress benchmark (`OVERFLOW >128K` raw LLM vs. >99% token reduction)
- [`docs/uat/03-confidence-hitl-triage.png`](docs/uat/03-confidence-hitl-triage.png) — Confidence & HITL tab showing Multi-Model Consensus, Dynamic Criticality Weighting, critical-field penalty cap, and 500-case calibration curve
- [`docs/uat/04-gef-pareto-upgrade-gate.png`](docs/uat/04-gef-pareto-upgrade-gate.png) — GEF & Upgrades tab showing Accuracy-vs-Cost Pareto frontier, EU residency filtering, and Actionless Upgrade `BLOCKED_CRITICAL_REGRESSION` gate
- [`docs/uat/05-live-fisent-audit.png`](docs/uat/05-live-fisent-audit.png) — Live `fisent.com` Audit tab displaying all 8 reproduced findings (`AUD-01`..`AUD-08`) with drop-in fixes
- [`docs/uat/06-eval-parity-mcp.png`](docs/uat/06-eval-parity-mcp.png) — Eval Parity & MCP tab confirming 64/64 canonical pass (`SHA-256: 0d9d83c5...`), 1,000-case property fuzzer (`0` violations), and `DENIED_TENANT_ISOLATION` MCP audit log
