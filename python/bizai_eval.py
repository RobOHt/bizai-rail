"""CLI evaluator for the canonical 64-fixture suite + 1,000-case property fuzzer."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from bizai_engine import run_canonical_eval_suite, run_property_fuzzer


def main() -> int:
    fixtures_path = Path(__file__).resolve().parent.parent / "shared" / "fixtures.json"
    with fixtures_path.open("r", encoding="utf-8") as fh:
        fixtures = json.load(fh)

    suite = run_canonical_eval_suite(fixtures)
    fuzzer = run_property_fuzzer(1000, 20261222)

    failed_fixtures = [
        {"id": r["id"], "category": r["category"], "mismatches": r["mismatches"]}
        for r in suite["results"]
        if not r["passed"]
    ]

    summary = {
        "engine": "python",
        "spec_version": suite["spec_version"],
        "fixtures_total": suite["total"],
        "fixtures_passed": suite["passed"],
        "fixtures_failed": suite["failed"],
        "digest_sha256": suite["digest_sha256"],
        "fuzzer_cases_run": fuzzer["cases_run"],
        "fuzzer_seed": fuzzer["seed"],
        "fuzzer_violations": len(fuzzer["violations"]),
        "invariant_summary": fuzzer["invariant_summary"],
        "failed_fixtures": failed_fixtures,
    }

    print(json.dumps(summary, indent=2))

    if suite["failed"] > 0 or len(fuzzer["violations"]) > 0:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
