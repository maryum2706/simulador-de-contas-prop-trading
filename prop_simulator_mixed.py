import json
import os
import sys
import glob
import pandas as pd
import numpy as np

# =====================================================================
# 1. PARSING E TRATAMENTO DE DADOS
# =====================================================================

def clean_currency(series: pd.Series) -> np.ndarray:
    s = (
        series.astype(str)
        .str.replace('$', '', regex=False)
        .str.replace('€', '', regex=False)
        .str.replace('R$', '', regex=False)
        .str.replace(' ', '', regex=False)
        .str.strip()
    )
    valid = s[s != ''].dropna()
    if valid.empty:
        return np.zeros(len(series))

    has_comma = valid.str.contains(',').any()
    has_dot = valid.str.contains(r'\.').any()

    if has_comma and not has_dot:
        s = s.str.replace(',', '.', regex=False)
    elif has_comma and has_dot:
        both = valid[valid.str.contains(',') & valid.str.contains(r'\.')]
        if not both.empty:
            sample = both.iloc[0]
            if sample.rfind(',') > sample.rfind('.'):
                s = s.str.replace('.', '', regex=False).str.replace(',', '.', regex=False)
            else:
                s = s.str.replace(',', '', regex=False)
        else:
            s = s.str.replace(',', '.', regex=False)

    return pd.to_numeric(s, errors='coerce').fillna(0.0).values

def load_trade_data(file_path: str) -> pd.DataFrame:
    ext = os.path.splitext(file_path)[1].lower()

    if ext in ['.xlsx', '.xls']:
        try:
            df = pd.read_excel(file_path, engine='openpyxl')
        except Exception:
            df = pd.read_excel(file_path)
    else:
        try:
            df = pd.read_csv(file_path, sep=';')
            if len(df.columns) <= 1:
                df = pd.read_csv(file_path, sep=',')
        except Exception:
            df = pd.read_csv(file_path, sep=',')

    df.columns = [str(c).strip() for c in df.columns]

    profit_cols = [
        c for c in df.columns 
        if any(k in c.lower() for k in ["profit", "lucro", "pnl", "net p/l", "net p&l"]) 
        or c.lower() in ["net", "gain", "resultado"]
        and "cum" not in c.lower()
    ]
    mfe_cols = [c for c in df.columns if "mfe" in c.lower()]
    mae_cols = [c for c in df.columns if "mae" in c.lower()]
    time_cols = [
        c for c in df.columns 
        if any(k in c.lower() for k in [
            "closing time", "close time", "exit time", 
            "entry time", "open time", "time", "date", "data"
        ])
    ]

    if not profit_cols:
        raise KeyError(f"Coluna de lucro/PnL não encontrada. Colunas presentes: {list(df.columns)}")

    profit_col = profit_cols[0]
    mfe_col = mfe_cols[0] if mfe_cols else profit_col
    mae_col = mae_cols[0] if mae_cols else profit_col
    date_col = time_cols[0] if time_cols else None

    df['Clean_Profit'] = clean_currency(df[profit_col])
    df['Clean_MFE'] = clean_currency(df[mfe_col])
    df['Clean_MAE'] = np.abs(clean_currency(df[mae_col]))

    if date_col:
        df['Trade_Date'] = pd.to_datetime(df[date_col], errors='coerce', dayfirst=True)
        if df['Trade_Date'].isna().sum() > len(df) * 0.5:
            df['Trade_Date'] = pd.to_datetime(df[date_col], errors='coerce')
        df['Trade_Date'] = df['Trade_Date'].ffill().bfill()
    else:
        df['Trade_Date'] = pd.date_range(end=pd.Timestamp.now(), periods=len(df), freq='D')

    df = df.sort_values('Trade_Date').reset_index(drop=True)
    df['Date_Str'] = df['Trade_Date'].dt.strftime('%Y-%m-%d')
    return df

def build_daily_trade_blocks(df: pd.DataFrame) -> list:
    """
    Agrupa trades por sessão/dia para preservar a correlação intraday e o DLL.
    Cada elemento da lista é uma matriz com as colunas [Clean_Profit, Clean_MFE, Clean_MAE].
    """
    grouped = df.groupby('Date_Str', sort=False)
    blocks = []
    for _, g in grouped:
        blocks.append(g[['Clean_Profit', 'Clean_MFE', 'Clean_MAE']].to_numpy(dtype=np.float64))
    return blocks

# =====================================================================
# 2. MÓDULOS ESTATÍSTICOS AVANÇADOS (FASE 5)
# =====================================================================

def calculate_max_drawdown_and_duration(cum_pnl: np.ndarray):
    """
    Calcula o rebaixamento máximo ($) e a duração máxima de estagnação em trades (Ernie Chan Framework).
    """
    if len(cum_pnl) == 0:
        return 0.0, 0
    highwatermark = np.zeros(len(cum_pnl))
    drawdown = np.zeros(len(cum_pnl))
    drawdown_duration = np.zeros(len(cum_pnl), dtype=int)

    highwatermark[0] = cum_pnl[0]
    drawdown[0] = min(0.0, cum_pnl[0])
    drawdown_duration[0] = 1 if drawdown[0] < 0 else 0

    for t in range(1, len(cum_pnl)):
        highwatermark[t] = max(highwatermark[t - 1], cum_pnl[t])
        drawdown[t] = cum_pnl[t] - highwatermark[t]
        if drawdown[t] >= 0:
            drawdown_duration[t] = 0
        else:
            drawdown_duration[t] = drawdown_duration[t - 1] + 1

    max_dd = abs(np.min(drawdown))
    max_duration = int(np.max(drawdown_duration))
    return max_dd, max_duration

def run_aronson_permutation_test(pnl_array: np.ndarray, num_permutations: int = 2500) -> float:
    """
    Teste de Permutação de Monte Carlo com desassociação de tendência (Detrended MCP).
    Testa se o retorno médio do modelo é estatisticamente superior a ruído aleatório (p-valor).
    """
    n = len(pnl_array)
    if n < 5:
        return 1.0

    original_mean = np.mean(pnl_array)
    if original_mean <= 0:
        return 1.0

    detrended_pnl = pnl_array - original_mean
    random_signs = np.random.choice([-1.0, 1.0], size=(num_permutations, n))
    permuted_means = np.mean(random_signs * detrended_pnl, axis=1)

    exceedances = np.sum(permuted_means >= original_mean)
    p_value = (exceedances + 1.0) / (num_permutations + 1.0)
    return float(p_value)

# =====================================================================
# 3. MOTORES DE BARREIRA ABSORVENTE (MONTE CARLO ROBUSTO)
# =====================================================================

def simulate_eval_cycle(daily_blocks: list, eval_rules: dict, max_horizon_days: int = 300):
    base_target = float(eval_rules.get("profit_target", 3000.0))
    buffer = float(eval_rules.get("drawdown_buffer", 2500.0))
    trail_mode = str(eval_rules.get("trailing_mode", "intraday_peak"))
    dll = eval_rules.get("daily_loss_limit", None)
    dll = float(dll) if dll is not None else None

    consistency_cap = eval_rules.get("consistency_cap", None)
    consistency_cap = float(consistency_cap) if consistency_cap is not None else 1.0

    balance = 0.0
    peak = 0.0
    floor = -buffer
    trades_used = 0
    days_used = 0
    daily_profits = []
    trade_pnls = []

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

def simulate_funded_cycle(daily_blocks: list, funded_rules: dict, account_size: float, max_horizon_days: int = 250):
    buffer = float(funded_rules.get("drawdown_buffer", 2500.0))
    trail_mode = str(funded_rules.get("trailing_mode", "intraday_peak"))
    lock_at = funded_rules.get("trail_lock_at", None)
    lock_level = (float(lock_at) - account_size) if lock_at is not None else 999999.0

    safety_net = float(funded_rules.get("payout_threshold", buffer + 100.0))
    max_payout = float(funded_rules.get("max_payout", 2000.0))
    min_payout = float(funded_rules.get("min_payout", 500.0))
    split = float(funded_rules.get("profit_split", 1.0))
    max_cycles = int(funded_rules.get("max_cycles", 5))

    balance = 0.0
    peak = 0.0
    floor = -buffer
    total_payouts = 0.0
    payout_count = 0
    days_used = 0

    num_days = len(daily_blocks)
    day_indices = np.random.choice(num_days, size=max_horizon_days, replace=True)

    for d_idx in day_indices:
        day_trades = daily_blocks[d_idx]
        days_used += 1

        for pnl, mfe, mae in day_trades:
            if (balance - mae) <= floor:
                return total_payouts, payout_count, days_used

            if trail_mode == "intraday_peak":
                trade_peak = balance + mfe
                if trade_peak > peak:
                    peak = trade_peak
                    floor = min(peak - buffer, lock_level)
                balance += pnl
            else:
                balance += pnl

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
# 4. SIMULAÇÃO CRONOLÓGICA HISTÓRICA (FLUXO DE CAIXA REAL OTIMIZADO)
# =====================================================================

def simulate_chronological_timeline(df: pd.DataFrame, rules: dict):
    eval_rules = rules.get("eval", {})
    funded_rules = rules.get("funded", {})
    account_size = float(rules.get("account_size", 50000.0))
    challenge_fee = float(rules.get("challenge_fee", 0.0))
    activation_fee = float(rules.get("activation_fee", 0.0))

    target = float(eval_rules.get("profit_target", 3000.0))
    buffer_eval = float(eval_rules.get("drawdown_buffer", 2500.0))
    trail_mode_eval = str(eval_rules.get("trailing_mode", "intraday_peak"))
    dll = eval_rules.get("daily_loss_limit", None)
    dll = float(dll) if dll is not None else None

    buffer_funded = float(funded_rules.get("drawdown_buffer", 2500.0))
    trail_mode_funded = str(funded_rules.get("trailing_mode", "intraday_peak"))
    lock_at = funded_rules.get("trail_lock_at", None)
    lock_level = (float(lock_at) - account_size) if lock_at is not None else 999999.0

    safety_net = float(funded_rules.get("payout_threshold", buffer_funded + 100.0))
    max_payout = float(funded_rules.get("max_payout", 2000.0))
    min_payout = float(funded_rules.get("min_payout", 500.0))
    split = float(funded_rules.get("profit_split", 1.0))
    max_cycles = int(funded_rules.get("max_cycles", 5))

    pnl_arr = df['Clean_Profit'].to_numpy(dtype=np.float64)
    mfe_arr = df['Clean_MFE'].to_numpy(dtype=np.float64)
    mae_arr = df['Clean_MAE'].to_numpy(dtype=np.float64)
    dates_str = df['Date_Str'].to_numpy()
    dates_raw = df['Trade_Date'].to_numpy()

    n = len(df)
    cashflow_records = []
    
    state = "EVAL"
    balance = 0.0
    peak = 0.0
    floor = -buffer_eval
    payout_count = 0
    current_day = None
    day_start_balance = 0.0

    cashflow_records.append({"Date": dates_raw[0], "Type": "COST_EVAL", "Amount": -challenge_fee})

    for idx in range(n):
        t_date = dates_raw[idx]
        d_str = dates_str[idx]
        pnl = pnl_arr[idx]
        mfe = mfe_arr[idx]
        mae = mae_arr[idx]
        is_last_trade = (idx == n - 1) or (dates_str[idx + 1] != d_str)

        if current_day != d_str:
            current_day = d_str
            day_start_balance = balance

        if state == "EVAL":
            blown = False
            if dll and (balance - mae - day_start_balance) <= -dll: blown = True

            if trail_mode_eval == "intraday_peak":
                if (balance - mae) <= floor: blown = True
                trade_peak = balance + mfe
                if trade_peak > peak:
                    peak = trade_peak
                    floor = peak - buffer_eval
                balance += pnl
                if balance <= floor: blown = True
            else:
                if (balance - mae) <= floor: blown = True
                balance += pnl
                if trail_mode_eval == "eod" and is_last_trade and balance > peak:
                    peak = balance
                    floor = peak - buffer_eval
                if balance <= floor: blown = True

            if dll and (balance - day_start_balance) <= -dll: blown = True

            if blown:
                cashflow_records.append({"Date": t_date, "Type": "BLOW_EVAL", "Amount": 0.0})
                state, balance, peak, floor = "EVAL", 0.0, 0.0, -buffer_eval
                cashflow_records.append({"Date": t_date, "Type": "COST_EVAL", "Amount": -challenge_fee})
                continue

            if balance >= target:
                cashflow_records.append({"Date": t_date, "Type": "PASS_EVAL", "Amount": 0.0})
                if activation_fee > 0:
                    cashflow_records.append({"Date": t_date, "Type": "COST_ACT", "Amount": -activation_fee})
                state, balance, peak, floor, payout_count = "FUNDED", 0.0, 0.0, -buffer_funded, 0
                continue

        elif state == "FUNDED":
            blown = False
            if (balance - mae) <= floor: blown = True

            if trail_mode_funded == "intraday_peak":
                trade_peak = balance + mfe
                if trade_peak > peak:
                    peak = trade_peak
                    floor = min(peak - buffer_funded, lock_level)
                balance += pnl
            else:
                balance += pnl
                if is_last_trade and balance > peak:
                    peak = balance
                    floor = min(peak - buffer_funded, lock_level)

            if balance <= floor: blown = True

            if blown:
                cashflow_records.append({"Date": t_date, "Type": "BLOW_FUNDED", "Amount": 0.0})
                state, balance, peak, floor, payout_count = "EVAL", 0.0, 0.0, -buffer_eval, 0
                cashflow_records.append({"Date": t_date, "Type": "COST_EVAL", "Amount": -challenge_fee})
                continue

            if balance >= safety_net:
                available = balance - (safety_net - min_payout)
                payout = min(available, max_payout)
                if payout >= min_payout:
                    net_payout = payout * split
                    cashflow_records.append({"Date": t_date, "Type": "PAYOUT", "Amount": net_payout})
                    balance -= payout
                    peak = balance
                    payout_count += 1
                    
                    if payout_count >= max_cycles:
                        state, balance, peak, floor, payout_count = "EVAL", 0.0, 0.0, -buffer_eval, 0
                        cashflow_records.append({"Date": t_date, "Type": "COST_EVAL", "Amount": -challenge_fee})

    return pd.DataFrame(cashflow_records)

# =====================================================================
# 5. EXIBIÇÃO DO RELATÓRIO QUANTITATIVO EXPANDIDO E COMPLETO
# =====================================================================

def display_full_report(df: pd.DataFrame, rules: dict, iterations: int = 2500):
    eval_rules = rules.get("eval", {})
    funded_rules = rules.get("funded", {})
    account_size = float(rules.get("account_size", 50000.0))
    challenge_fee = float(rules.get("challenge_fee", 0.0))
    activation_fee = float(rules.get("activation_fee", 0.0))
    cost = challenge_fee + activation_fee
    buffer_eval = float(eval_rules.get("drawdown_buffer", 2500.0))
    dll = eval_rules.get("daily_loss_limit", None)

    # A. Métricas Básicas e Microestrutura
    pnl_series = df['Clean_Profit'].to_numpy(dtype=np.float64)
    total_trades = len(pnl_series)
    wins = pnl_series[pnl_series > 0]
    losses = pnl_series[pnl_series < 0]
    win_rate = len(wins) / total_trades if total_trades > 0 else 0.0
    profit_factor = wins.sum() / abs(losses.sum()) if abs(losses.sum()) > 0 else float("inf")
    avg_win = wins.mean() if len(wins) > 0 else 0.0
    avg_loss = abs(losses.mean()) if len(losses) > 0 else 0.0
    payoff_ratio = (avg_win / avg_loss) if avg_loss > 0 else 0.0

    # Estatística Paramétrica
    mean_trade = np.mean(pnl_series) if total_trades > 0 else 0.0
    std_trade = np.std(pnl_series, ddof=1) if total_trades > 1 else 1e-6
    t_score = (mean_trade / (std_trade / np.sqrt(total_trades))) if std_trade > 0 else 0.0
    
    trades_per_day = total_trades / max(1, df['Date_Str'].nunique())
    sharpe_annualized = (mean_trade / std_trade) * np.sqrt(252 * trades_per_day) if std_trade > 0 else 0.0

    # Drawdown Máximo e Duração Histórica (Ernie Chan Method)
    cum_equity = np.cumsum(pnl_series)
    hist_max_dd, hist_max_ddd_trades = calculate_max_drawdown_and_duration(cum_equity)

    # Risco sobre o Buffer (Métrica de Bullets Real de Mesa Proprietária)
    effective_bullets = buffer_eval / avg_loss if avg_loss > 0 else float("inf")
    worst_single_loss = abs(np.min(pnl_series)) if total_trades > 0 else 0.0
    worst_loss_to_buffer = (worst_single_loss / buffer_eval) * 100.0 if buffer_eval > 0 else 0.0

    # Pior Dia vs Daily Loss Limit
    daily_pnl_series = df.groupby('Date_Str')['Clean_Profit'].sum()
    worst_day_loss = abs(min(0.0, daily_pnl_series.min()))
    dll_val = float(dll) if dll is not None else 0.0
    worst_day_to_dll = (worst_day_loss / dll_val) * 100.0 if dll_val > 0 else 0.0

    # Drag de Lucro (MFE Drag)
    winning_trades_df = df[df['Clean_Profit'] > 0]
    mfe_drag = (winning_trades_df['Clean_MFE'] - winning_trades_df['Clean_Profit']).mean() if not winning_trades_df.empty else 0.0

    # Sequências de Perda (Loss Streaks)
    loss_streaks = []
    current_streak = 0
    for p in pnl_series:
        if p < 0:
            current_streak += 1
        else:
            if current_streak > 0: loss_streaks.append(current_streak)
            current_streak = 0
    if current_streak > 0: loss_streaks.append(current_streak)
    max_loss_streak = max(loss_streaks) if loss_streaks else 0

    print("\n" + "="*80)
    print(f"   RELATÓRIO QUANTITATIVO: {rules.get('firm_name', 'Mesa Proprietária')} (${int(account_size):,})")
    print(f"   Mecânica de Trailing: {eval_rules.get('trailing_mode', 'N/A').upper()} | Amostra: {total_trades} trades")
    print("="*80)

    print("\n[1] ESTATÍSTICAS HISTÓRICAS & MICROESTRUTURA DE ORDENS")
    print(f" • Total de Trades:             {total_trades} (Requisito: >= 200 trades)")
    print(f" • Win Rate:                    {win_rate * 100:.2f}%")
    print(f" • Profit Factor:               {profit_factor:.2f}")
    print(f" • Relação Ganho/Perda:         {payoff_ratio:.2f}")
    print(f" • Ganho Médio / Perda Média:   +${avg_win:.2f} / -${avg_loss:.2f}")
    print(f" • t-score da Média:            {t_score:.2f} {'[ROBUSTO >= 2.0]' if t_score >= 2.0 else '[ALERTA: Fragilidade Estatística]'}")
    print(f" • Sharpe Anualizado Est.:      {sharpe_annualized:.2f}")
    print(f" • PnL Bruto no Mercado:        ${pnl_series.sum():,.2f}")
    print(f" • MFE Drag (Lucro Abandonado): ${mfe_drag:.2f} por trade vencedor (Pico MFE - Fecho)")
    print(f" • Max Drawdown Histórico:      ${hist_max_dd:,.2f} | Duração Máxima: {hist_max_ddd_trades} trades")

    print("\n[2] GESTÃO DE RISCO CONTRATUAL & TOLERÂNCIA DE BUFFER")
    print(f" • Tolerância da Mesa (Bullets):{effective_bullets:.1f} perdas consecutivas suportadas (Alvo: >= 4.0)")
    print(f" • Maior Série de Perdas Real:  {max_loss_streak} derrotas consecutivas na amostra")
    print(f" • Pior Trade / Buffer:         {worst_loss_to_buffer:.2f}% do saldo de perda")
    if dll_val > 0:
        print(f" • Pior Dia vs Daily Loss Limit:{worst_day_to_dll:.2f}% da perda máxima permitida no dia")

    # B. Fluxo de Caixa Real e JJ Simon Spend Multiplier
    df_cf = simulate_chronological_timeline(df, rules)
    total_payouts_all = df_cf[df_cf['Type'] == 'PAYOUT']['Amount'].sum()
    total_costs_all = abs(df_cf[df_cf['Type'].isin(['COST_EVAL', 'COST_ACT'])]['Amount'].sum())
    spend_multiplier = (total_payouts_all / total_costs_all) if total_costs_all > 0 else 0.0

    print("\n[3] DESEMPENHO ANUAL CONSOLIDADO (PAYOUTS LÍQUIDOS vs MERCADO)")
    print(f"{'Ano':<6} | {'PnL Mercado':<14} | {'Payouts Brutos':<15} | {'Custos Evals':<13} | {'LUCRO LÍQUIDO REAL':<18}")
    print("-" * 80)

    yearly_market = df.groupby(df['Trade_Date'].dt.year)['Clean_Profit'].sum()
    for yr in yearly_market.index:
        m_pnl = yearly_market[yr]
        cf_yr = df_cf[df_cf['Date'].dt.year == yr]
        payouts_yr = cf_yr[cf_yr['Type'] == 'PAYOUT']['Amount'].sum()
        costs_yr = abs(cf_yr[cf_yr['Type'].isin(['COST_EVAL', 'COST_ACT'])]['Amount'].sum())
        net_prop_yr = payouts_yr - costs_yr
        print(f"{yr:<6} | ${m_pnl:>12,.2f} | ${payouts_yr:>13,.2f} | -${costs_yr:>11,.2f} | ${net_prop_yr:>16,.2f}")

    # C. Teste de Permutação de Aronson / Masters (Fase 5)
    print("\n[4] A EXECUTAR TESTE DE PERMUTAÇÃO DE MONTE CARLO (ARONSON / MASTERS)...")
    p_value = run_aronson_permutation_test(pnl_series, num_permutations=iterations)
    print(f" • P-Valor contra Hipótese Nula (Ruído): p = {p_value:.4f}")
    if p_value < 0.01:
        print("   ✓ EDGE CONFIRMADO: p < 0.01 (Superior a ruído com 99% de confiança).")
    elif p_value < 0.05:
        print("   ✓ EDGE ACEITÁVEL: p < 0.05 (Rejeita viés de seleção com 95% de confiança).")
    else:
        print("   ✗ REJEITADO: p >= 0.05 (Não é possível descartar que o resultado advenha de sorte/overfitting).")

    # D. Simulação de Monte Carlo por Blocos Diários (Fase 5 & 6)
    daily_blocks = build_daily_trade_blocks(df)

    passes = 0
    payouts_list = []
    trades_to_pass_list = []
    days_to_pass_list = []
    total_payout_counts = []
    sim_max_drawdowns = []

    print(f"\n[5] A EXECUTAR {iterations} SIMULAÇÕES DE MONTE CARLO (BARREIRAS ABSORVENTES)...")

    for _ in range(iterations):
        passed, t_used, d_used, sim_trades = simulate_eval_cycle(daily_blocks, eval_rules)

        if sim_trades:
            s_cum = np.cumsum(sim_trades)
            s_dd, _ = calculate_max_drawdown_and_duration(s_cum)
            sim_max_drawdowns.append(s_dd)

        if passed:
            passes += 1
            trades_to_pass_list.append(t_used)
            days_to_pass_list.append(d_used)

            payout, p_count, _ = simulate_funded_cycle(daily_blocks, funded_rules, account_size)
            payouts_list.append(payout)
            total_payout_counts.append(p_count)
        else:
            payouts_list.append(0.0)

    pass_rate = passes / iterations
    successful_payouts = [p for p in payouts_list if p > 0]
    avg_payout = np.mean(successful_payouts) if successful_payouts else 0.0
    cost_per_funded = cost / pass_rate if pass_rate > 0 else float("inf")
    expected_value = (pass_rate * avg_payout) - cost
    avg_p_counts = np.mean([c for c in total_payout_counts if c > 0]) if any(total_payout_counts) else 0.0
    cost_per_payout = cost_per_funded / avg_p_counts if avg_p_counts > 0 else float("inf")

    # Métricas de Estresse de Drawdown em Monte Carlo
    mc_dd_95 = np.percentile(sim_max_drawdowns, 95) if sim_max_drawdowns else 0.0
    mc_dd_99 = np.percentile(sim_max_drawdowns, 99) if sim_max_drawdowns else 0.0
    annual_median_profit = yearly_market.median() if not yearly_market.empty else 0.0
    mc_ret_dd_ratio = (annual_median_profit / mc_dd_95) if mc_dd_95 > 0 else 0.0

    print("\n" + "="*80)
    print("           DIAGNÓSTICO ESTATÍSTICO DE MONTE CARLO (ANTI-OVERFITTING)")
    print("="*80)
    print(f" • Taxa de Aprovação (Pass Rate):       {pass_rate * 100:.2f}% (Mínimo: >= 25% | Alvo: >= 35%)")
    print(f" • Trades Médios até Aprovação:         {np.mean(trades_to_pass_list):.1f} trades" if trades_to_pass_list else " • Trades Médios: N/A")
    print(f" • Dias Úteis Médios até Aprovação:     {np.mean(days_to_pass_list):.1f} dias" if days_to_pass_list else " • Dias Médios: N/A")
    print(f" • Monte Carlo Max DD (95% Confiança):  ${mc_dd_95:,.2f}")
    print(f" • Monte Carlo Max DD (99% Confiança):  ${mc_dd_99:,.2f}")
    print(f" • Monte Carlo Ret/DD Ratio:            {mc_ret_dd_ratio:.2f} {'[APROVADO >= 2.0]' if mc_ret_dd_ratio >= 2.0 else '[REPROVADO < 2.0]'}")
    print(f" • Custo Médio por Conta Financiada:    ${cost_per_funded:,.2f}")
    print(f" • Payout Médio Condicional por Pass:   ${avg_payout:,.2f}")
    print(f" • Número Médio de Payouts (Ciclos):    {avg_p_counts:.1f} saques")
    print(f" • Custo de Aquisição por Payout:       ${cost_per_payout:,.2f}")
    print(f" • Custo da Tentativa (Eval + PA):      ${cost:,.2f}")
    print(f" • SPEND MULTIPLIER (JJ SIMON METRIC):  {spend_multiplier:.2f}x (Total Payouts / Total Spend)")
    print("-" * 80)
    print(f" • VALOR ESPERADO (EV) LÍQUIDO:         ${expected_value:,.2f} / tentativa")
    print("="*80)

    # E. Classificação Quantitativa do Modelo (Diagnóstico Bipartido)
    eval_approved = (pass_rate >= 0.25) and (expected_value > 0) and (effective_bullets >= 4.0)
    funded_approved = (p_value < 0.05) and (mc_ret_dd_ratio >= 2.0) and (payoff_ratio >= 1.0)

    print("\n[6] CLASSIFICAÇÃO QUANTITATIVA DO MODELO (PROP FIRM FRAMEWORK)")
    print("-" * 80)
    if eval_approved:
        roi = (expected_value / cost) * 100 if cost > 0 else 0.0
        print(f" [✓] APTIDÃO PARA FASE DE AVALIAÇÃO (EVAL CRUSHER): APROVADO")
        print(f"     Taxa de aprovação de {pass_rate*100:.1f}%, suporte de {effective_bullets:.1f} perdas no buffer e EV de +${expected_value:,.2f} (+{roi:.1f}% ROI).")
    else:
        print(" [✗] APTIDÃO PARA FASE DE AVALIAÇÃO (EVAL CRUSHER): REPROVADO")
        print("     O modelo não atinge a combinação necessária de taxa de aprovação, balas de buffer e EV positivo.")

    if funded_approved:
        print(" [✓] APTIDÃO PARA FASE FINANCIADA (FUNDED SURVIVOR): APROVADO")
        print("     Estrutura estatística robusta (p < 0.05, Ret/DD >= 2.0) para acumulação e saques de longo prazo.")
    else:
        print(" [!] APTIDÃO PARA FASE FINANCIADA (FUNDED SURVIVOR): NÃO RECOMENDADO")
        print("     A geometria de baixo R:R é suscetível a sequências de perda no longo prazo. Use outro modelo na conta financiada.")
    print("-" * 80)

    # F. Dimensionamento de Metas JJ Simon
    if expected_value > 0:
        print("\n" + "-"*80)
        print(" [7] DIMENSIONAMENTO DE METAS (CALCULADORA DE ESTEIRA JJ SIMON)")
        print("-" * 80)
        print(f"{'Meta Mensal Líquida':<22} | {'Contas / Mês Necessárias':<28} | {'Orçamento de Taxas Requerido':<25}")
        print("-" * 80)
        for target_goal in [2500.0, 5000.0, 10000.0]:
            attempts_needed = target_goal / expected_value
            budget_needed = attempts_needed * cost
            print(f"${target_goal:>10,.2f} / mês     | {attempts_needed:>10.1f} tentativas em paralelo  | ${budget_needed:>14,.2f} / mês")
        print("-" * 80)

    # G. Auditoria de Regras Específicas do JSON
    eval_custom = eval_rules.get("custom_rules", {})
    funded_custom = funded_rules.get("custom_rules", {})
    if eval_custom or funded_custom:
        print("\n" + "-"*80)
        print(" [8] RESTRIÇÕES CONTEXTUAIS & OPERACIONAIS (AUDITORIA)")
        print("-" * 80)
        if eval_custom:
            print(" • Fase de Avaliação (Eval):")
            for k, v in eval_custom.items(): print(f"    - {k}: {v}")
        if funded_custom:
            print(" • Fase Financiada (Funded / PA):")
            for k, v in funded_custom.items(): print(f"    - {k}: {v}")
        print("-" * 80)

# =====================================================================
# 6. EXECUÇÃO
# =====================================================================

if __name__ == "__main__":
    rules_dir = "rules"
    trades_dir = "trades"

    json_files = glob.glob(os.path.join(rules_dir, "*.json"))
    if not json_files:
        print(f"Erro: Crie a pasta '{rules_dir}' e adicione pelo menos um ficheiro .json de regras.")
        sys.exit(1)

    # Procura ficheiros .csv, .xlsx e .xls na pasta trades
    trade_files = (
        glob.glob(os.path.join(trades_dir, "*.csv")) +
        glob.glob(os.path.join(trades_dir, "*.xlsx")) +
        glob.glob(os.path.join(trades_dir, "*.xls"))
    )
    if not trade_files:
        print(f"Erro: Crie a pasta '{trades_dir}' e adicione o ficheiro (.csv ou .xlsx) de trades.")
        sys.exit(1)

    selected_rule_path = sys.argv[1] if len(sys.argv) > 1 else max(json_files, key=os.path.getmtime)
    selected_trade_path = sys.argv[2] if len(sys.argv) > 2 else max(trade_files, key=os.path.getmtime)

    print(f"-> A carregar contrato: {selected_rule_path}")
    print(f"-> A carregar trades:   {selected_trade_path}")

    with open(selected_rule_path, "r", encoding="utf-8") as f:
        contract_data = json.load(f)

    if isinstance(contract_data, dict) and len(contract_data) == 1 and "eval" not in contract_data:
        contract_data = next(iter(contract_data.values()))

    df_trades = load_trade_data(selected_trade_path)
    display_full_report(df_trades, contract_data, iterations=2500)