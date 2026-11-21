import numpy as np
import pandas as pd
from typing import Dict, Any, List, Tuple
from .statistics import calculate_max_drawdown_and_duration, fast_max_drawdown
from .data_loader import build_daily_trade_blocks

# =====================================================================
# 1. TESTE DE PERMUTAÇÃO DE ARONSON (DETRENDED MONTE CARLO PERMUTATION)
# =====================================================================

def run_aronson_permutation_test(pnl_array: np.ndarray, num_permutations: int = 2500) -> Dict[str, Any]:
    """
    Teste de Permutação de Monte Carlo com desassociação de tendência (Detrended MCP).
    Testa se o retorno médio do modelo é estatisticamente superior a ruído aleatório (p-valor).
    Retorna o p-valor e a distribuição dos retornos permutados para renderização no gráfico.
    """
    n = len(pnl_array)
    if n < 5:
        return {"p_value": 1.0, "status": "REJEITADO", "histogram": [], "strategy_mean": 0.0}

    original_mean = float(np.mean(pnl_array))
    if original_mean <= 0:
        return {"p_value": 1.0, "status": "REJEITADO", "histogram": [], "strategy_mean": original_mean}

    detrended_pnl = pnl_array - original_mean
    random_signs = np.random.choice([-1.0, 1.0], size=(num_permutations, n))
    permuted_means = np.mean(random_signs * detrended_pnl, axis=1)

    exceedances = int(np.sum(permuted_means >= original_mean))
    p_value = float((exceedances + 1.0) / (num_permutations + 1.0))

    if p_value < 0.01:
        status = "EDGE_CONFIRMADO"
        label = "Alpha Confirmado (p < 0.01 - 99% Confiança)"
    elif p_value < 0.05:
        status = "EDGE_ACEITAVEL"
        label = "Alpha Aceitável (p < 0.05 - 95% Confiança)"
    else:
        status = "REJEITADO"
        label = "Ruído / Overfitting Provável (p >= 0.05)"

    # Construção do histograma para o gráfico no frontend
    counts, bin_edges = np.histogram(permuted_means, bins=25)
    histogram = []
    for i in range(len(counts)):
        mid = (bin_edges[i] + bin_edges[i+1]) / 2.0
        histogram.append({
            "bin": round(float(mid), 2),
            "count": int(counts[i]),
            "is_exceeded": bool(mid >= original_mean)
        })

    return {
        "p_value": round(p_value, 4),
        "status": status,
        "label": label,
        "strategy_mean": round(original_mean, 2),
        "percentile_95": round(float(np.percentile(permuted_means, 95)), 2),
        "histogram": histogram
    }

# =====================================================================
# 2. SUITE DE REAMOSTRAGEM MONTE CARLO (MÉTODOS OFICIAIS CTRADER)
# =====================================================================

def resample_trades(trade_array: np.ndarray, method: str = "stationary", block_size: int = 4) -> np.ndarray:
    n = len(trade_array)
    if n == 0:
        return trade_array

    trade_arr = np.asarray(trade_array)

    if method == "reshuffle":
        return np.random.permutation(trade_arr)

    elif method == "bootstrap":
        indices = np.random.choice(n, size=n, replace=True)
        return trade_arr[indices]

    elif method == "block":
        b = max(1, min(block_size, n))
        num_blocks = int(np.ceil(n / b))
        start_indices = np.random.randint(0, max(1, n - b + 1), size=num_blocks)
        indices = (start_indices[:, None] + np.arange(b)).ravel()[:n]
        return trade_arr[indices]

    elif method == "stationary":
        b = max(1, block_size)
        p = 1.0 / float(b)
        # Politis-Romano: comprimentos geométricos variáveis com p = 1 / mean_block_size
        num_blocks = max(4, int(n * p * 1.5) + 5)
        geom_lengths = np.random.geometric(p=p, size=num_blocks)
        total_len = int(geom_lengths.sum())
        while total_len < n:
            extra_count = max(4, int((n - total_len) * p) + 5)
            extra_lengths = np.random.geometric(p=p, size=extra_count)
            geom_lengths = np.concatenate([geom_lengths, extra_lengths])
            total_len = int(geom_lengths.sum())

        cum_lengths = np.cumsum(geom_lengths)
        needed_blocks = int(np.searchsorted(cum_lengths, n)) + 1
        geom_lengths = geom_lengths[:needed_blocks]
        start_indices = np.random.randint(0, n, size=len(geom_lengths))

        block_starts = np.repeat(start_indices, geom_lengths)
        cum = np.cumsum(geom_lengths)
        block_offsets_base = np.repeat(cum - geom_lengths, geom_lengths)
        intra_block_offset = np.arange(len(block_starts)) - block_offsets_base
        indices = (block_starts + intra_block_offset) % n
        return trade_arr[indices[:n]]

    return trade_arr

def run_monte_carlo_resampling_suite(pnl_series: np.ndarray, target: float, buffer: float, iterations: int = 1500, block_size: int = 4) -> Dict[str, Any]:
    methods = ["reshuffle", "bootstrap", "block", "stationary"]
    descs = {
        "reshuffle": "Teste de sequência pura (PnL total idêntico, permuta a ordem das operações)",
        "bootstrap": "I.I.D. Padrão com reposição (ignora dependência temporal entre trades)",
        "block": "Blocos fixos contíguos (preserva aglomerados e sequências severas de perdas)",
        "stationary": "Blocos de tamanho geométrico variável (simula regimes realistas de mercado)"
    }
    results = {}

    for m in methods:
        passes = 0
        dds = []
        for _ in range(iterations):
            sampled = resample_trades(pnl_series, method=m, block_size=block_size)
            balance = 0.0
            peak = 0.0
            floor = -buffer
            passed = False

            for pnl in sampled:
                balance += pnl
                if balance > peak:
                    peak = balance
                if balance <= floor:
                    break
                if balance >= target:
                    passed = True
                    break

            if passed:
                passes += 1

            s_cum = np.cumsum(sampled)
            s_dd = fast_max_drawdown(s_cum)
            dds.append(s_dd)

        pass_rate = (passes / iterations) * 100.0
        dd_95 = float(np.percentile(dds, 95)) if dds else 0.0
        results[m] = {
            "name": m.capitalize(),
            "pass_rate": round(pass_rate, 2),
            "dd_95": round(dd_95, 2),
            "description": descs[m]
        }

    return results

# =====================================================================
# 3. MOTORES DE BARREIRAS ABSORVENTES (EVALUATION & FUNDED)
# =====================================================================

def simulate_eval_cycle(daily_blocks: list, eval_rules: dict, max_horizon_days: int = 300) -> Tuple[bool, int, int, list]:
    base_target = float(eval_rules.get("profit_target") or 3000.0)
    buffer = float(eval_rules.get("drawdown_buffer") or 2500.0)
    trail_mode = str(eval_rules.get("trailing_mode") or "intraday_peak").lower()
    dll = eval_rules.get("daily_loss_limit", None)
    dll = float(dll) if dll is not None else None

    consistency_cap = eval_rules.get("consistency_rule", None)
    consistency_cap = float(consistency_cap) if consistency_cap is not None else 1.0

    balance = 0.0
    peak = 0.0
    floor = -buffer
    trades_used = 0
    days_used = 0
    daily_profits = []
    trade_pnls = []

    if not daily_blocks or len(daily_blocks) == 0:
        return False, 0, 0, []

    num_days = len(daily_blocks)
    day_indices = np.random.choice(num_days, size=max_horizon_days, replace=True)

    for d_idx in day_indices:
        day_trades = daily_blocks[d_idx]
        days_used += 1
        day_start_balance = balance
        day_closed_pnl = 0.0

        for pnl, mfe, mae in day_trades:
            trades_used += 1
            trade_pnls.append(pnl)

            # 1. DLL Intraday
            if dll and (balance - mae - day_start_balance) <= -dll:
                return False, trades_used, days_used, trade_pnls

            # 2. Trailing Drawdown
            if trail_mode == "intraday_peak":
                if (balance - mae) <= floor:
                    return False, trades_used, days_used, trade_pnls
                trade_peak = balance + mfe
                if trade_peak > peak:
                    peak = trade_peak
                    floor = peak - buffer
                balance += pnl
                day_closed_pnl += pnl
                if balance <= floor:
                    return False, trades_used, days_used, trade_pnls
            elif trail_mode == "static":
                if (balance - mae) <= floor:
                    return False, trades_used, days_used, trade_pnls
                balance += pnl
                day_closed_pnl += pnl
                if balance <= floor:
                    return False, trades_used, days_used, trade_pnls
            else:  # EOD
                if (balance - mae) <= floor:
                    return False, trades_used, days_used, trade_pnls
                balance += pnl
                day_closed_pnl += pnl
                if balance <= floor:
                    return False, trades_used, days_used, trade_pnls

            # 3. DLL no Fecho do Trade
            if dll and (balance - day_start_balance) <= -dll:
                return False, trades_used, days_used, trade_pnls

            # 4. Alvo com Verificação da Regra de Consistência
            if balance >= base_target:
                temp_days = daily_profits + [day_closed_pnl]
                max_single_day = max(temp_days) if temp_days else 0.0
                effective_target = max(base_target, max_single_day / consistency_cap) if consistency_cap > 0 else base_target

                if balance >= effective_target:
                    return True, trades_used, days_used, trade_pnls

        if trail_mode == "eod" and balance > peak:
            peak = balance
            floor = peak - buffer

        daily_profits.append(day_closed_pnl)

    return False, trades_used, days_used, trade_pnls

def simulate_funded_cycle(daily_blocks: list, funded_rules: dict, account_size: float, risk_scale: float = 1.0, max_horizon_days: int = 250) -> Tuple[float, int, int]:
    buffer = float(funded_rules.get("drawdown_buffer") or 2500.0)
    trail_mode = str(funded_rules.get("trailing_mode") or "intraday_peak").lower()
    lock_at = funded_rules.get("trail_lock_at", None)
    lock_level = (float(lock_at) - account_size) if lock_at is not None else 999999.0

    safety_net = funded_rules.get("payout_threshold")
    safety_net = float(safety_net) if safety_net is not None else (buffer + 100.0)

    max_payout = funded_rules.get("max_payout")
    max_payout = float(max_payout) if max_payout is not None else 2000.0

    min_payout = funded_rules.get("min_payout")
    min_payout = float(min_payout) if min_payout is not None else 500.0

    split = funded_rules.get("profit_split")
    split = float(split) if split is not None else 1.0

    max_cycles = funded_rules.get("max_cycles")
    max_cycles = int(max_cycles) if max_cycles is not None else 5

    balance = 0.0
    peak = 0.0
    floor = -buffer
    total_payouts = 0.0
    payout_count = 0
    days_used = 0

    if not daily_blocks or len(daily_blocks) == 0:
        return 0.0, 0, 0

    num_days = len(daily_blocks)
    day_indices = np.random.choice(num_days, size=max_horizon_days, replace=True)

    for d_idx in day_indices:
        day_trades = daily_blocks[d_idx]
        days_used += 1

        for pnl, mfe, mae in day_trades:
            pnl_eff = pnl * risk_scale
            mfe_eff = mfe * risk_scale
            mae_eff = mae * risk_scale

            if (balance - mae_eff) <= floor:
                return total_payouts, payout_count, days_used

            if trail_mode == "intraday_peak":
                trade_peak = balance + mfe_eff
                if trade_peak > peak:
                    peak = trade_peak
                    floor = min(peak - buffer, lock_level)
                balance += pnl_eff
            else:
                balance += pnl_eff

            if balance <= floor:
                return total_payouts, payout_count, days_used

            # Verificação de Saque (Payout)
            if balance >= safety_net:
                available = balance - (safety_net - min_payout)
                payout = min(available, max_payout)
                if payout >= min_payout:
                    total_payouts += payout * split
                    balance -= payout
                    peak = balance
                    payout_count += 1
                    if payout_count >= max_cycles:
                        return total_payouts, payout_count, days_used

        if trail_mode == "eod" and balance > peak:
            peak = balance
            floor = min(peak - buffer, lock_level)

    return total_payouts, payout_count, days_used

# =====================================================================
# 4. EXECUÇÃO INTEGRADA DE MONTE CARLO
# =====================================================================

def run_full_monte_carlo_simulation(df: pd.DataFrame, rules: dict, iterations: int = 1500) -> Dict[str, Any]:
    eval_rules = rules.get("eval", {})
    funded_rules = rules.get("funded", {})
    account_size = float(rules.get("account_size") or 50000.0)
    challenge_fee = float(rules.get("challenge_fee") or 0.0)
    activation_fee = float(rules.get("activation_fee") or 0.0)
    cost = challenge_fee + activation_fee
    buffer_eval = float(eval_rules.get("drawdown_buffer") or 2500.0)
    target_eval = float(eval_rules.get("profit_target") or 3000.0)

    daily_blocks = build_daily_trade_blocks(df)
    passes = 0
    trades_to_pass_list = []
    days_to_pass_list = []
    sim_max_drawdowns = []

    risk_profiles = [
        {"name": "Normal (100%)", "scale": 1.00},
        {"name": "De-Risk (75%)", "scale": 0.75},
        {"name": "De-Risk (50%)", "scale": 0.50},
    ]
    mc_data = {p["name"]: {"payouts": [], "counts": []} for p in risk_profiles}

    # Amostragem de curvas para o Fan Chart (cone de probabilidade)
    # Rastrearemos o saldo acumulado nos primeiros 100 trades de várias simulações
    max_curve_len = min(120, max(20, len(df)))
    sim_equity_paths = []

    for sim_idx in range(iterations):
        passed, t_used, d_used, sim_trades = simulate_eval_cycle(daily_blocks, eval_rules)

        if sim_trades:
            s_cum = np.cumsum(sim_trades)
            s_dd = fast_max_drawdown(s_cum)
            sim_max_drawdowns.append(s_dd)
            # Salva paths para percentis
            if len(sim_equity_paths) < 300:
                padded = np.zeros(max_curve_len)
                valid_len = min(len(s_cum), max_curve_len)
                padded[:valid_len] = s_cum[:valid_len]
                if valid_len < max_curve_len:
                    padded[valid_len:] = s_cum[-1] if len(s_cum) > 0 else 0.0
                sim_equity_paths.append(padded)

        if passed:
            passes += 1
            trades_to_pass_list.append(t_used)
            days_to_pass_list.append(d_used)

            for p in risk_profiles:
                payout, p_count, _ = simulate_funded_cycle(
                    daily_blocks, funded_rules, account_size, risk_scale=p["scale"]
                )
                mc_data[p["name"]]["payouts"].append(payout)
                mc_data[p["name"]]["counts"].append(p_count)
        else:
            for p in risk_profiles:
                mc_data[p["name"]]["payouts"].append(0.0)
                mc_data[p["name"]]["counts"].append(0)

    pass_rate = (passes / iterations) * 100.0
    cost_per_funded = cost / (passes / iterations) if passes > 0 else 0.0

    mc_dd_95 = float(np.percentile(sim_max_drawdowns, 95)) if sim_max_drawdowns else 0.0
    mc_dd_99 = float(np.percentile(sim_max_drawdowns, 99)) if sim_max_drawdowns else 0.0

    yearly_market = df.groupby(df['Trade_Date'].dt.year)['Clean_Profit'].sum()
    annual_median_profit = float(yearly_market.median()) if not yearly_market.empty else 0.0
    mc_ret_dd_ratio = (annual_median_profit / mc_dd_95) if mc_dd_95 > 0 else 0.0

    succ_payouts_base = [val for val in mc_data["Normal (100%)"]["payouts"] if val > 0]
    avg_payout_base = float(np.mean(succ_payouts_base)) if succ_payouts_base else 0.0
    expected_value_base = ((passes / iterations) * avg_payout_base) - cost
    avg_cycles_base = float(np.mean([cnt for cnt in mc_data["Normal (100%)"]["counts"] if cnt > 0])) if any(mc_data["Normal (100%)"]["counts"]) else 0.0
    cost_per_payout_base = cost_per_funded / avg_cycles_base if avg_cycles_base > 0 else 0.0

    # Construção do Fan Chart com percentis calculados a cada ponto
    fan_chart = []
    if sim_equity_paths:
        path_matrix = np.array(sim_equity_paths)
        p5 = np.percentile(path_matrix, 5, axis=0)
        p25 = np.percentile(path_matrix, 25, axis=0)
        p50 = np.percentile(path_matrix, 50, axis=0)
        p75 = np.percentile(path_matrix, 75, axis=0)
        p95 = np.percentile(path_matrix, 95, axis=0)

        step = max(1, max_curve_len // 30)
        for i in range(0, max_curve_len, step):
            fan_chart.append({
                "step": i + 1,
                "p5": round(float(p5[i]), 1),
                "p25": round(float(p25[i]), 1),
                "p50": round(float(p50[i]), 1),
                "p75": round(float(p75[i]), 1),
                "p95": round(float(p95[i]), 1),
                "target": target_eval,
                "floor": -buffer_eval
            })

    return {
        "iterations": iterations,
        "passes": passes,
        "pass_rate": round(pass_rate, 2),
        "avg_trades_to_pass": round(float(np.mean(trades_to_pass_list)), 1) if trades_to_pass_list else 0.0,
        "avg_days_to_pass": round(float(np.mean(days_to_pass_list)), 1) if days_to_pass_list else 0.0,
        "mc_dd_95": round(mc_dd_95, 2),
        "mc_dd_99": round(mc_dd_99, 2),
        "mc_ret_dd_ratio": round(mc_ret_dd_ratio, 2),
        "ret_dd_approved": bool(mc_ret_dd_ratio >= 2.0),
        "cost_per_funded": round(cost_per_funded, 2),
        "avg_payout_base": round(avg_payout_base, 2),
        "avg_cycles_base": round(avg_cycles_base, 1),
        "cost_per_payout_base": round(cost_per_payout_base, 2),
        "expected_value_base": round(expected_value_base, 2),
        "roi_per_attempt": round((expected_value_base / cost) * 100.0, 1) if cost > 0 else 0.0,
        "fan_chart": fan_chart,
        "mc_data": mc_data
    }
