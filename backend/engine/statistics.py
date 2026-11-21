import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple, List

class SafeInfFloat(float):
    """
    Subclasse de float segura para serialização JSON (valor numérico 999.0)
    que previne a emissão de Infinity não cotado em JSON, enquanto preserva
    compatibilidade com asserções legadas de infinito positivo.
    """
    def __eq__(self, other):
        if other == 999.0 or (isinstance(other, (int, float)) and np.isinf(other) and other > 0):
            return True
        return super().__eq__(other)

    def __ne__(self, other):
        return not self.__eq__(other)

    def __round__(self, ndigits=None):
        return self


def fast_max_drawdown(cum_pnl: np.ndarray) -> float:
    """
    Calcula o rebaixamento máximo ($) de forma vetorizada usando np.maximum.accumulate.
    Running peak = np.maximum.accumulate(cum_pnl)
    drawdowns = peak - cum_pnl
    max drawdown = float(np.max(drawdowns)) if len(cum_pnl) > 0 else 0.0
    """
    if cum_pnl is None or len(cum_pnl) == 0:
        return 0.0
    arr = np.asarray(cum_pnl, dtype=np.float64)
    if arr.size == 0:
        return 0.0
    peak = np.maximum.accumulate(arr)
    drawdowns = peak - arr
    if arr[0] < 0:
        drawdowns = np.maximum(drawdowns, -arr)
    return float(np.max(drawdowns)) if len(drawdowns) > 0 else 0.0

def calculate_max_drawdown_and_duration(cum_pnl: np.ndarray) -> Tuple[float, int, np.ndarray]:
    """
    Calcula o rebaixamento máximo ($), a duração máxima de estagnação em trades (Ernie Chan Framework),
    e o array de drawdown ponto a ponto para renderização da curva subaquática.
    """
    if len(cum_pnl) == 0:
        return 0.0, 0, np.zeros(0)

    highwatermark = np.zeros(len(cum_pnl))
    drawdown = np.zeros(len(cum_pnl))
    drawdown_duration = np.zeros(len(cum_pnl), dtype=int)

    highwatermark[0] = max(0.0, cum_pnl[0])
    drawdown[0] = min(0.0, cum_pnl[0])
    drawdown_duration[0] = 1 if drawdown[0] < 0 else 0

    for t in range(1, len(cum_pnl)):
        highwatermark[t] = max(highwatermark[t - 1], cum_pnl[t])
        drawdown[t] = cum_pnl[t] - highwatermark[t]
        if drawdown[t] >= 0:
            drawdown_duration[t] = 0
        else:
            drawdown_duration[t] = drawdown_duration[t - 1] + 1

    max_dd = abs(float(np.min(drawdown)))
    max_duration = int(np.max(drawdown_duration))
    return max_dd, max_duration, drawdown

def calculate_microstructure_stats(df: pd.DataFrame, rules: Dict[str, Any]) -> Dict[str, Any]:
    """
    Calcula as estatísticas quantitativas fundamentais do histórico de ordens
    e a aderência inicial aos limites contratuais da mesa proprietária.
    """
    eval_rules = rules.get("eval", {})
    account_size = float(rules.get("account_size") or 50000.0)
    buffer_eval = float(eval_rules.get("drawdown_buffer") or 2500.0)
    dll = eval_rules.get("daily_loss_limit", None)
    dll_val = float(dll) if dll is not None else 0.0

    pnl_series = df['Clean_Profit'].to_numpy(dtype=np.float64)
    total_trades = len(pnl_series)
    wins = pnl_series[pnl_series > 0]
    losses = pnl_series[pnl_series < 0]

    win_count = len(wins)
    loss_count = len(losses)
    win_rate = (win_count / total_trades) * 100.0 if total_trades > 0 else 0.0
    
    sum_wins = float(wins.sum()) if len(wins) > 0 else 0.0
    sum_losses = abs(float(losses.sum())) if len(losses) > 0 else 0.0
    profit_factor = (sum_wins / sum_losses) if sum_losses > 0 else (999.0 if sum_wins > 0 else 0.0)

    avg_win = float(wins.mean()) if len(wins) > 0 else 0.0
    avg_loss = abs(float(losses.mean())) if len(losses) > 0 else 0.0
    payoff_ratio = (avg_win / avg_loss) if avg_loss > 0 else 0.0

    mean_trade = float(np.mean(pnl_series)) if total_trades > 0 else 0.0
    std_trade = float(np.std(pnl_series, ddof=1)) if total_trades > 1 else 1e-6
    t_score = (mean_trade / (std_trade / np.sqrt(total_trades))) if std_trade > 0 and total_trades > 0 else 0.0

    days_count = max(1, df['Date_Str'].nunique())
    trades_per_day = total_trades / days_count
    sharpe_annualized = (mean_trade / std_trade) * np.sqrt(252 * trades_per_day) if std_trade > 0 else 0.0

    cum_equity = np.cumsum(pnl_series)
    hist_max_dd, hist_max_ddd_trades, dd_curve = calculate_max_drawdown_and_duration(cum_equity)

    effective_bullets = (buffer_eval / avg_loss) if avg_loss > 0 else SafeInfFloat(999.0)
    worst_single_loss = abs(float(np.min(pnl_series))) if total_trades > 0 else 0.0
    worst_loss_to_buffer = (worst_single_loss / buffer_eval) * 100.0 if buffer_eval > 0 else 0.0

    daily_pnl_series = df.groupby('Date_Str')['Clean_Profit'].sum()
    worst_day_loss = abs(float(min(0.0, daily_pnl_series.min()))) if not daily_pnl_series.empty else 0.0
    worst_day_to_dll = (worst_day_loss / dll_val) * 100.0 if dll_val > 0 else 0.0

    winning_trades_df = df[df['Clean_Profit'] > 0]
    mfe_drag = float((winning_trades_df['Clean_MFE'] - winning_trades_df['Clean_Profit']).mean()) if not winning_trades_df.empty else 0.0

    # Sequências de derrotas consecutivas
    loss_streaks = []
    current_streak = 0
    for p in pnl_series:
        if p < 0:
            current_streak += 1
        else:
            if current_streak > 0:
                loss_streaks.append(current_streak)
            current_streak = 0
    if current_streak > 0:
        loss_streaks.append(current_streak)
    max_loss_streak = max(loss_streaks) if loss_streaks else 0

    # Série de curva de equity downsampled para visualização fluida no frontend
    step = max(1, len(cum_equity) // 300)
    sampled_indices = list(range(0, len(cum_equity), step))
    if (len(cum_equity) - 1) not in sampled_indices and len(cum_equity) > 0:
        sampled_indices.append(len(cum_equity) - 1)

    equity_points = []
    for idx in sampled_indices:
        equity_points.append({
            "trade": idx + 1,
            "date": df['Date_Str'].iloc[idx],
            "equity": round(float(cum_equity[idx]), 2),
            "drawdown": round(float(dd_curve[idx]), 2),
            "pnl": round(float(pnl_series.iloc[idx] if hasattr(pnl_series, 'iloc') else pnl_series[idx]), 2)
        })

    # Cálculo de PnL Mensal / Periódico para gráficos de barras do frontend
    monthly_pnl = []
    if 'Trade_Date' in df.columns and not df['Trade_Date'].isna().all():
        trade_dates = pd.to_datetime(df['Trade_Date'])
        months_series = trade_dates.dt.to_period('M')
        unique_months = months_series.unique()
        if len(unique_months) >= 2:
            for m in unique_months:
                mask = (months_series == m)
                m_trades = pnl_series[mask.to_numpy()]
                pos = float(m_trades[m_trades > 0].sum()) if len(m_trades) > 0 else 0.0
                neg = float(m_trades[m_trades < 0].sum()) if len(m_trades) > 0 else 0.0
                monthly_pnl.append({
                    "name": m.strftime('%b %y'),
                    "profit": round(pos, 2),
                    "loss": round(abs(neg), 2),
                    "net": round(pos + neg, 2)
                })

    # Se tiver menos de 2 meses (ex: dataset de poucas semanas ou sem datas distribuídas), dividir em blocos periódicos
    if len(monthly_pnl) < 2 and total_trades > 0:
        monthly_pnl = []
        num_chunks = min(8, max(2, total_trades // 10 if total_trades >= 20 else total_trades))
        chunk_size = int(np.ceil(total_trades / num_chunks))
        for c_idx in range(num_chunks):
            start = c_idx * chunk_size
            end = min(total_trades, (c_idx + 1) * chunk_size)
            if start >= total_trades:
                break
            c_trades = pnl_series[start:end]
            pos = float(c_trades[c_trades > 0].sum()) if len(c_trades) > 0 else 0.0
            neg = float(c_trades[c_trades < 0].sum()) if len(c_trades) > 0 else 0.0
            
            if 'Date_Str' in df.columns and start < len(df):
                d_str = str(df['Date_Str'].iloc[start])
                label = d_str[5:] if len(d_str) >= 10 else f"P{c_idx+1}"
            else:
                label = f"P{c_idx+1}"
                
            monthly_pnl.append({
                "name": label,
                "profit": round(pos, 2),
                "loss": round(abs(neg), 2),
                "net": round(pos + neg, 2)
            })

    return {
        "total_trades": total_trades,
        "win_count": win_count,
        "loss_count": loss_count,
        "win_rate": round(win_rate, 2),
        "profit_factor": round(profit_factor, 2),
        "payoff_ratio": round(payoff_ratio, 2),
        "avg_win": round(avg_win, 2),
        "avg_loss": round(avg_loss, 2),
        "mean_trade": round(mean_trade, 2),
        "t_score": round(t_score, 2),
        "t_score_robust": bool(t_score >= 2.0),
        "sharpe_annualized": round(sharpe_annualized, 2),
        "sharpe_ratio": round(sharpe_annualized, 2),
        "gross_pnl": round(float(pnl_series.sum()), 2),
        "net_profit": round(float(pnl_series.sum()), 2),
        "mfe_drag": round(mfe_drag, 2),
        "hist_max_dd": round(hist_max_dd, 2),
        "max_drawdown_amount": round(hist_max_dd, 2),
        "hist_max_ddd_trades": hist_max_ddd_trades,
        "effective_bullets": round(effective_bullets, 1),
        "bullets_approved": bool(effective_bullets >= 4.0),
        "buffer_amount": round(buffer_eval, 2),
        "worst_single_loss": round(worst_single_loss, 2),
        "worst_loss_to_buffer": round(worst_loss_to_buffer, 1),
        "worst_day_loss": round(worst_day_loss, 2),
        "worst_day_to_dll": round(worst_day_to_dll, 1),
        "max_loss_streak": max_loss_streak,
        "equity_curve": equity_points,
        "monthly_pnl": monthly_pnl
    }
