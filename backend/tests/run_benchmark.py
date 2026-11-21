#!/usr/bin/env python3
"""
Standalone CLI Benchmark & Mathematical Invariant Sanity Suite
Prop Trading Quantitative Simulator 2.0

Executes 6 performance benchmarking stages and verifies 6 critical mathematical invariants.
Returns exit code 0 on success, exit code 1 on failure.
"""

import os
import sys
import time
import numpy as np

# Ensure backend directory is in sys.path
TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.abspath(os.path.join(TESTS_DIR, ".."))
WORKSPACE_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)
if WORKSPACE_DIR not in sys.path:
    sys.path.insert(0, WORKSPACE_DIR)

from engine.data_loader import load_trade_data, clear_trade_cache
from engine.rules_manager import get_rule
from engine.statistics import calculate_microstructure_stats
from engine.monte_carlo import (
    run_aronson_permutation_test,
    run_monte_carlo_resampling_suite,
    run_full_monte_carlo_simulation
)
from main import app
from fastapi.testclient import TestClient


def print_header(title: str):
    print("\n" + "=" * 78)
    print(f" {title.upper()}")
    print("=" * 78)


def main():
    print_header("Prop Simulator 2.0 - Performance & Invariant Benchmark")
    start_total_time = time.perf_counter()

    benchmark_file = os.path.join(WORKSPACE_DIR, "trades", "ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx")
    rule_id = "apex_25k_legacy_intraday"

    if not os.path.exists(benchmark_file):
        print(f"[ERROR] Benchmark dataset not found at: {benchmark_file}")
        sys.exit(1)

    stage_timings = {}
    stage_results = {}
    invariants_passed = []
    invariants_failed = []

    # -------------------------------------------------------------------------
    # STAGE 1: Trade File Loading
    # -------------------------------------------------------------------------
    print("\n[Stage 1/6] Benchmarking Trade File Loading (.xlsx ingestion)...")
    clear_trade_cache()
    t0 = time.perf_counter()
    df = load_trade_data(benchmark_file)
    t1 = time.perf_counter()
    stage_timings["Stage 1: DataLoader (1384 trades)"] = (t1 - t0) * 1000
    stage_results["trades_count"] = len(df)
    print(f"   Completed in {stage_timings['Stage 1: DataLoader (1384 trades)']:.2f} ms ({len(df)} trades loaded)")

    # -------------------------------------------------------------------------
    # STAGE 2: Microstructure Statistics
    # -------------------------------------------------------------------------
    print("\n[Stage 2/6] Benchmarking Microstructure Statistics Engine...")
    rule = get_rule(rule_id)
    t0 = time.perf_counter()
    stats = calculate_microstructure_stats(df, rule)
    t1 = time.perf_counter()
    stage_timings["Stage 2: Microstructure Stats"] = (t1 - t0) * 1000
    stage_results["gross_pnl"] = stats["gross_pnl"]
    stage_results["sharpe"] = stats["sharpe_ratio"]
    stage_results["max_dd"] = stats["hist_max_dd"]
    print(f"   Completed in {stage_timings['Stage 2: Microstructure Stats']:.2f} ms (Gross PnL: ${stats['gross_pnl']:,.2f}, Sharpe: {stats['sharpe_ratio']})")

    # -------------------------------------------------------------------------
    # STAGE 3: Aronson Permutation Test
    # -------------------------------------------------------------------------
    print("\n[Stage 3/6] Benchmarking Aronson Permutation Test (1,500 permutations)...")
    pnl_array = df["Clean_Profit"].to_numpy(dtype=float)
    t0 = time.perf_counter()
    aronson = run_aronson_permutation_test(pnl_array, num_permutations=1500)
    t1 = time.perf_counter()
    stage_timings["Stage 3: Aronson Permutation (1,500 iters)"] = (t1 - t0) * 1000
    stage_results["aronson_p"] = aronson["p_value"]
    print(f"   Completed in {stage_timings['Stage 3: Aronson Permutation (1,500 iters)']:.2f} ms (p-value: {aronson['p_value']:.4f}, status: {aronson['status']})")

    # -------------------------------------------------------------------------
    # STAGE 4: cTrader Resampling Suite (4 Methods)
    # -------------------------------------------------------------------------
    print("\n[Stage 4/6] Benchmarking cTrader Resampling Suite (4 methods x 600 iters)...")
    t0 = time.perf_counter()
    ctrader_suite = run_monte_carlo_resampling_suite(
        pnl_array,
        target=3000.0,
        buffer=1500.0,
        iterations=600,
        block_size=4
    )
    t1 = time.perf_counter()
    stage_timings["Stage 4: cTrader Suite (Reshuffle/Boot/Block/Stat)"] = (t1 - t0) * 1000
    print(f"   Completed in {stage_timings['Stage 4: cTrader Suite (Reshuffle/Boot/Block/Stat)']:.2f} ms")
    for method, m_data in ctrader_suite.items():
        print(f"      - {method.capitalize():12s}: Pass Rate = {m_data['pass_rate']:.1f}%, DD(95%) = ${m_data['dd_95']:,.2f}")

    # -------------------------------------------------------------------------
    # STAGE 5: Full Monte Carlo Simulation (Daily Blocks)
    # -------------------------------------------------------------------------
    print("\n[Stage 5/6] Benchmarking Full Monte Carlo Simulation (600 iterations)...")
    t0 = time.perf_counter()
    mc_results = run_full_monte_carlo_simulation(df, rule, iterations=600)
    t1 = time.perf_counter()
    stage_timings["Stage 5: Full Monte Carlo Simulation (600 iters)"] = (t1 - t0) * 1000
    stage_results["mc_pass_rate"] = mc_results["pass_rate"]
    print(f"   Completed in {stage_timings['Stage 5: Full Monte Carlo Simulation (600 iters)']:.2f} ms (Pass Rate: {mc_results['pass_rate']:.1f}%, EV: +${mc_results['expected_value_base']:,.2f})")

    # -------------------------------------------------------------------------
    # STAGE 6: End-to-End API `/api/simulate`
    # -------------------------------------------------------------------------
    print("\n[Stage 6/6] Benchmarking FastAPI TestClient End-to-End `/api/simulate` (300 iters)...")
    client = TestClient(app)
    t0 = time.perf_counter()
    res = client.post("/api/simulate", json={
        "trade_filename": "ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx",
        "rule_id": rule_id,
        "iterations": 300
    })
    t1 = time.perf_counter()
    stage_timings["Stage 6: API POST /api/simulate (E2E)"] = (t1 - t0) * 1000
    if res.status_code != 200:
        print(f"[ERROR] API Simulation failed with status {res.status_code}: {res.text}")
        sys.exit(1)
    api_data = res.json()
    print(f"   Completed in {stage_timings['Stage 6: API POST /api/simulate (E2E)']:.2f} ms (Status: {res.status_code} OK)")

    # -------------------------------------------------------------------------
    # MATHEMATICAL INVARIANT AUDITS (6 Invariants)
    # -------------------------------------------------------------------------
    print_header("Mathematical Invariant Verification")

    # Invariant 1: Sum of Clean_Profit equals gross_pnl within 5 cents
    sum_profit = round(float(df["Clean_Profit"].sum()), 2)
    inv1_diff = abs(stats["gross_pnl"] - sum_profit)
    if inv1_diff < 0.05:
        invariants_passed.append(f"Invariant 1: gross_pnl (${stats['gross_pnl']:,.2f}) == sum(Clean_Profit) (${sum_profit:,.2f}) [Diff: {inv1_diff:.4f}]")
    else:
        invariants_failed.append(f"Invariant 1 FAILED: gross_pnl {stats['gross_pnl']} != sum(Clean_Profit) {sum_profit}")

    # Invariant 2: Win rate strictly bounded between 0% and 100%
    if 0.0 <= stats["win_rate"] <= 100.0:
        invariants_passed.append(f"Invariant 2: 0.0 <= win_rate ({stats['win_rate']}%) <= 100.0")
    else:
        invariants_failed.append(f"Invariant 2 FAILED: win_rate {stats['win_rate']} out of bounds [0, 100]")

    # Invariant 3: Historical max drawdown is non-negative
    if stats["hist_max_dd"] >= 0.0:
        invariants_passed.append(f"Invariant 3: hist_max_dd (${stats['hist_max_dd']:,.2f}) >= 0.0")
    else:
        invariants_failed.append(f"Invariant 3 FAILED: hist_max_dd {stats['hist_max_dd']} is negative")

    # Invariant 4: Monte Carlo pass rate strictly bounded between 0% and 100%
    if 0.0 <= mc_results["pass_rate"] <= 100.0:
        invariants_passed.append(f"Invariant 4: 0.0 <= mc_pass_rate ({mc_results['pass_rate']}%) <= 100.0")
    else:
        invariants_failed.append(f"Invariant 4 FAILED: mc_pass_rate {mc_results['pass_rate']} out of bounds [0, 100]")

    # Invariant 5: Aronson permutation p-value strictly bounded between 0.0 and 1.0
    if 0.0 <= aronson["p_value"] <= 1.0:
        invariants_passed.append(f"Invariant 5: 0.0 <= aronson_p_value ({aronson['p_value']:.4f}) <= 1.0")
    else:
        invariants_failed.append(f"Invariant 5 FAILED: aronson_p_value {aronson['p_value']} out of bounds [0, 1]")

    # Invariant 6: Final point of equity curve equals gross PnL
    curve = stats["equity_curve"]
    final_equity = curve[-1]["equity"] if curve else None
    if final_equity is not None and abs(final_equity - stats["gross_pnl"]) < 0.05:
        invariants_passed.append(f"Invariant 6: final_equity_curve (${final_equity:,.2f}) == gross_pnl (${stats['gross_pnl']:,.2f})")
    else:
        invariants_failed.append(f"Invariant 6 FAILED: final_equity {final_equity} != gross_pnl {stats['gross_pnl']}")

    for p in invariants_passed:
        print(f"   [PASS] {p}")
    for f in invariants_failed:
        print(f"   [FAIL] {f}")

    # -------------------------------------------------------------------------
    # SUMMARY TIMING TABLE
    # -------------------------------------------------------------------------
    print_header("Benchmark Summary Timings")
    print(f" {'Execution Stage':<50} | {'Latency':>18}")
    print("-" * 78)
    for stage, ms in stage_timings.items():
        print(f" {stage:<50} | {ms:>14.2f} ms")
    print("-" * 78)
    total_elapsed = (time.perf_counter() - start_total_time)
    print(f" {'Total Benchmark Runtime':<50} | {total_elapsed:>15.2f} s")
    print("=" * 78)

    # -------------------------------------------------------------------------
    # FINAL EXIT CODE SEMANTICS
    # -------------------------------------------------------------------------
    if len(invariants_failed) == 0 and len(invariants_passed) == 6:
        print("\n>>> ALL 6 EXECUTION STAGES COMPLETED AND ALL 6 INVARIANTS VERIFIED! EXIT CODE: 0\n")
        sys.exit(0)
    else:
        print(f"\n>>> INVARIANT VERIFICATION FAILED ({len(invariants_failed)} failures)! EXIT CODE: 1\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
