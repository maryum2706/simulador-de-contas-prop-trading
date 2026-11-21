import os
import sys
import json
import glob
import numpy as np
import pandas as pd

# =====================================================================
# 1. PARSING DAS SUBPASTAS DO CTRADER (CBOTSET & EVENTS.JSON)
# =====================================================================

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

def load_pass_data(pass_folder: str):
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

# =====================================================================
# 2. MOTOR DE MONTE CARLO POR PASSAGEM (PROFIT TARGET & DRAWDOWN BUFFER)
# =====================================================================

def run_pass_monte_carlo(daily_blocks: list, target: float, buffer: float, dll: float, iterations: int = 300, max_days: int = 250):
    num_days = len(daily_blocks)
    if num_days == 0:
        return 0.0, 0.0

    passes = 0
    trades_to_pass = []

    for _ in range(iterations):
        day_indices = np.random.choice(num_days, size=max_days, replace=True)
        balance = 0.0
        floor = -buffer
        passed = False
        t_count = 0

        for d_idx in day_indices:
            day_trades = daily_blocks[d_idx]
            day_pnl = 0.0
            day_failed = False

            for pnl in day_trades:
                t_count += 1
                balance += pnl
                day_pnl += pnl

                if dll and day_pnl <= -dll:
                    day_failed = True
                    break
                if balance <= floor:
                    day_failed = True
                    break
                if balance >= target:
                    passed = True
                    break

            if day_failed or passed:
                break

        if passed:
            passes += 1
            trades_to_pass.append(t_count)

    pass_rate = (passes / iterations) * 100.0
    avg_trades = np.mean(trades_to_pass) if trades_to_pass else 0.0
    return pass_rate, avg_trades

# =====================================================================
# 3. TESTE DE ESTABILIDADE DE PLATÔ (GRID DISTANCE SENSITIVITY)
# =====================================================================

def calculate_plateau_scores(records: list, varied_params: list, metric_key: str = "profit_factor"):
    if not varied_params:
        return [1.0] * len(records)

    param_grid = {}
    for p in varied_params:
        vals = sorted(list(set(r["num_params"][p] for r in records if isinstance(r["num_params"][p], (int, float)))))
        param_grid[p] = {val: idx for idx, val in enumerate(vals)}

    plateau_scores = []
    for i, rec_a in enumerate(records):
        val_a = rec_a[metric_key]
        neighbor_vals = []

        for j, rec_b in enumerate(records):
            if i == j:
                continue

            dist = 0
            for p in varied_params:
                idx_a = param_grid[p].get(rec_a["num_params"][p], 0)
                idx_b = param_grid[p].get(rec_b["num_params"][p], 0)
                dist += abs(idx_a - idx_b)

            if dist == 1:
                neighbor_vals.append(rec_b[metric_key])

        if len(neighbor_vals) == 0:
            plateau_scores.append(val_a * 0.7)
        else:
            mean_neighbor = np.mean(neighbor_vals)
            stability_ratio = min(1.0, mean_neighbor / (val_a + 1e-6))
            plateau_scores.append(val_a * stability_ratio)

    return plateau_scores

# =====================================================================
# 4. EXECUÇÃO DA ANÁLISE
# =====================================================================

def run_stability_analysis(opt_dir: str, rule_json_path: str = None):
    target, buffer, dll = 300.0, 300.0, 125.0
    firm_name = "E8 Markets ($5k Padrão)"

    if rule_json_path and os.path.exists(rule_json_path):
        with open(rule_json_path, "r", encoding="utf-8") as f:
            r_data = json.load(f)
            if isinstance(r_data, dict) and "eval" not in r_data and len(r_data) == 1:
                r_data = next(iter(r_data.values()))
            eval_r = r_data.get("eval", {})
            target = float(eval_r.get("profit_target") or target)
            buffer = float(eval_r.get("drawdown_buffer") or buffer)
            dll = float(eval_r.get("daily_loss_limit") or dll)
            firm_name = r_data.get("firm_name", firm_name)

    subdirs = [d for d in os.listdir(opt_dir) if os.path.isdir(os.path.join(opt_dir, d)) and d.isdigit()]
    subdirs.sort(key=int)

    if not subdirs:
        print(f"Erro: Nenhuma subpasta numerada (1, 2, ...) encontrada em: {opt_dir}")
        sys.exit(1)

    print("=" * 95)
    print("   MOTOR DE ESTABILIDADE DE PARÂMETROS E MONTE CARLO EM LOTE (cTrader)")
    print("=" * 95)
    print(f" • Pasta Analisada:   {opt_dir}")
    print(f" • Total de Passes:    {len(subdirs)}")
    print(f" • Regras de Teste:    {firm_name} (Target: ${target:.0f} | Buffer: ${buffer:.0f} | DLL: ${dll:.0f})")
    print("-" * 95)
    print(" -> A processar dados brutos e a calcular Monte Carlo em todos os passes...")

    records = []
    for d in subdirs:
        pass_num = int(d)
        p_path = os.path.join(opt_dir, d)
        raw_p, num_p, trades = load_pass_data(p_path)

        if raw_p is None or len(trades) < 5:
            continue

        pnl_arr = np.array([p for _, p in trades], dtype=np.float64)
        wins = pnl_arr[pnl_arr > 0]
        losses = pnl_arr[pnl_arr < 0]

        total_t = len(pnl_arr)
        net_prof = float(np.sum(pnl_arr))
        win_rate = (len(wins) / total_t) * 100.0 if total_t > 0 else 0.0
        gross_win = float(np.sum(wins))
        gross_loss = float(abs(np.sum(losses)))
        pf = (gross_win / gross_loss) if gross_loss > 0 else (999.0 if gross_win > 0 else 0.0)

        cum = np.cumsum(pnl_arr)
        hwm = np.maximum.accumulate(cum)
        dd = hwm - cum
        max_dd = float(np.max(dd)) if len(dd) > 0 else 0.0

        dates = pd.to_datetime([t for t, _ in trades], unit='ms').strftime('%Y-%m-%d')
        df_t = pd.DataFrame({'date': dates, 'pnl': pnl_arr})
        daily_blocks = [g['pnl'].to_numpy() for _, g in df_t.groupby('date', sort=False)]

        mc_pass_rate, avg_trades_mc = run_pass_monte_carlo(daily_blocks, target, buffer, dll, iterations=300)

        records.append({
            "pass": pass_num,
            "raw_params": raw_p,
            "num_params": num_p,
            "total_trades": total_t,
            "net_profit": net_prof,
            "win_rate": win_rate,
            "profit_factor": pf,
            "max_dd": max_dd,
            "mc_pass_rate": mc_pass_rate,
            "avg_trades_mc": avg_trades_mc
        })

    if not records:
        print("Erro: Nenhum trade válido foi encontrado nos ficheiros events.json.")
        sys.exit(1)

    all_param_keys = list(records[0]["num_params"].keys())
    varied_params = []
    constant_params = {}

    for k in all_param_keys:
        unique_vals = set(r["num_params"][k] for r in records)
        if len(unique_vals) > 1:
            varied_params.append(k)
        else:
            constant_params[k] = list(unique_vals)[0]

    print(f" • Parâmetros Variados ({len(varied_params)}): {varied_params}")
    print(f" • Parâmetros Constantes ({len(constant_params)}): {constant_params}")

    plateau_scores = calculate_plateau_scores(records, varied_params, metric_key="profit_factor")
    for idx, r in enumerate(records):
        r["plateau_score"] = plateau_scores[idx]

    df_res = pd.DataFrame(records)

    pf_norm = np.clip(df_res["profit_factor"], 0.5, 2.5) / 2.5
    mc_norm = df_res["mc_pass_rate"] / 100.0
    ret_dd = np.where(df_res["max_dd"] > 0, df_res["net_profit"] / df_res["max_dd"], 0.0)
    ret_dd_norm = np.clip(ret_dd, 0.0, 20.0) / 20.0
    plateau_norm = np.clip(df_res["plateau_score"], 0.5, 2.5) / 2.5

    df_res["robustness_score"] = (mc_norm * 0.35) + (plateau_norm * 0.30) + (pf_norm * 0.20) + (ret_dd_norm * 0.15)
    top10 = df_res.sort_values(by="robustness_score", ascending=False).head(10).reset_index(drop=True)

    print("\n" + "=" * 95)
    print("   TOP 10 MODELOS MAIS ROBUSTOS (SELEÇÃO ANTI-OVERFITTING & MONTE CARLO)")
    print("=" * 95)
    headers = f"{'Rank':<5} | {'Pass':<5} | {'PF':<5} | {'Net Profit':<12} | {'Max DD':<9} | {'Win Rate':<9} | {'MC Pass %':<10} | {'Plateau PF':<11} | {'Robustness'}"
    print(headers)
    print("-" * 95)

    for i, row in top10.iterrows():
        print(f"#{i+1:<4} | {row['pass']:<5} | {row['profit_factor']:<5.2f} | ${row['net_profit']:<11,.2f} | ${row['max_dd']:<8,.2f} | {row['win_rate']:<8.1f}% | {row['mc_pass_rate']:<9.1f}% | {row['plateau_score']:<11.2f} | {row['robustness_score']:.3f}")

    print("\n" + "=" * 95)
    print("   CONFIGURAÇÃO RECOMENDADA DOS 3 MELHORES MODELOS DO PLATÔ")
    print("=" * 95)

    for i in range(min(3, len(top10))):
        r = top10.iloc[i]
        print(f"\n[TOP {i+1}] -> Pass {r['pass']} (Score: {r['robustness_score']:.3f} | MC Pass: {r['mc_pass_rate']:.1f}%):")
        print("   Parâmetros a aplicar no cTrader:")
        for vp in varied_params:
            print(f"     • {vp}: {r['raw_params'][vp]}")
        print(f"   Métricas: PF = {r['profit_factor']:.2f} | Lucro = ${r['net_profit']:,.2f} | Max DD = ${r['max_dd']:,.2f} | Trades = {r['total_trades']}")

    print("=" * 95)

# =====================================================================
# 5. PONTO DE ENTRADA
# =====================================================================

if __name__ == "__main__":
    target_dir = None

    if len(sys.argv) > 1:
        target_dir = sys.argv[1]
    else:
        candidates = [d for d in os.listdir(".") if os.path.isdir(d) and any(k in d.lower() for k in ["optimiz", "run", "orb"])]
        for c in candidates:
            sub = [s for s in os.listdir(c) if os.path.isdir(os.path.join(c, s)) and s.isdigit()]
            if sub:
                target_dir = c
                break

    if not target_dir or not os.path.exists(target_dir):
        print("Erro: A pasta de otimização não foi encontrada automaticamente.")
        print('Indique a pasta explicitamente, ex.: python stability_parameter_analyzer.py "NOME_DA_PASTA"')
        sys.exit(1)

    rule_file = sys.argv[2] if len(sys.argv) > 2 else "rules/e8_5k_static.json"
    if not os.path.exists(rule_file):
        json_list = glob.glob("rules/*.json")
        rule_file = json_list[0] if json_list else None

    run_stability_analysis(target_dir, rule_file)