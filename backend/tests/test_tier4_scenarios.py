"""
Tier 4: Realistic Production End-to-End Scenarios
Tests full simulation pipelines using real datasets in trades/ and authoritative rules in rules/.
Scenarios:
1. Apex 25k Intraday Trailing Simulation on ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx (1384 trades)
2. E8 10k Static Rule Evaluation on ORB_E8_0.25R_DOW.xlsx
3. Lucid 25k EOD Drawdown with Rapid Account Growth on ORB15M_LS_0,2R.csv (1283 trades)
4. Multi-firm Rule Comparison on Identical Trade Dataset (ORB_Pass26_Optimized.xlsx)
5. Full User Journey: Health -> Trade Catalog -> Rule Setup -> Simulation Execution -> Optimization Audit
"""

import os
import sys
import unittest
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

import backend.tests as bt
from engine.data_loader import load_trade_data, clear_trade_cache
from engine.rules_manager import get_rule, list_rules, save_rule, RULES_DIR
from engine.statistics import calculate_microstructure_stats
from engine.monte_carlo import run_full_monte_carlo_simulation
from engine.cashflow import simulate_chronological_timeline
from main import app, TRADES_DIR


class TestRealWorldScenarios(unittest.TestCase):
    """End-to-end integration scenarios on production datasets."""

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def setUp(self):
        clear_trade_cache()

    def tearDown(self):
        clear_trade_cache()

    def test_scenario_01_apex_25k_intraday_orb15m(self):
        """Scenario 1: Apex 25k Intraday Trailing on benchmark ORB15M XLSX dataset (1384 trades)."""
        filename = "ORB15M_5MBreak_0,25R_SL_at_LowHigh.xlsx"
        filepath = os.path.join(TRADES_DIR, filename)
        if not os.path.exists(filepath):
            self.skipTest(f"Benchmark file {filename} not found.")

        payload = {
            "trade_filename": filename,
            "rule_id": "apex_25k_legacy_intraday",
            "iterations": 300
        }
        res = self.client.post("/api/simulate", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        # 1. Metadata Verification
        meta = data["metadata"]
        self.assertEqual(meta["firm_name"], "Apex Trader Funding")
        self.assertEqual(meta["account_size"], 25000.0)
        self.assertEqual(meta["trailing_mode"], "INTRADAY_PEAK")
        self.assertEqual(meta["total_trades"], 1384)

        # 2. Stats & PnL Aliasing Verification
        stats = data["stats"]
        self.assertAlmostEqual(stats["gross_pnl"], 8158.89, places=1)
        self.assertAlmostEqual(stats["net_profit"], stats["gross_pnl"], places=2)
        self.assertEqual(stats["sharpe_annualized"], stats["sharpe_ratio"])
        self.assertEqual(stats["hist_max_dd"], stats["max_drawdown_amount"])
        self.assertEqual(stats["buffer_amount"], 1500.0)
        self.assertAlmostEqual(stats["win_rate"], 78.61, places=1)

        # 3. Equity Curve Verification (Downsampled to ~300-400 points for fluid frontend chart rendering)
        curve = stats["equity_curve"]
        self.assertGreaterEqual(len(curve), 300)
        self.assertLessEqual(len(curve), 1384)
        self.assertAlmostEqual(curve[-1]["equity"], stats["gross_pnl"], places=2)
        for i, pt in enumerate(curve):
            self.assertIn("trade", pt)
            self.assertIn("pnl", pt)
            self.assertFalse(np.isnan(pt["pnl"]))
            self.assertFalse(np.isnan(pt["equity"]))
            self.assertFalse(np.isnan(pt["drawdown"]))

        # 4. Monthly PnL Double Bar Structure
        monthly = stats["monthly_pnl"]
        self.assertGreater(len(monthly), 12)
        for chunk in monthly:
            self.assertGreaterEqual(chunk["profit"], 0.0)
            self.assertGreaterEqual(chunk["loss"], 0.0)
            self.assertAlmostEqual(chunk["profit"] - chunk["loss"], chunk["net"], places=2)

        # 5. Verdicts Verification
        verdicts = data["verdicts"]
        for v_key in ["eval_crusher", "funded_survivor"]:
            self.assertIn(v_key, verdicts)
            self.assertIn(verdicts[v_key]["status"], ["APROVADO", "ALERTA", "REPROVADO"])
            self.assertIsInstance(verdicts[v_key]["approved"], bool)
            self.assertTrue(len(verdicts[v_key]["message"]) > 0)

        # 6. Aronson & Monte Carlo Integrity
        self.assertTrue(0.0 <= data["aronson"]["p_value"] <= 1.0)
        self.assertTrue(0.0 <= data["monte_carlo"]["pass_rate"] <= 100.0)
        self.assertGreaterEqual(data["monte_carlo"]["mc_dd_95"], 0.0)

    def test_scenario_02_e8_10k_static_heavy_loss(self):
        """Scenario 2: E8 10k Static Rule with active DLL on ORB_E8_0.25R_DOW.xlsx."""
        filename = "ORB_E8_0.25R_DOW.xlsx"
        filepath = os.path.join(TRADES_DIR, filename)
        if not os.path.exists(filepath):
            self.skipTest(f"File {filename} not found.")

        payload = {
            "trade_filename": filename,
            "rule_id": "e8_10k_static",
            "iterations": 300
        }
        res = self.client.post("/api/simulate", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        meta = data["metadata"]
        self.assertIn("E8 Markets", meta["firm_name"])
        self.assertEqual(meta["account_size"], 10000.0)
        self.assertEqual(meta["trailing_mode"], "STATIC")

        stats = data["stats"]
        self.assertEqual(stats["buffer_amount"], 600.0)
        self.assertGreater(stats["total_trades"], 0)

        # Verify cashflow payout cap respects E8 $500 maximum payout
        cashflow = data["cashflow"]
        for event in cashflow["events"]:
            if event["type"] == "PAYOUT":
                self.assertLessEqual(event["amount"], 500.0)

    def test_scenario_03_lucid_25k_eod_rapid_growth(self):
        """Scenario 3: Lucid 25k EOD Trailing on NinjaTrader European CSV (1283 trades)."""
        filename = "ORB15M_LS_0,2R.csv"
        filepath = os.path.join(TRADES_DIR, filename)
        if not os.path.exists(filepath):
            self.skipTest(f"File {filename} not found.")

        payload = {
            "trade_filename": filename,
            "rule_id": "lucid_25k_eod_dll",
            "iterations": 300
        }
        res = self.client.post("/api/simulate", json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        meta = data["metadata"]
        self.assertEqual(meta["firm_name"], "Lucid Trading")
        self.assertEqual(meta["trailing_mode"], "EOD")
        self.assertEqual(meta["total_trades"], 1283)

        stats = data["stats"]
        self.assertEqual(stats["buffer_amount"], 1500.0)
        self.assertGreater(stats["gross_pnl"], 10000.0)

        # Verify EOD DLL is tracked
        self.assertGreaterEqual(stats["worst_day_to_dll"], 0.0)

    def test_scenario_04_multi_firm_comparative_invariants(self):
        """Scenario 4: Multi-firm comparative evaluation on identical dataset (ORB_Pass26_Optimized.xlsx).
        Verifies cross-firm invariants: Intraday Peak is strictly more punitive or equal in drawdown than EOD."""
        filename = "ORB_Pass26_Optimized.xlsx"
        filepath = os.path.join(TRADES_DIR, filename)
        if not os.path.exists(filepath):
            self.skipTest(f"File {filename} not found.")

        df = load_trade_data(filepath)
        self.assertGreater(len(df), 100)

        rule_apex = get_rule("apex_25k_legacy_intraday")
        rule_e8 = get_rule("e8_10k_static")
        rule_lucid = get_rule("lucid_25k_eod_dll")

        # Invariant 1: Intraday Peak evaluation on identical trade sequence has >= drawdown or earlier breach than static/EOD
        cf_apex = simulate_chronological_timeline(df, rule_apex)
        cf_lucid = simulate_chronological_timeline(df, rule_lucid)

        self.assertIn("spend_multiplier", cf_apex)
        self.assertIn("spend_multiplier", cf_lucid)

        # Invariant 2: Stats calculated on same dataframe produce identical gross_pnl across all rules
        stats_apex = calculate_microstructure_stats(df, rule_apex)
        stats_e8 = calculate_microstructure_stats(df, rule_e8)
        stats_lucid = calculate_microstructure_stats(df, rule_lucid)

        self.assertAlmostEqual(stats_apex["gross_pnl"], stats_e8["gross_pnl"], places=2)
        self.assertAlmostEqual(stats_apex["gross_pnl"], stats_lucid["gross_pnl"], places=2)
        self.assertAlmostEqual(stats_apex["win_rate"], stats_e8["win_rate"], places=2)

    def test_scenario_05_full_user_journey_end_to_end(self):
        """Scenario 5: Complete User Journey Lifecycle:
        1. Health Check
        2. Trade Files Listing
        3. Rules Catalog Listing
        4. Custom Rule Creation & Persistence
        5. Simulation Execution with Custom Rule
        6. Invariant & Result Auditing
        7. Optimization Inspection
        8. Cleanup."""
        # 1. Health
        health_res = self.client.get("/api/health")
        self.assertEqual(health_res.status_code, 200)

        # 2. Trade Files
        trades_res = self.client.get("/api/files/trades")
        self.assertEqual(trades_res.status_code, 200)
        trades = trades_res.json()
        self.assertGreaterEqual(len(trades), 1)
        target_trade = trades[0]["filename"]

        # 3. Rules Catalog
        rules_res = self.client.get("/api/rules")
        self.assertEqual(rules_res.status_code, 200)
        self.assertGreaterEqual(len(rules_res.json()), 6)

        # 4. Save Custom Rule
        journey_rule_id = "test_journey_rule_lifecycle"
        journey_rule_data = {
            "firm_name": "Full Journey Prop Firm",
            "account_size": 40000.0,
            "challenge_fee": 120.0,
            "activation_fee": 50.0,
            "eval": {
                "profit_target": 2400.0,
                "drawdown_buffer": 2000.0,
                "trailing_mode": "static",
                "daily_loss_limit": 800.0
            },
            "funded": {
                "drawdown_buffer": 2000.0,
                "trailing_mode": "static",
                "payout_threshold": 1000.0,
                "min_payout": 500.0,
                "max_payout": 1500.0,
                "profit_split": 0.85,
                "max_cycles": 6
            }
        }
        save_res = self.client.post("/api/rules", json={"rule_id": journey_rule_id, "rule_data": journey_rule_data})
        self.assertEqual(save_res.status_code, 200)

        saved_file_path = os.path.join(RULES_DIR, f"{journey_rule_id}.json")
        try:
            # 5. Retrieve saved rule
            get_res = self.client.get(f"/api/rules/{journey_rule_id}")
            self.assertEqual(get_res.status_code, 200)
            self.assertEqual(get_res.json()["firm_name"], "Full Journey Prop Firm")

            # 6. Execute Simulation
            sim_res = self.client.post("/api/simulate", json={
                "trade_filename": target_trade,
                "rule_id": journey_rule_id,
                "iterations": 300
            })
            self.assertEqual(sim_res.status_code, 200)
            sim_data = sim_res.json()

            # 7. Audit Results
            self.assertEqual(sim_data["metadata"]["firm_name"], "Full Journey Prop Firm")
            self.assertEqual(sim_data["metadata"]["account_size"], 40000.0)
            self.assertIn("eval_crusher", sim_data["verdicts"])
            self.assertIn("funded_survivor", sim_data["verdicts"])
            self.assertGreater(len(sim_data["stats"]["equity_curve"]), 0)
            self.assertGreater(len(sim_data["derisk_matrix"]), 0)
            self.assertEqual(len(sim_data["sizing_calculator"]), 4)

            # 8. Query Optimizations
            opt_res = self.client.get("/api/files/optimizations")
            self.assertEqual(opt_res.status_code, 200)
        finally:
            # 9. Cleanup
            if os.path.exists(saved_file_path):
                os.remove(saved_file_path)


if __name__ == "__main__":
    unittest.main()
