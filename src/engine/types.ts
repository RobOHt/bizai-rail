export type BizAIDomain =
  | 'westinghouse_nuclear_po'
  | 'aegis_policy_endorsement'
  | 'cmg_mortgage_bundle'
  | 'wealth_poa_validation'
  | 'kaufman_rege_dispute'
  | 'connection_po_match'
  | 'orco_kyc_digitization'
  | 'check_fraud_affidavit';

export type AgenticActionName =
  | 'Split'
  | 'Classify'
  | 'Extract'
  | 'Tabulate'
  | 'Verify'
  | 'Analyze';

export type GuidanceVersion = 'v1' | 'v2';

export type RoutingDecision =
  | 'STP_APPROVED'
  | 'HITL_REVIEW'
  | 'HITL_COMPLIANCE_ESCALATION';

export type SemanticConfidence =
  | 'VERY_LOW'
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'VERY_HIGH';

export interface DesignWorkflowBlueprint {
  workflow_id: string;
  domain: BizAIDomain;
  title: string;
  pega_class: string;
  actions: Array<{
    order: number;
    action: AgenticActionName;
    objective: string;
  }>;
  json_schema: {
    $schema: string;
    title: string;
    type: 'object';
    required: string[];
    properties: Record<string, { type: string; description: string; criticality_weight_x10: number }>;
  };
  verification_rules: Array<{
    rule_id: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
    description: string;
  }>;
  promotion_stage: 'SANDBOX' | 'QA' | 'PRODUCTION';
}

export interface AgenticPipelineInput {
  tenant_id: string;
  domain: BizAIDomain;
  document_text: string;
  guidance_version: GuidanceVersion;
  memory_enabled: boolean;
  reference_record?: Record<string, string | number>;
  model_id?: string;
}

export interface CitationItem {
  field: string;
  value: string;
  page: number;
  line: number;
  quote: string;
}

export interface VerificationCheck {
  rule_id: string;
  passed: boolean;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  detail: string;
}

export interface AgenticPipelineResult {
  workflow_id: string;
  domain: BizAIDomain;
  guidance_version: GuidanceVersion;
  memory_enabled: boolean;
  segments: Array<{
    segment_index: number;
    page_start: number;
    doc_class: string;
    line_count: number;
  }>;
  injection_detected: boolean;
  injection_triggers: string[];
  extracted_fields: Record<string, string>;
  citations: CitationItem[];
  tabulated_row_count: number;
  verification_checks: VerificationCheck[];
  deficiency_count: number;
  critical_failures: string[];
  decision: RoutingDecision;
  stp_eligible: boolean;
  rationale: string;
  pega_payload: {
    pxObjClass: string;
    pyID: string;
    TenantID: string;
    GuidanceVersion: GuidanceVersion;
    Decision: RoutingDecision;
    STPEligible: boolean;
    DeficiencyCount: number;
    ExtractedData: Record<string, string>;
    Rationale: string;
    CitationCount: number;
  };
  zero_retention_telemetry: {
    tenant_id: string;
    content_sha256: string;
    input_bytes: number;
    retention_mode: 'ZERO_RETENTION';
    memory_opt_in: boolean;
    pii_stored: false;
    action_count: number;
  };
}

export type TabulateSchemaType = 'mortgage_pa' | 'policy_schedule' | 'po_lines';

export interface TabulateInput {
  csv_text: string;
  schema_type: TabulateSchemaType;
  delimiter?: string;
}

export interface TabulateRow {
  record_id: string;
  entity_name: string;
  effective_date: string;
  amount_cents: number;
  rate_milli_pct: number;
  status: string;
  source_row: number;
}

export interface TabulateResult {
  schema_type: TabulateSchemaType;
  preamble_rows_skipped: number;
  header_row_index: number;
  mapped_headers: Record<string, string>;
  unmapped_headers: string[];
  valid_rows: TabulateRow[];
  valid_row_count: number;
  subtotal_rows_filtered: number;
  repeated_header_rows_filtered: number;
  duplicate_ids_flagged: string[];
  invalid_rows: Array<{ source_row: number; reason: string }>;
  total_amount_cents: number;
  raw_llm_estimated_tokens: number;
  tabulate_tokens: number;
  token_reduction_bps: number;
  raw_llm_context_overflow: boolean;
}

export interface ConfidenceFieldInput {
  name: string;
  criticality_weight_x10: number;
  field_type: 'string' | 'money_cents' | 'date' | 'enum' | 'boolean';
  base_value: string;
  peer_values: string[];
  compliance_critical?: boolean;
}

export interface ConfidenceTriageInput {
  fields: ConfidenceFieldInput[];
  stp_threshold_bps?: number;
  escalate_threshold_bps?: number;
}

export interface ConfidenceFieldResult {
  name: string;
  criticality_weight_x10: number;
  base_normalized: string;
  field_score_bps: number;
  critical_disagreement: boolean;
  agreeing_peers: number;
  total_peers: number;
}

export interface ConfidenceTriageResult {
  field_results: ConfidenceFieldResult[];
  weighted_score_bps: number;
  effective_score_bps: number;
  critical_disagreement_fields: string[];
  semantic_rating: SemanticConfidence;
  routing_decision: 'STP_APPROVED' | 'HITL_REVIEW' | 'HITL_ESCALATE';
}

export interface GefModelProfile {
  model_id: string;
  provider_host: string;
  display_name: string;
  accuracy_bps: number;
  speed_score_bps: number;
  cost_score_bps: number;
  consistency_bps: number;
  p95_latency_ms: number;
  cost_per_1k_cents: number;
  regions: string[];
  zero_retention: boolean;
  supports_multimodal: boolean;
}

export interface GefRankingInput {
  weight_accuracy: number;
  weight_speed: number;
  weight_cost: number;
  weight_consistency: number;
  required_region?: 'ANY' | 'us-east-1' | 'eu-central-1';
  require_zero_retention?: boolean;
  require_multimodal?: boolean;
  max_latency_ms?: number;
  max_cost_per_1k_cents?: number;
}

export interface GefRankedModel extends GefModelProfile {
  rank: number;
  composite_score_bps: number;
  pareto_optimal: boolean;
}

export interface GefRankingResult {
  eligible_count: number;
  filtered_out_ids: string[];
  recommended_model_id: string | null;
  ranked_models: GefRankedModel[];
}

export interface UpgradeMetrics {
  accuracy_bps: number;
  consistency_bps: number;
  p95_latency_ms: number;
  cost_per_1k_cents: number;
  critical_regressions: number;
  zero_retention: boolean;
}

export interface UpgradeGateInput {
  baseline_version: string;
  candidate_version: string;
  baseline_metrics: UpgradeMetrics;
  candidate_metrics: UpgradeMetrics;
  policy: {
    min_accuracy_bps: number;
    min_consistency_bps: number;
    max_latency_ms: number;
    max_cost_per_1k_cents: number;
    max_critical_regressions: number;
  };
}

export interface UpgradeGateResult {
  baseline_version: string;
  candidate_version: string;
  status:
    | 'PROMOTE_APPROVED'
    | 'BLOCKED_CRITICAL_REGRESSION'
    | 'BLOCKED_ZERO_RETENTION_VIOLATION'
    | 'BLOCKED_ACCURACY_REGRESSION'
    | 'BLOCKED_CONSISTENCY_DROP'
    | 'BLOCKED_LATENCY_SLA'
    | 'BLOCKED_COST_BUDGET';
  target_stage: 'PRODUCTION' | 'SANDBOX_HOLD';
  block_reasons: string[];
  accuracy_delta_bps: number;
  cost_delta_cents: number;
  latency_delta_ms: number;
  approval_sha256: string;
}

export interface ZeroRetentionEnvelopeInput {
  tenant_id: string;
  requested_tenant_id: string;
  raw_document: string;
  memory_opt_in: boolean;
  telemetry_payload: Record<string, string | number | boolean>;
}

export interface ZeroRetentionEnvelopeResult {
  status:
    | 'COMPLIANT_ZERO_RETENTION'
    | 'DENIED_TENANT_ISOLATION'
    | 'DENIED_PII_PERSISTENCE';
  violations: string[];
  sanitized_telemetry: {
    tenant_id: string;
    content_sha256: string;
    input_bytes: number;
    retention_mode: 'ZERO_RETENTION';
    memory_opt_in: boolean;
    pii_patterns_detected: number;
  };
}

export interface CanonicalFixture {
  id: string;
  category:
    | 'agentic_pipeline'
    | 'tabulate'
    | 'confidence_triage'
    | 'gef_ranking'
    | 'upgrade_gate'
    | 'zero_retention_envelope';
  title: string;
  input: unknown;
  expected: Record<string, unknown>;
}
