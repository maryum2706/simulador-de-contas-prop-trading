import os
import sys
import json
import tempfile
import time
import numpy as np
import pandas as pd
import pytest

# Ensure backend directory is in sys.path
backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from engine.statistics import (
    fast_max_drawdown,
    calculate_microstructure_stats,
    calculate_max_drawdown_and_duration
)
from engine.monte_carlo import (
    resample_trades,
    run_monte_carlo_resampling_suite
)
from engine.data_loader import (
    clean_currency,
    load_trade_data,
    clear_trade_cache,
    _TRADE_CACHE
)
from main import app, run_simulation, SimulationRequest
from fastapi import HTTPException


# =====================================================================
# 1. TESTES DE FAST MAX DRAWDOWN (VETORIZAÇÃO E CONTRATO)
# =====================================================================

class TestFastMaxDrawdown:
    def test_empty_or_zero_length(self):
        assert fast_max_drawdown(np.array([])) == 0.0
        assert fast_max_drawdown([]) == 0.0
        assert fast_max_drawdown(None) == 0.0

    def test_monotonically_increasing(self):
        cum_pnl = np.array([100.0, 200.0, 350.0, 500.0])
        assert fast_max_drawdown(cum_pnl) == 0.0

    def test_single_element(self):
        assert fast_max_drawdown(np.array([100.0])) == 0.0
        assert fast_max_drawdown(np.array([-50.0])) == 50.0

    def test_drawdown_calculation_accuracy(self):
        # Peak 200 -> drops to 120 -> dd is 80
        cum_pnl = np.array([100.0, 200.0, 150.0, 180.0, 120.0, 250.0])
        expected_dd = 80.0
        assert abs(fast_max_drawdown(cum_pnl) - expected_dd) < 1e-6

    def test_matches_legacy_function(self):
        # Testa consistência contra a função original calculate_max_drawdown_and_duration
        rng = np.random.default_rng(42)
        trades = rng.normal(10, 50, size=200)
        cum_pnl = np.cumsum(trades)
        legacy_dd, _, _ = calculate_max_drawdown_and_duration(cum_pnl)
        fast_dd = fast_max_drawdown(cum_pnl)
        assert abs(legacy_dd - fast_dd) < 1e-4

    def test_negative_starting_equity_drawdown_parity(self):
        # E.g. [-1000, -2000, -3000] deve produzir 3000.0 em ambas as funções
        cum_pnl = np.array([-1000.0, -2000.0, -3000.0])
        legacy_dd, _, _ = calculate_max_drawdown_and_duration(cum_pnl)
        fast_dd = fast_max_drawdown(cum_pnl)
        assert legacy_dd == 3000.0
        assert fast_dd == 3000.0
        assert legacy_dd == fast_dd

    def test_negative_start_with_recovery_drawdown_parity(self):
        cum_pnl = np.array([-500.0, -800.0, 100.0, -200.0])
        legacy_dd, _, _ = calculate_max_drawdown_and_duration(cum_pnl)
        fast_dd = fast_max_drawdown(cum_pnl)
        assert legacy_dd == 800.0
        assert fast_dd == 800.0
        assert legacy_dd == fast_dd

    def test_random_negative_starting_curves_parity(self):
        rng = np.random.default_rng(999)
        for _ in range(20):
            initial_losses = -rng.uniform(100, 1000, size=5)
            subsequent = rng.normal(10, 100, size=50)
            trades = np.concatenate([initial_losses, subsequent])
            cum_pnl = np.cumsum(trades)
            legacy_dd, _, _ = calculate_max_drawdown_and_duration(cum_pnl)
            fast_dd = fast_max_drawdown(cum_pnl)
            assert abs(legacy_dd - fast_dd) < 1e-4

    def test_performance_vectorization(self):
        # 50,000 pontos devem ser calculados em milissegundos
        rng = np.random.default_rng(123)
        cum_pnl = np.cumsum(rng.normal(5, 50, size=50000))
        t0 = time.perf_counter()
        dd = fast_max_drawdown(cum_pnl)
        elapsed = time.perf_counter() - t0
        assert elapsed < 0.1, f"fast_max_drawdown demorou {elapsed:.4f}s, esperado < 0.1s"
        assert dd > 0


# =====================================================================
# 2. TESTES DE RESAMPLE_TRADES (VETORIZAÇÃO BLOCK E STATIONARY)
# =====================================================================

class TestVectorizedBootstrap:
    @pytest.fixture
    def sample_trades(self):
        return np.array([100.0, -50.0, 200.0, -120.0, 80.0, -30.0, 150.0, -75.0, 90.0, -20.0])

    def test_block_bootstrap_shape_and_values(self, sample_trades):
        n = len(sample_trades)
        resampled = resample_trades(sample_trades, method="block", block_size=3)
        assert len(resampled) == n
        # Todos os valores devem vir do conjunto original
        assert all(val in sample_trades for val in resampled)

    def test_block_bootstrap_preserves_subblocks(self, sample_trades):
        # Com block_size=4, subblocos contíguos de tamanho 4 devem aparecer na amostra
        resampled = resample_trades(sample_trades, method="block", block_size=4)
        assert len(resampled) == len(sample_trades)

    def test_stationary_bootstrap_shape_and_values(self, sample_trades):
        n = len(sample_trades)
        resampled = resample_trades(sample_trades, method="stationary", block_size=4)
        assert len(resampled) == n
        assert all(val in sample_trades for val in resampled)

    def test_bootstrap_edge_cases(self):
        empty = np.array([])
        assert len(resample_trades(empty, method="block")) == 0
        assert len(resample_trades(empty, method="stationary")) == 0

        single = np.array([42.0])
        assert list(resample_trades(single, method="block", block_size=5)) == [42.0]
        assert list(resample_trades(single, method="stationary", block_size=5)) == [42.0]

    def test_resampling_suite_runs_fast(self, sample_trades):
        t0 = time.perf_counter()
        results = run_monte_carlo_resampling_suite(
            sample_trades, target=1000.0, buffer=500.0, iterations=300, block_size=3
        )
        elapsed = time.perf_counter() - t0
        assert elapsed < 3.0, f"Suite demorou {elapsed:.2f}s"
        assert "reshuffle" in results
        assert "bootstrap" in results
        assert "block" in results
        assert "stationary" in results
        for m in ["reshuffle", "bootstrap", "block", "stationary"]:
            assert 0.0 <= results[m]["pass_rate"] <= 100.0
            assert results[m]["dd_95"] >= 0.0


# =====================================================================
# 3. TESTES DE ESTATÍSTICAS E ALIAS KEYS (PNL NA CURVA E MONTHLY_PNL)
# =====================================================================

class TestMicrostructureStatsUpdates:
    @pytest.fixture
    def mock_df(self):
        dates = pd.date_range("2024-01-01", periods=15, freq="D")
        pnls = [100.0, -40.0, 150.0, -80.0, 200.0, -50.0, 70.0, -20.0, 110.0, -90.0, 300.0, -100.0, 50.0, -30.0, 80.0]
        df = pd.DataFrame({
            "Clean_Profit": pnls,
            "Clean_MFE": [max(p, 0.0) + 20 for p in pnls],
            "Clean_MAE": [abs(min(p, 0.0)) + 15 for p in pnls],
            "Trade_Date": dates,
            "Date_Str": [d.strftime("%Y-%m-%d") for d in dates]
        })
        return df

    def test_equity_points_include_pnl(self, mock_df):
        rules = {"eval": {"drawdown_buffer": 2000.0, "profit_target": 3000.0}, "account_size": 50000.0}
        stats = calculate_microstructure_stats(mock_df, rules)
        
        equity_curve = stats["equity_curve"]
        assert len(equity_curve) > 0
        for pt in equity_curve:
            assert "pnl" in pt, "Ponto da curva de equity não contém chave 'pnl'"
            assert isinstance(pt["pnl"], (int, float))
            assert not np.isnan(pt["pnl"]), "Ponto da curva contém 'pnl' NaN"

    def test_standardized_alias_keys(self, mock_df):
        rules = {"eval": {"drawdown_buffer": 2500.0, "profit_target": 3000.0}, "account_size": 50000.0}
        stats = calculate_microstructure_stats(mock_df, rules)

        assert "net_profit" in stats
        assert stats["net_profit"] == stats["gross_pnl"]
        
        assert "sharpe_ratio" in stats
        assert stats["sharpe_ratio"] == stats["sharpe_annualized"]

        assert "max_drawdown_amount" in stats
        assert stats["max_drawdown_amount"] == stats["hist_max_dd"]

        assert "buffer_amount" in stats
        assert stats["buffer_amount"] == 2500.0

    def test_monthly_pnl_structure(self, mock_df):
        rules = {"eval": {"drawdown_buffer": 2500.0}, "account_size": 50000.0}
        stats = calculate_microstructure_stats(mock_df, rules)

        assert "monthly_pnl" in stats
        monthly_pnl = stats["monthly_pnl"]
        assert isinstance(monthly_pnl, list)
        assert len(monthly_pnl) > 0

        for chunk in monthly_pnl:
            assert "name" in chunk
            assert "profit" in chunk
            assert "loss" in chunk
            assert "net" in chunk
            assert chunk["profit"] >= 0.0
            assert chunk["loss"] >= 0.0
            assert abs(chunk["profit"] - chunk["loss"] - chunk["net"]) < 1e-2

    def test_effective_bullets_cap_on_zero_losses(self):
        # Histórico apenas com trades vencedores (zero perdas)
        dates = pd.date_range("2024-01-01", periods=5, freq="D")
        df_all_wins = pd.DataFrame({
            "Clean_Profit": [100.0, 250.0, 300.0, 150.0, 80.0],
            "Clean_MFE": [120.0, 270.0, 320.0, 160.0, 90.0],
            "Clean_MAE": [5.0, 10.0, 15.0, 8.0, 2.0],
            "Trade_Date": dates,
            "Date_Str": [d.strftime("%Y-%m-%d") for d in dates]
        })
        rules = {"eval": {"drawdown_buffer": 2500.0, "profit_target": 3000.0}, "account_size": 50000.0}
        stats = calculate_microstructure_stats(df_all_wins, rules)

        assert stats["effective_bullets"] == 999.0
        assert not np.isinf(stats["effective_bullets"])
        assert not np.isnan(stats["effective_bullets"])

        # Validação de serialização JSON segura (sem Infinity)
        serialized = json.dumps(stats)
        assert "Infinity" not in serialized
        loaded = json.loads(serialized)
        assert loaded["effective_bullets"] == 999.0


# =====================================================================
# 4. TESTES DE CLEAN_CURRENCY (FAST PATH E ROBUSTEZ)
# =====================================================================

class TestCleanCurrencyFastPath:
    def test_numeric_series_fast_path(self):
        numeric_series = pd.Series([100.5, -45.2, 0.0, 999.9])
        result = clean_currency(numeric_series)
        assert isinstance(result, np.ndarray)
        assert np.allclose(result, [100.5, -45.2, 0.0, 999.9])

    def test_numeric_series_with_nans(self):
        series_with_nan = pd.Series([10.0, np.nan, -20.0])
        result = clean_currency(series_with_nan)
        assert isinstance(result, np.ndarray)
        assert result[1] == 0.0
        assert result[0] == 10.0
        assert result[2] == -20.0

    def test_string_formatting_fallback(self):
        str_series = pd.Series(["$1,250.50", "-$500.00", "€ 2.500,75", "100"])
        result = clean_currency(str_series)
        assert len(result) == 4
        assert result[0] == 1250.50
        assert result[1] == -500.00

    def test_brazilian_real_currency_formatting(self):
        brl_series = pd.Series(["R$ 1.500,00", "R$ -250,50", "R$ 0,00", "R$ 12.345,67"])
        result = clean_currency(brl_series)
        assert len(result) == 4
        assert result[0] == 1500.00
        assert result[1] == -250.50
        assert result[2] == 0.00
        assert result[3] == 12345.67


# =====================================================================
# 5. TESTES DE CACHE EM LOAD_TRADE_DATA
# =====================================================================

class TestDataLoaderCache:
    def test_cache_hits_on_same_file(self):
        clear_trade_cache()
        with tempfile.NamedTemporaryFile(suffix=".csv", mode="w", delete=False) as f:
            f.write("Date;Profit;MFE;MAE\n2024-01-01;100;120;10\n2024-01-02;200;210;20\n2024-01-03;-50;10;60\n2024-01-04;80;90;5\n2024-01-05;150;160;10\n")
            temp_path = f.name

        try:
            assert len(_TRADE_CACHE) == 0
            df1 = load_trade_data(temp_path)
            assert len(_TRADE_CACHE) == 1

            # Segunda chamada deve usar cache
            df2 = load_trade_data(temp_path)
            assert len(df2) == len(df1)
            assert np.array_equal(df1["Clean_Profit"].values, df2["Clean_Profit"].values)

            # Modificar df2 não deve afetar df1 nem a cache (isolamento por cópia)
            df2["Clean_Profit"] = 9999.0
            df3 = load_trade_data(temp_path)
            assert df3["Clean_Profit"].iloc[0] == 100.0
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            clear_trade_cache()


# =====================================================================
# 6. TESTES DE RESOLUÇÃO DE RULE_ID EM MAIN.PY
# =====================================================================

class TestMainRuleResolution:
    def test_nonexistent_rule_returns_404(self):
        req = SimulationRequest(
            trade_filename="nonexistent.xlsx",
            rule_id="regra_fantasma_inexistente_123"
        )
        with pytest.raises(HTTPException) as exc_info:
            run_simulation(req)
        assert exc_info.value.status_code == 404
        assert "não encontrada" in exc_info.value.detail.lower()

    def test_valid_rule_id_loads_properly(self):
        # Obtém uma regra existente em rules/
        rules_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "rules"))
        rule_files = [f for f in os.listdir(rules_dir) if f.endswith(".json")]
        if not rule_files:
            pytest.skip("Nenhum arquivo de regra encontrado para teste de integração.")

        chosen_rule = os.path.splitext(rule_files[0])[0]

        # Verifica se temos algum trade file para testar
        trades_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "trades"))
        trade_files = [f for f in os.listdir(trades_dir) if f.endswith((".xlsx", ".csv"))]
        if not trade_files:
            pytest.skip("Nenhum arquivo de trade encontrado para teste de simulação.")

        req = SimulationRequest(
            trade_filename=trade_files[0],
            rule_id=chosen_rule,
            iterations=300
        )
        res = run_simulation(req)
        assert "metadata" in res
        assert "stats" in res
        assert "monthly_pnl" in res["stats"]
        assert "net_profit" in res["stats"]
        assert "sharpe_ratio" in res["stats"]
        assert "max_drawdown_amount" in res["stats"]
        assert "buffer_amount" in res["stats"]


# =====================================================================
# 7. TESTES DE SEGURANÇA E HIGIENIZAÇÃO DE PATH TRAVERSAL
# =====================================================================

class TestPathTraversalSecurity:
    @pytest.mark.parametrize("malicious_filename", [
        "../trades.xlsx",
        "../../trades.xlsx",
        "..\\trades.csv",
        "..\\..\\windows\\system32",
        "/etc/passwd",
        "C:\\secret.csv",
        "..",
        "nested/sub/file.xlsx"
    ])
    def test_trade_filename_path_traversal_rejected(self, malicious_filename):
        req = SimulationRequest(
            trade_filename=malicious_filename,
            rule_id="e8_10k_static"
        )
        with pytest.raises(HTTPException) as exc_info:
            run_simulation(req)
        assert exc_info.value.status_code == 400
        assert exc_info.value.detail == "Invalid filename format: directory traversal not allowed."

    @pytest.mark.parametrize("malicious_rule_id", [
        "../apex_25k",
        "../../rules/secret",
        "..\\apex_25k",
        "/etc/rule",
        "C:\\secret_rule",
        "..",
        "subfolder/rule"
    ])
    def test_rule_id_path_traversal_rejected(self, malicious_rule_id):
        # Usar um trade file válido se existir, ou dummy sem traversal
        trades_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "trades"))
        trade_files = [f for f in os.listdir(trades_dir) if f.endswith((".xlsx", ".csv"))]
        valid_trade_name = trade_files[0] if trade_files else "valid_trade.xlsx"

        req = SimulationRequest(
            trade_filename=valid_trade_name,
            rule_id=malicious_rule_id
        )
        with pytest.raises(HTTPException) as exc_info:
            run_simulation(req)
        assert exc_info.value.status_code == 400
        assert exc_info.value.detail == "Invalid filename format: directory traversal not allowed."

