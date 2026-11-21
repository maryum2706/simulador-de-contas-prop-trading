import numpy as np
import pandas as pd
from typing import Dict, Any, List

def simulate_chronological_timeline(df: pd.DataFrame, rules: dict, funded_risk_scale: float = 1.0) -> Dict[str, Any]:
    """
    Simulação cronológica do fluxo de caixa real ao longo do histórico de trades.
    Gera o timeline de eventos (inscrições, ativações, aprovações, violações e saques)
    e calcula a curva de lucro líquido real e o Spend Multiplier (JJ Simon).
    """
    eval_rules = rules.get("eval", {})
    funded_rules = rules.get("funded", {})
    account_size = float(rules.get("account_size") or 50000.0)
    challenge_fee = float(rules.get("challenge_fee") or 0.0)
    activation_fee = float(rules.get("activation_fee") or 0.0)

    target = float(eval_rules.get("profit_target") or 3000.0)
    buffer_eval = float(eval_rules.get("drawdown_buffer") or 2500.0)
    trail_mode_eval = str(eval_rules.get("trailing_mode") or "intraday_peak").lower()
    dll = eval_rules.get("daily_loss_limit", None)
    dll = float(dll) if dll is not None else None

    buffer_funded = float(funded_rules.get("drawdown_buffer") or 2500.0)
    trail_mode_funded = str(funded_rules.get("trailing_mode") or "intraday_peak").lower()
    lock_at = funded_rules.get("trail_lock_at", None)
    lock_level = (float(lock_at) - account_size) if lock_at is not None else 999999.0

    safety_net = funded_rules.get("payout_threshold")
    safety_net = float(safety_net) if safety_net is not None else (buffer_funded + 100.0)

    max_payout = funded_rules.get("max_payout")
    max_payout = float(max_payout) if max_payout is not None else float("inf")

    min_payout = funded_rules.get("min_payout")
    min_payout = float(min_payout) if min_payout is not None else 500.0

    split = funded_rules.get("profit_split")
    split = float(split) if split is not None else 1.0

    max_cycles = funded_rules.get("max_cycles")
    max_cycles = int(max_cycles) if max_cycles is not None else 9999

    if df is None or len(df) == 0:
        return {
            "total_payouts": 0.0,
            "total_costs": 0.0,
            "net_cash_flow": 0.0,
            "spend_multiplier": 0.0,
            "spend_multiplier_approved": False,
            "events": [],
            "cash_flow_curve": [],
            "yearly_breakdown": []
        }

    pnl_arr = df['Clean_Profit'].to_numpy(dtype=np.float64)
    mfe_arr = df['Clean_MFE'].to_numpy(dtype=np.float64)
    mae_arr = df['Clean_MAE'].to_numpy(dtype=np.float64)
    dates_str = df['Date_Str'].to_numpy()

    if len(dates_str) == 0:
        return {
            "total_payouts": 0.0,
            "total_costs": 0.0,
            "net_cash_flow": 0.0,
            "spend_multiplier": 0.0,
            "spend_multiplier_approved": False,
            "events": [],
            "cash_flow_curve": [],
            "yearly_breakdown": []
        }

    n = len(df)
    events = []
    
    state = "EVAL"
    balance = 0.0
    peak = 0.0
    floor = -buffer_eval
    payout_count = 0
    current_day = None
    day_start_balance = 0.0

    cum_costs = challenge_fee
    cum_payouts = 0.0
    cum_net = -challenge_fee

    events.append({
        "trade_idx": 0,
        "date": str(dates_str[0]),
        "type": "COST_EVAL",
        "label": "Taxa de Avaliação",
        "amount": -challenge_fee,
        "cum_net": round(cum_net, 2),
        "state": state
    })

    for idx in range(n):
        d_str = str(dates_str[idx])
        pnl = pnl_arr[idx]
        mfe = mfe_arr[idx]
        mae = mae_arr[idx]
        is_last_trade = (idx == n - 1) or (dates_str[idx + 1] != d_str)

        if current_day != d_str:
            current_day = d_str
            day_start_balance = balance

        if state == "EVAL":
            blown = False
            if dll and (balance - mae - day_start_balance) <= -dll: 
                blown = True

            if trail_mode_eval == "intraday_peak":
                if (balance - mae) <= floor: blown = True
                trade_peak = balance + mfe
                if trade_peak > peak:
                    peak = trade_peak
                    floor = peak - buffer_eval
                balance += pnl
                if balance <= floor: blown = True
            elif trail_mode_eval == "static":
                if (balance - mae) <= floor: blown = True
                balance += pnl
                if balance <= floor: blown = True
            else: # EOD
                if (balance - mae) <= floor: blown = True
                balance += pnl
                if trail_mode_eval == "eod" and is_last_trade and balance > peak:
                    peak = balance
                    floor = peak - buffer_eval
                if balance <= floor: blown = True

            if dll and (balance - day_start_balance) <= -dll: 
                blown = True

            if blown:
                events.append({
                    "trade_idx": idx + 1,
                    "date": d_str,
                    "type": "BLOW_EVAL",
                    "label": "Violação de Avaliação (Blow)",
                    "amount": 0.0,
                    "cum_net": round(cum_net, 2),
                    "state": "EVAL"
                })
                state, balance, peak, floor = "EVAL", 0.0, 0.0, -buffer_eval
                cum_costs += challenge_fee
                cum_net -= challenge_fee
                events.append({
                    "trade_idx": idx + 1,
                    "date": d_str,
                    "type": "COST_EVAL",
                    "label": "Re-inscrição de Avaliação",
                    "amount": -challenge_fee,
                    "cum_net": round(cum_net, 2),
                    "state": "EVAL"
                })
                continue

            if balance >= target:
                events.append({
                    "trade_idx": idx + 1,
                    "date": d_str,
                    "type": "PASS_EVAL",
                    "label": "Aprovação na Avaliação (Pass)",
                    "amount": 0.0,
                    "cum_net": round(cum_net, 2),
                    "state": "FUNDED"
                })
                if activation_fee > 0:
                    cum_costs += activation_fee
                    cum_net -= activation_fee
                    events.append({
                        "trade_idx": idx + 1,
                        "date": d_str,
                        "type": "COST_ACT",
                        "label": "Taxa de Ativação PA",
                        "amount": -activation_fee,
                        "cum_net": round(cum_net, 2),
                        "state": "FUNDED"
                    })
                state, balance, peak, floor, payout_count = "FUNDED", 0.0, 0.0, -buffer_funded, 0
                continue

        elif state == "FUNDED":
            pnl_eff = pnl * funded_risk_scale
            mfe_eff = mfe * funded_risk_scale
            mae_eff = mae * funded_risk_scale

            blown = False
            if (balance - mae_eff) <= floor: blown = True

            if trail_mode_funded == "intraday_peak":
                trade_peak = balance + mfe_eff
                if trade_peak > peak:
                    peak = trade_peak
                    floor = min(peak - buffer_funded, lock_level)
                balance += pnl_eff
            else:
                balance += pnl_eff
                if trail_mode_funded == "eod" and is_last_trade and balance > peak:
                    peak = balance
                    floor = min(peak - buffer_funded, lock_level)

            if balance <= floor: blown = True

            if blown:
                events.append({
                    "trade_idx": idx + 1,
                    "date": d_str,
                    "type": "BLOW_FUNDED",
                    "label": "Perda de Conta Financiada (Blow PA)",
                    "amount": 0.0,
                    "cum_net": round(cum_net, 2),
                    "state": "EVAL"
                })
                state, balance, peak, floor, payout_count = "EVAL", 0.0, 0.0, -buffer_eval, 0
                cum_costs += challenge_fee
                cum_net -= challenge_fee
                events.append({
                    "trade_idx": idx + 1,
                    "date": d_str,
                    "type": "COST_EVAL",
                    "label": "Nova Avaliação após Perda",
                    "amount": -challenge_fee,
                    "cum_net": round(cum_net, 2),
                    "state": "EVAL"
                })
                continue

            if balance >= safety_net:
                available = balance - (safety_net - min_payout)
                payout = min(available, max_payout)
                if payout >= min_payout:
                    net_payout = payout * split
                    cum_payouts += net_payout
                    cum_net += net_payout
                    events.append({
                        "trade_idx": idx + 1,
                        "date": d_str,
                        "type": "PAYOUT",
                        "label": f"Saque Aprovado (${net_payout:,.2f})",
                        "amount": round(net_payout, 2),
                        "cum_net": round(cum_net, 2),
                        "state": "FUNDED"
                    })
                    balance -= payout
                    peak = balance
                    payout_count += 1
                    
                    if payout_count >= max_cycles:
                        state, balance, peak, floor, payout_count = "EVAL", 0.0, 0.0, -buffer_eval, 0
                        cum_costs += challenge_fee
                        cum_net -= challenge_fee
                        events.append({
                            "trade_idx": idx + 1,
                            "date": d_str,
                            "type": "COST_EVAL",
                            "label": "Ciclo Máximo Atingido - Reinício",
                            "amount": -challenge_fee,
                            "cum_net": round(cum_net, 2),
                            "state": "EVAL"
                        })

    spend_multiplier = (cum_payouts / cum_costs) if cum_costs > 0 else 0.0

    # Construção de curva de net cash flow amostrada
    sampled_curve = []
    step = max(1, len(events) // 60)
    for i in range(0, len(events), step):
        ev = events[i]
        sampled_curve.append({
            "idx": ev["trade_idx"],
            "date": ev["date"],
            "cum_net": ev["cum_net"],
            "type": ev["type"]
        })
    if events and (len(events) - 1) % step != 0:
        ev = events[-1]
        sampled_curve.append({
            "idx": ev["trade_idx"],
            "date": ev["date"],
            "cum_net": ev["cum_net"],
            "type": ev["type"]
        })

    # Estatísticas por ano
    df_events = pd.DataFrame(events)
    df_events['Year'] = pd.to_datetime(df_events['date'], errors='coerce').dt.year
    yearly_breakdown = []
    for yr, group in df_events.groupby('Year'):
        payouts_yr = group[group['type'] == 'PAYOUT']['amount'].sum()
        costs_yr = abs(group[group['type'].isin(['COST_EVAL', 'COST_ACT'])]['amount'].sum())
        yearly_breakdown.append({
            "year": int(yr) if not pd.isna(yr) else 0,
            "payouts": round(float(payouts_yr), 2),
            "costs": round(float(costs_yr), 2),
            "net": round(float(payouts_yr - costs_yr), 2)
        })

    return {
        "total_payouts": round(cum_payouts, 2),
        "total_costs": round(cum_costs, 2),
        "net_cash_flow": round(cum_net, 2),
        "spend_multiplier": round(spend_multiplier, 2),
        "spend_multiplier_approved": bool(spend_multiplier >= 3.0),
        "events": events[-100:],  # Últimos 100 eventos para auditoria detalhada
        "cash_flow_curve": sampled_curve,
        "yearly_breakdown": yearly_breakdown
    }

def build_derisk_matrix(df: pd.DataFrame, rules: dict, mc_result: dict, stats: dict) -> List[Dict[str, Any]]:
    """
    Constrói a tabela comparativa de De-Risk (Normal 100%, De-Risk 75%, De-Risk 50%).
    """
    eval_rules = rules.get("eval", {})
    buffer_eval = float(eval_rules.get("drawdown_buffer") or 2500.0)
    dll = eval_rules.get("daily_loss_limit", None)
    dll_val = float(dll) if dll is not None else 0.0

    avg_loss = stats.get("avg_loss", 0.0)
    worst_single_loss = stats.get("worst_single_loss", 0.0)
    worst_day_loss = stats.get("worst_day_loss", 0.0)
    pass_rate = mc_result.get("pass_rate", 0.0) / 100.0
    cost = float(rules.get("challenge_fee") or 0.0) + float(rules.get("activation_fee") or 0.0)
    cost_per_funded = mc_result.get("cost_per_funded", 0.0)

    mc_data = mc_result.get("mc_data", {})
    profiles = [
        {"name": "Normal (100%)", "scale": 1.00},
        {"name": "De-Risk (75%)", "scale": 0.75},
        {"name": "De-Risk (50%)", "scale": 0.50},
    ]

    matrix = []
    for p in profiles:
        name = p["name"]
        scale = p["scale"]
        data = mc_data.get(name, {"payouts": [], "counts": []})
        p_list = data.get("payouts", [])
        c_list = data.get("counts", [])

        succ_p = [v for v in p_list if v > 0]
        avg_pay = float(np.mean(succ_p)) if succ_p else 0.0
        ev_val = (pass_rate * avg_pay) - cost
        avg_cyc = float(np.mean([c for c in c_list if c > 0])) if any(c_list) else 0.0
        cost_per_pay = (cost_per_funded / avg_cyc) if avg_cyc > 0 else 0.0

        bullets = (buffer_eval / (avg_loss * scale)) if avg_loss > 0 else 999.0
        worst_loss_pct = (worst_single_loss * scale / buffer_eval) * 100.0 if buffer_eval > 0 else 0.0
        worst_day_pct = (worst_day_loss * scale / dll_val) * 100.0 if dll_val > 0 else 0.0

        # Timeline específica
        cf = simulate_chronological_timeline(df, rules, funded_risk_scale=scale)

        approved = bool(bullets >= 4.0 and worst_loss_pct < 100.0 and cf["spend_multiplier"] >= 2.0)
        status_label = "APROVADO" if approved else ("ALERTA" if bullets >= 3.0 else "REPROVADO")

        matrix.append({
            "name": name,
            "scale": scale,
            "avg_loss": round(avg_loss * scale, 2),
            "bullets": round(bullets, 1),
            "worst_trade_pct": round(worst_loss_pct, 1),
            "worst_day_pct": round(worst_day_pct, 1),
            "avg_payout": round(avg_pay, 2),
            "avg_cycles": round(avg_cyc, 1),
            "cost_per_payout": round(cost_per_pay, 2),
            "spend_multiplier": cf["spend_multiplier"],
            "ev": round(ev_val, 2),
            "total_net": cf["net_cash_flow"],
            "status": status_label
        })

    return matrix

def calculate_jj_simon_sizing(expected_value_base: float, cost: float, goals: List[float] = None) -> List[Dict[str, Any]]:
    """
    Calculadora de esteira quantitativa baseada no framework JJ Simon:
    dimenciona a quantidade de contas em paralelo necessárias e o orçamento mensal
    para atingir metas de saque consistentes.
    """
    if goals is None:
        goals = [2500.0, 5000.0, 10000.0, 20000.0]

    results = []
    for g in goals:
        if expected_value_base > 0:
            attempts = g / expected_value_base
            budget = attempts * cost
            results.append({
                "monthly_target": g,
                "parallel_accounts": round(attempts, 1),
                "budget_needed": round(budget, 2),
                "is_viable": True
            })
        else:
            results.append({
                "monthly_target": g,
                "parallel_accounts": 0,
                "budget_needed": 0.0,
                "is_viable": False
            })
    return results
