import os
import json
import glob
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Tuple
from .statistics import calculate_max_drawdown_and_duration

def parse_val(v):
    if isinstance(v, str):
        v_low = v.strip().lower()
        if v_low == "true":
            return 1.0
        if v_low == "false":
            return 0.0
        try:
            return float(v)
        except ValueError:
            return v
    return v

def load_pass_data(pass_folder: str) -> Tuple[dict, dict, list]:
    cbotset_path = os.path.join(pass_folder, "parameters.cbotset")
    events_path = os.path.join(pass_folder, "events.json")

    if not os.path.exists(cbotset_path) or not os.path.exists(events_path):
        return None, None, None

    try:
        with open(cbotset_path, "r", encoding="utf-8") as f:
            cfg = json.load(f)
        raw_params = cfg.get("Parameters", {})
        num_params = {k: parse_val(v) for k, v in raw_params.items()}
    except Exception:
        return None, None, None

    try:
        with open(events_path, "r", encoding="utf-8") as f:
            events = json.load(f)
    except Exception:
        return None, None, None

    trades = []
    for ev in events:
        is_close = False
        if ev.get("closePrice") is not None:
            is_close = True
        elif ev.get("balance") is not None and "criar" not in str(ev.get("event", "")).lower():
            is_close = True

        if is_close:
            pnl = float(ev.get("grossProfit", 0.0))
            t = ev.get("time", 0)
            trades.append((t, pnl))

    return raw_params, num_params, trades

def run_pass_monte_carlo(trade_pnls: list, target: float = 3000.0, buffer: float = 2500.0, iterations: int = 150) -> float:
    if not trade_pnls:
        return 0.0

    pnl_arr = np.array(trade_pnls, dtype=np.float64)
    n = len(pnl_arr)
    if n == 0:
        return 0.0

    passes = 0
    for _ in range(iterations):
        sample = np.random.choice(pnl_arr, size=min(n * 2, 200), replace=True)
        balance = 0.0
        peak = 0.0
        floor = -buffer
        passed = False

        for pnl in sample:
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

    return round((passes / iterations) * 100.0, 1)

def analyze_optimization_run(run_folder: str, target: float = 3000.0, buffer: float = 2500.0) -> Dict[str, Any]:
    """
    Analisa todos os passes de uma pasta de otimização do cTrader.
    Detecta platôs estáveis vs picos de overfitting e gera métricas para heatmaps e gráficos de sensibilidade.
    """
    subdirs = [
        d for d in glob.glob(os.path.join(run_folder, "*"))
        if os.path.isdir(d) and os.path.basename(d).isdigit()
    ]

    if not subdirs:
        return {
            "error": "Nenhum passe numérico do cTrader encontrado na pasta.",
            "total_passes": 0
        }

    # Ordenar numericamente
    subdirs = sorted(subdirs, key=lambda x: int(os.path.basename(x)))

    passes_records = []
    all_param_keys = set()

    for p_dir in subdirs:
        pass_id = int(os.path.basename(p_dir))
        raw_p, num_p, trades = load_pass_data(p_dir)
        if num_p is None or not trades:
            continue

        trade_pnls = [t[1] for t in trades]
        net_profit = float(np.sum(trade_pnls))
        wins = [p for p in trade_pnls if p > 0]
        win_rate = (len(wins) / len(trade_pnls)) * 100.0 if trade_pnls else 0.0
        
        cum_pnl = np.cumsum(trade_pnls)
        max_dd, max_duration, _ = calculate_max_drawdown_and_duration(cum_pnl)

        # Monte Carlo simplificado para o passe
        pass_rate = run_pass_monte_carlo(trade_pnls, target=target, buffer=buffer, iterations=100)

        record = {
            "pass_id": pass_id,
            "net_profit": round(net_profit, 2),
            "win_rate": round(win_rate, 1),
            "total_trades": len(trade_pnls),
            "max_dd": round(max_dd, 2),
            "pass_rate": pass_rate,
            "params": num_p
        }
        passes_records.append(record)
        for k in num_p.keys():
            if isinstance(num_p[k], (int, float)):
                all_param_keys.add(k)

    if not passes_records:
        return {"error": "Nenhum passe válido com dados de trades foi carregado.", "total_passes": 0}

    # Análise de Sensibilidade de Parâmetros
    sensitivity_analysis = {}
    for p_key in sorted(list(all_param_keys)):
        # Agrupar valores desse parâmetro
        grouped = {}
        for r in passes_records:
            val = r["params"].get(p_key)
            if val is not None and isinstance(val, (int, float)):
                grouped.setdefault(val, []).append(r)

        if len(grouped) > 1:
            points = []
            for val in sorted(grouped.keys()):
                records_val = grouped[val]
                avg_profit = float(np.mean([x["net_profit"] for x in records_val]))
                avg_pass_rate = float(np.mean([x["pass_rate"] for x in records_val]))
                avg_dd = float(np.mean([x["max_dd"] for x in records_val]))
                points.append({
                    "val": val,
                    "avg_profit": round(avg_profit, 2),
                    "avg_pass_rate": round(avg_pass_rate, 1),
                    "avg_dd": round(avg_dd, 2),
                    "count": len(records_val)
                })

            # Detectar platô vs pico (se vizinhos do valor ótimo retêm pelo menos 70% da performance)
            best_idx = int(np.argmax([pt["avg_profit"] for pt in points]))
            best_pt = points[best_idx]
            
            is_plateau = False
            left_ok = (best_idx > 0 and points[best_idx - 1]["avg_profit"] >= best_pt["avg_profit"] * 0.65)
            right_ok = (best_idx < len(points) - 1 and points[best_idx + 1]["avg_profit"] >= best_pt["avg_profit"] * 0.65)
            if left_ok or right_ok or len(points) == 2:
                is_plateau = True

            sensitivity_analysis[p_key] = {
                "points": points,
                "best_val": best_pt["val"],
                "is_plateau": is_plateau,
                "classification": "Platô Estável (Robusto)" if is_plateau else "Pico Isolado (Risco de Overfitting)"
            }

    # Identificar os 2 parâmetros mais variáveis para o Heatmap 2D
    top_params = sorted(
        sensitivity_analysis.keys(), 
        key=lambda k: len(sensitivity_analysis[k]["points"]), 
        reverse=True
    )[:2]

    heatmap_data = []
    if len(top_params) >= 2:
        param_x = top_params[0]
        param_y = top_params[1]
        for r in passes_records:
            vx = r["params"].get(param_x)
            vy = r["params"].get(param_y)
            if vx is not None and vy is not None:
                heatmap_data.append({
                    "pass_id": r["pass_id"],
                    "x": vx,
                    "y": vy,
                    "profit": r["net_profit"],
                    "pass_rate": r["pass_rate"],
                    "max_dd": r["max_dd"]
                })
    else:
        param_x = top_params[0] if top_params else "P1"
        param_y = "P2"

    # Classificação geral de robustez da otimização
    plateaus_count = sum(1 for k in sensitivity_analysis if sensitivity_analysis[k]["is_plateau"])
    total_analyzed_params = max(1, len(sensitivity_analysis))
    robustness_score = round((plateaus_count / total_analyzed_params) * 100.0, 1)

    overall_diagnosis = "ROBUSTO" if robustness_score >= 60.0 else ("MODERADO" if robustness_score >= 40.0 else "FRÁGIL_OVERFITTING")

    # Ranking de melhores passes (ordenados por Pass Rate e depois Lucro)
    sorted_passes = sorted(passes_records, key=lambda x: (x["pass_rate"], x["net_profit"]), reverse=True)

    return {
        "run_folder": os.path.basename(run_folder),
        "total_passes": len(passes_records),
        "overall_diagnosis": overall_diagnosis,
        "robustness_score": robustness_score,
        "top_params": top_params,
        "param_x": param_x,
        "param_y": param_y,
        "sensitivity": sensitivity_analysis,
        "heatmap": heatmap_data,
        "leaderboard": sorted_passes[:20]  # Top 20 passes
    }
