"""Zero-dependency runnable stdio JSON-RPC 2.0 MCP server for Fisent BizAI Rail.

Exposes 7 tenant-scoped, zero-retention BizAI tools over newline-delimited
JSON-RPC 2.0 on stdin/stdout and maintains an immutable hash-chained in-memory
audit log that never records raw PII.
"""

from __future__ import annotations

import argparse
import json
import sys
from types import MappingProxyType
from typing import Any, Callable, Dict, List, Mapping, Optional, Tuple

from bizai_engine import (
    SPEC_VERSION,
    audit_zero_retention_envelope,
    canonical_json,
    check_upgrade_promotion_gate,
    compile_design_workflow,
    rank_gef_models,
    run_agentic_pipeline,
    score_confidence_triage,
    sha256_hex,
    tabulate_spreadsheet,
)

MCP_PROTOCOL_VERSION = "2024-11-05"

TOOL_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "name": "compile_design_workflow",
        "description": "Compile a natural-language enterprise workflow request into a governed Fisent BizAI Studio 6-action blueprint and JSON Schema.",
        "inputSchema": {
            "type": "object",
            "required": ["prompt"],
            "properties": {
                "prompt": {"type": "string", "description": "Natural-language workflow specification."},
                "tenant_id": {"type": "string", "description": "Optional tenant scope (must match session_tenant_id)."},
            },
        },
    },
    {
        "name": "run_agentic_pipeline",
        "description": "Execute the 6-action BizAI agentic pipeline (Split, Classify, Extract, Tabulate, Verify, Analyze) with citations, injection defense, and Pega payload output.",
        "inputSchema": {
            "type": "object",
            "required": ["domain", "document_text", "guidance_version", "memory_enabled"],
            "properties": {
                "tenant_id": {"type": "string"},
                "domain": {"type": "string"},
                "document_text": {"type": "string"},
                "guidance_version": {"type": "string", "enum": ["v1", "v2"]},
                "memory_enabled": {"type": "boolean"},
                "reference_record": {"type": "object"},
                "model_id": {"type": "string"},
            },
        },
    },
    {
        "name": "tabulate_spreadsheet",
        "description": "Deterministically parse, header-map, deduplicate, and validate enterprise CSV/spreadsheet schedules with 98%+ token reduction.",
        "inputSchema": {
            "type": "object",
            "required": ["csv_text", "schema_type"],
            "properties": {
                "tenant_id": {"type": "string"},
                "csv_text": {"type": "string"},
                "schema_type": {"type": "string", "enum": ["mortgage_pa", "policy_schedule", "po_lines"]},
                "delimiter": {"type": "string"},
            },
        },
    },
    {
        "name": "score_confidence_triage",
        "description": "Compute weighted multi-model consensus confidence scores and critical-field escalation caps for STP vs HITL routing.",
        "inputSchema": {
            "type": "object",
            "required": ["fields"],
            "properties": {
                "tenant_id": {"type": "string"},
                "fields": {"type": "array", "items": {"type": "object"}},
                "stp_threshold_bps": {"type": "integer"},
                "escalate_threshold_bps": {"type": "integer"},
            },
        },
    },
    {
        "name": "rank_gef_models",
        "description": "Rank enterprise LLMs using the GenAI Efficacy Framework (GEF) with region, zero-retention, multimodal, latency, cost, and Pareto filters.",
        "inputSchema": {
            "type": "object",
            "required": ["weight_accuracy", "weight_speed", "weight_cost", "weight_consistency"],
            "properties": {
                "tenant_id": {"type": "string"},
                "weight_accuracy": {"type": "integer"},
                "weight_speed": {"type": "integer"},
                "weight_cost": {"type": "integer"},
                "weight_consistency": {"type": "integer"},
                "required_region": {"type": "string", "enum": ["ANY", "us-east-1", "eu-central-1"]},
                "require_zero_retention": {"type": "boolean"},
                "require_multimodal": {"type": "boolean"},
                "max_latency_ms": {"type": "integer"},
                "max_cost_per_1k_cents": {"type": "integer"},
            },
        },
    },
    {
        "name": "check_upgrade_promotion_gate",
        "description": "Evaluate an Actionless Upgrade candidate against baseline regression, consistency, latency, cost, and zero-retention promotion policies.",
        "inputSchema": {
            "type": "object",
            "required": ["baseline_version", "candidate_version", "baseline_metrics", "candidate_metrics", "policy"],
            "properties": {
                "tenant_id": {"type": "string"},
                "baseline_version": {"type": "string"},
                "candidate_version": {"type": "string"},
                "baseline_metrics": {"type": "object"},
                "candidate_metrics": {"type": "object"},
                "policy": {"type": "object"},
            },
        },
    },
    {
        "name": "audit_zero_retention_envelope",
        "description": "Audit a telemetry envelope for cross-tenant isolation breaches, forbidden PII keys, regex PII patterns, and raw document echoes.",
        "inputSchema": {
            "type": "object",
            "required": ["raw_document", "memory_opt_in", "telemetry_payload"],
            "properties": {
                "tenant_id": {"type": "string"},
                "requested_tenant_id": {"type": "string"},
                "raw_document": {"type": "string"},
                "memory_opt_in": {"type": "boolean"},
                "telemetry_payload": {"type": "object"},
            },
        },
    },
]


class BizAIMcpServer:
    """Tenant-scoped zero-retention MCP JSON-RPC 2.0 server."""

    def __init__(self, session_tenant_id: str = "wst-prod") -> None:
        self.session_tenant_id = session_tenant_id
        self._audit_log: List[Mapping[str, Any]] = []
        self._last_entry_hash: str = "0" * 64
        self._handlers: Dict[str, Callable[[Dict[str, Any]], Tuple[Dict[str, Any], bool, str]]] = {
            "compile_design_workflow": self._tool_compile_design_workflow,
            "run_agentic_pipeline": self._tool_run_agentic_pipeline,
            "tabulate_spreadsheet": self._tool_tabulate_spreadsheet,
            "score_confidence_triage": self._tool_score_confidence_triage,
            "rank_gef_models": self._tool_rank_gef_models,
            "check_upgrade_promotion_gate": self._tool_check_upgrade_promotion_gate,
            "audit_zero_retention_envelope": self._tool_audit_zero_retention_envelope,
        }

    @property
    def audit_log(self) -> Tuple[Mapping[str, Any], ...]:
        """Immutable snapshot of hash-chained zero-PII audit records."""
        return tuple(self._audit_log)

    def _append_audit(self, tool_name: str, outcome: str, is_error: bool, arguments: Dict[str, Any], result: Dict[str, Any]) -> None:
        # Never persist raw PII or raw arguments/documents; record SHA-256 hashes only.
        args_sha256 = sha256_hex(canonical_json(arguments))
        result_sha256 = sha256_hex(canonical_json(result))
        entry_body = {
            "seq": len(self._audit_log) + 1,
            "session_tenant_id": self.session_tenant_id,
            "tool_name": tool_name,
            "outcome": outcome,
            "is_error": is_error,
            "retention_mode": "ZERO_RETENTION",
            "pii_stored": False,
            "args_sha256": args_sha256,
            "result_sha256": result_sha256,
            "prev_entry_sha256": self._last_entry_hash,
        }
        entry_sha256 = sha256_hex(canonical_json(entry_body))
        entry_body["entry_sha256"] = entry_sha256
        self._last_entry_hash = entry_sha256
        self._audit_log.append(MappingProxyType(entry_body))

    def _tool_compile_design_workflow(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        res = compile_design_workflow(args["prompt"])
        return res, False, "OK"

    def _tool_run_agentic_pipeline(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        payload = dict(args)
        payload["tenant_id"] = self.session_tenant_id
        res = run_agentic_pipeline(payload)
        return res, False, res["decision"]

    def _tool_tabulate_spreadsheet(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        res = tabulate_spreadsheet(args)
        return res, False, f"ROWS:{res['valid_row_count']}"

    def _tool_score_confidence_triage(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        res = score_confidence_triage(args)
        return res, False, res["routing_decision"]

    def _tool_rank_gef_models(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        res = rank_gef_models(args)
        return res, False, f"ELIGIBLE:{res['eligible_count']}"

    def _tool_check_upgrade_promotion_gate(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        res = check_upgrade_promotion_gate(args)
        return res, False, res["status"]

    def _tool_audit_zero_retention_envelope(self, args: Dict[str, Any]) -> Tuple[Dict[str, Any], bool, str]:
        payload = dict(args)
        payload.setdefault("tenant_id", self.session_tenant_id)
        payload.setdefault("requested_tenant_id", payload["tenant_id"])
        res = audit_zero_retention_envelope(payload)
        is_err = res["status"] != "COMPLIANT_ZERO_RETENTION"
        return res, is_err, res["status"]

    def handle_request(self, request: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        req_id = request.get("id")
        method = request.get("method")
        params = request.get("params") or {}

        # Notifications have no id and expect no response.
        if method == "notifications/initialized" or (req_id is None and isinstance(method, str) and method.startswith("notifications/")):
            return None

        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": MCP_PROTOCOL_VERSION,
                    "capabilities": {"tools": {"listChanged": False}},
                    "serverInfo": {
                        "name": "bizai-rail-mcp",
                        "version": SPEC_VERSION,
                        "session_tenant_id": self.session_tenant_id,
                        "zero_retention": True,
                    },
                },
            }

        if method == "ping":
            return {"jsonrpc": "2.0", "id": req_id, "result": {}}

        if method == "tools/list":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"tools": TOOL_DEFINITIONS},
            }

        if method == "tools/call":
            tool_name = params.get("name")
            arguments = params.get("arguments")
            if not isinstance(arguments, dict):
                arguments = {}

            if tool_name not in self._handlers:
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"},
                }

            # Enforce session_tenant_id across all 7 tools.
            provided_tenant = arguments.get("tenant_id")
            if provided_tenant is not None and provided_tenant != self.session_tenant_id:
                denied = {
                    "status": "DENIED_TENANT_ISOLATION",
                    "session_tenant_id": self.session_tenant_id,
                    "provided_tenant_id": provided_tenant,
                    "violations": [f"CROSS_TENANT_ACCESS:{self.session_tenant_id}!={provided_tenant}"],
                }
                self._append_audit(tool_name, "DENIED_TENANT_ISOLATION", True, arguments, denied)
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [{"type": "text", "text": json.dumps(denied)}],
                        "isError": True,
                    },
                }

            try:
                result_obj, is_error, outcome = self._handlers[tool_name](arguments)
            except (KeyError, TypeError, ValueError) as exc:
                err_payload = {"status": "INVALID_TOOL_ARGUMENTS", "error": str(exc)}
                self._append_audit(tool_name, "INVALID_TOOL_ARGUMENTS", True, arguments, err_payload)
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [{"type": "text", "text": json.dumps(err_payload)}],
                        "isError": True,
                    },
                }

            self._append_audit(tool_name, outcome, is_error, arguments, result_obj)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(result_obj)}],
                    "isError": is_error,
                },
            }

        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        }

    def serve_stdio(self) -> int:
        for raw_line in sys.stdin:
            line = raw_line.strip()
            if not line:
                continue
            try:
                req = json.loads(line)
            except json.JSONDecodeError as exc:
                resp = {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": f"Parse error: {exc}"},
                }
                sys.stdout.write(json.dumps(resp) + "\n")
                sys.stdout.flush()
                continue

            if not isinstance(req, dict):
                resp = {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32600, "message": "Invalid Request"},
                }
                sys.stdout.write(json.dumps(resp) + "\n")
                sys.stdout.flush()
                continue

            resp = self.handle_request(req)
            if resp is not None:
                sys.stdout.write(json.dumps(resp) + "\n")
                sys.stdout.flush()
        return 0


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Fisent BizAI Rail zero-retention stdio MCP server.")
    parser.add_argument("--tenant", default="wst-prod", help="Session tenant isolation ID (default: wst-prod)")
    args = parser.parse_args(argv)
    server = BizAIMcpServer(session_tenant_id=args.tenant)
    return server.serve_stdio()


if __name__ == "__main__":
    sys.exit(main())
