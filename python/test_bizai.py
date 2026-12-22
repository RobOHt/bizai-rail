"""Pytest suite verifying bit-for-bit Python/TypeScript parity, stress benchmarks,
property fuzzer invariants, and end-to-end stdio JSON-RPC 2.0 MCP server behavior.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict

import pytest

ROOT = Path(__file__).resolve().parent.parent
PYTHON_DIR = ROOT / "python"
if str(PYTHON_DIR) not in sys.path:
    sys.path.insert(0, str(PYTHON_DIR))

from bizai_engine import (
    SPEC_VERSION,
    canonical_json,
    compile_design_workflow,
    run_canonical_eval_suite,
    run_property_fuzzer,
    sha256_hex,
    tabulate_spreadsheet,
)
from bizai_mcp import BizAIMcpServer


def _load_fixtures() -> list[dict[str, Any]]:
    with (ROOT / "shared" / "fixtures.json").open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _load_spec_meta() -> dict[str, Any]:
    with (ROOT / "shared" / "spec_version.json").open("r", encoding="utf-8") as fh:
        return json.load(fh)


def test_sha256_and_canonical_json_vectors() -> None:
    assert sha256_hex("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    assert sha256_hex("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    assert canonical_json({"b": -0.0, "a": [True, None, "café"]}) == '{"a":[true,null,"café"],"b":0}'


def test_compile_design_workflow_all_8_domains() -> None:
    cases = [
        ("Westinghouse nuclear safety parts PO verification", "westinghouse_nuclear_po"),
        ("AEGIS London mid-term policy endorsement underwriting", "aegis_policy_endorsement"),
        ("CMG mortgage Loan Estimate and TRID purchase advice", "cmg_mortgage_bundle"),
        ("North American wealth Power of Attorney notary validation", "wealth_poa_validation"),
        ("Kaufman Rossin Reg E unauthorized EFT dispute testing", "kaufman_rege_dispute"),
        ("Connection ERP sales order vs customer PO match", "connection_po_match"),
        ("Orco Group Aruba Bank CIF KYC passport digitization", "orco_kyc_digitization"),
        ("Bank check fraud affidavit altered instrument claim", "check_fraud_affidavit"),
    ]
    for prompt, expected_domain in cases:
        bp = compile_design_workflow(prompt)
        assert bp["domain"] == expected_domain
        assert bp["promotion_stage"] == "SANDBOX"
        assert len(bp["actions"]) == 6


def test_canonical_64_fixtures_pass_and_bit_exact_ts_parity() -> None:
    fixtures = _load_fixtures()
    meta = _load_spec_meta()

    assert SPEC_VERSION == meta["spec_version"]
    assert len(fixtures) == meta["fixture_count"] == 64

    cat_counts: Dict[str, int] = {}
    for f in fixtures:
        cat_counts[f["category"]] = cat_counts.get(f["category"], 0) + 1
    assert cat_counts == meta["categories"]

    py_suite = run_canonical_eval_suite(fixtures)
    assert py_suite["total"] == 64
    assert py_suite["passed"] == 64
    assert py_suite["failed"] == 0

    # Cross-check bit-for-bit SHA-256 digest against the TypeScript canonical engine via `npm run eval:ts`.
    npm_exe = shutil.which("npm")
    assert npm_exe is not None, "npm executable must be available on PATH"
    proc = subprocess.run(
        [npm_exe, "run", "eval:ts"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    assert proc.returncode == 0, f"npm run eval:ts failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"

    json_start = proc.stdout.index("{")
    ts_summary = json.loads(proc.stdout[json_start:])

    assert ts_summary["fixtures_total"] == 64
    assert ts_summary["fixtures_passed"] == 64
    assert ts_summary["fixtures_failed"] == 0
    assert ts_summary["fuzzer_violations"] == 0
    assert ts_summary["digest_sha256"] == py_suite["digest_sha256"], (
        f"TS vs Python SHA-256 mismatch: TS={ts_summary['digest_sha256']} PY={py_suite['digest_sha256']}"
    )


def test_tabulate_5000_row_stress_benchmark() -> None:
    row_count = 5000
    lines = [
        "CMG CORRESPONDENT MORTGAGE PURCHASE ADVICE BATCH",
        "InvLn#,Primary Mortgagor,Settle Dt,UPB ($),Note Rate %,Loan_Stat",
    ]
    expected_total_cents = 0
    for i in range(1, row_count + 1):
        amount_dollars = 250000 + (i % 250) * 1000
        expected_total_cents += amount_dollars * 100
        lines.append(f'CMG-{i:06d},Borrower {i},01/15/26,"${amount_dollars}.00",6.375%,FUNDED')

    res = tabulate_spreadsheet({"csv_text": "\n".join(lines), "schema_type": "mortgage_pa"})
    assert res["preamble_rows_skipped"] == 1
    assert res["valid_row_count"] == 5000
    assert len(res["invalid_rows"]) == 0
    assert len(res["duplicate_ids_flagged"]) == 0
    assert res["total_amount_cents"] == expected_total_cents
    assert res["raw_llm_context_overflow"] is True
    assert res["token_reduction_bps"] >= 9800


def test_property_fuzzer_1000_cases_zero_violations() -> None:
    fuzz = run_property_fuzzer(1000, 20261222)
    assert fuzz["cases_run"] == 1000
    assert fuzz["seed"] == 20261222
    assert fuzz["violations"] == []
    assert len(fuzz["invariant_summary"]) == 6
    for inv in fuzz["invariant_summary"]:
        assert inv["checked"] > 150
        assert inv["violations"] == 0


def test_mcp_server_end_to_end_stdio_pipes() -> None:
    mcp_script = PYTHON_DIR / "bizai_mcp.py"
    proc = subprocess.Popen(
        [sys.executable, str(mcp_script), "--tenant", "wst-prod"],
        cwd=str(ROOT),
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )
    assert proc.stdin is not None and proc.stdout is not None

    def send_and_recv(payload: Dict[str, Any]) -> Dict[str, Any]:
        proc.stdin.write(json.dumps(payload) + "\n")
        proc.stdin.flush()
        line = proc.stdout.readline()
        assert line, f"MCP server closed stdout unexpectedly; stderr={proc.stderr.read() if proc.stderr else ''}"
        return json.loads(line)

    try:
        # 1. initialize
        init_resp = send_and_recv(
            {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {},
                    "clientInfo": {"name": "pytest-client", "version": "1.0.0"},
                },
            }
        )
        assert init_resp["id"] == 1
        assert init_resp["result"]["serverInfo"]["name"] == "bizai-rail-mcp"
        assert init_resp["result"]["serverInfo"]["session_tenant_id"] == "wst-prod"
        assert init_resp["result"]["serverInfo"]["zero_retention"] is True

        # 2. notifications/initialized (must produce NO response)
        proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        proc.stdin.flush()

        # 3. tools/list -> must return exact 7 tools
        list_resp = send_and_recv({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        assert list_resp["id"] == 2
        tools = list_resp["result"]["tools"]
        tool_names = [t["name"] for t in tools]
        assert len(tools) == 7
        assert tool_names == [
            "compile_design_workflow",
            "run_agentic_pipeline",
            "tabulate_spreadsheet",
            "score_confidence_triage",
            "rank_gef_models",
            "check_upgrade_promotion_gate",
            "audit_zero_retention_envelope",
        ]

        # 4. tools/call happy path (Westinghouse Nuclear PO v2 STP)
        ok_resp = send_and_recv(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "run_agentic_pipeline",
                    "arguments": {
                        "tenant_id": "wst-prod",
                        "domain": "westinghouse_nuclear_po",
                        "guidance_version": "v2",
                        "memory_enabled": False,
                        "document_text": "\n".join(
                            [
                                "[PAGE 1]",
                                "PO Number: WEC-MCP-100",
                                "Order Total: $250,000.00",
                                "Need By Date: 2027-06-01",
                                "QA Pedigree: ASME Section III / 10 CFR 21",
                                "Test Data: Hydrostatic Cert Attached",
                            ]
                        ),
                        "reference_record": {"quote_amount_cents": 25000000},
                    },
                },
            }
        )
        assert ok_resp["id"] == 3
        assert ok_resp["result"]["isError"] is False
        ok_body = json.loads(ok_resp["result"]["content"][0]["text"])
        assert ok_body["decision"] == "STP_APPROVED"
        assert ok_body["stp_eligible"] is True
        assert ok_body["zero_retention_telemetry"]["tenant_id"] == "wst-prod"

        # 5. tools/call cross-tenant isolation denial
        cross_resp = send_and_recv(
            {
                "jsonrpc": "2.0",
                "id": 4,
                "method": "tools/call",
                "params": {
                    "name": "run_agentic_pipeline",
                    "arguments": {
                        "tenant_id": "cmg-prod",
                        "domain": "cmg_mortgage_bundle",
                        "guidance_version": "v2",
                        "memory_enabled": False,
                        "document_text": "Loan Principal: $300,000.00",
                    },
                },
            }
        )
        assert cross_resp["id"] == 4
        assert cross_resp["result"]["isError"] is True
        cross_body = json.loads(cross_resp["result"]["content"][0]["text"])
        assert cross_body["status"] == "DENIED_TENANT_ISOLATION"

        # 6. tools/call PII persistence denial via audit_zero_retention_envelope
        pii_resp = send_and_recv(
            {
                "jsonrpc": "2.0",
                "id": 5,
                "method": "tools/call",
                "params": {
                    "name": "audit_zero_retention_envelope",
                    "arguments": {
                        "tenant_id": "wst-prod",
                        "requested_tenant_id": "wst-prod",
                        "raw_document": "PO Number: WEC-999 Confidential nuclear parts quote",
                        "memory_opt_in": False,
                        "telemetry_payload": {
                            "raw_text": "leaked snippet",
                            "contact": "engineer@westinghouse.example",
                            "ssn_field": "123-45-6789",
                        },
                    },
                },
            }
        )
        assert pii_resp["id"] == 5
        assert pii_resp["result"]["isError"] is True
        pii_body = json.loads(pii_resp["result"]["content"][0]["text"])
        assert pii_body["status"] == "DENIED_PII_PERSISTENCE"
        assert pii_body["sanitized_telemetry"]["pii_patterns_detected"] >= 3
    finally:
        proc.stdin.close()
        proc.wait(timeout=5)

    assert proc.returncode == 0


def test_mcp_server_immutable_audit_log_never_records_raw_pii() -> None:
    server = BizAIMcpServer(session_tenant_id="wst-prod")

    # Cross-tenant denied call + PII denied call + happy path call
    server.handle_request(
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {
                "name": "compile_design_workflow",
                "arguments": {"tenant_id": "aegis-lon", "prompt": "AEGIS endorsement"},
            },
        }
    )
    server.handle_request(
        {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {
                "name": "audit_zero_retention_envelope",
                "arguments": {
                    "tenant_id": "wst-prod",
                    "requested_tenant_id": "wst-prod",
                    "raw_document": "Private SSN 123-45-6789 for secret.user@bank.example",
                    "memory_opt_in": False,
                    "telemetry_payload": {"leaked_ssn": "123-45-6789", "leaked_email": "secret.user@bank.example"},
                },
            },
        }
    )
    server.handle_request(
        {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "rank_gef_models",
                "arguments": {"weight_accuracy": 70, "weight_speed": 10, "weight_cost": 10, "weight_consistency": 10},
            },
        }
    )

    log = server.audit_log
    assert len(log) == 3
    assert log[0]["outcome"] == "DENIED_TENANT_ISOLATION"
    assert log[1]["outcome"] == "DENIED_PII_PERSISTENCE"
    assert log[2]["outcome"] == "ELIGIBLE:6"

    # Hash chain integrity & immutability
    assert log[1]["prev_entry_sha256"] == log[0]["entry_sha256"]
    assert log[2]["prev_entry_sha256"] == log[1]["entry_sha256"]
    with pytest.raises(TypeError):
        log[0]["outcome"] = "TAMPERED"  # type: ignore[index]

    # Zero raw PII anywhere in audit log
    serialized = json.dumps([dict(entry) for entry in log])
    assert "123-45-6789" not in serialized
    assert "secret.user@bank.example" not in serialized
