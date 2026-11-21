import os
import io
import pandas as pd
import numpy as np
from typing import Union, List, Tuple, Dict, Optional

_TRADE_CACHE: Dict[Tuple[str, float], pd.DataFrame] = {}

def clear_trade_cache():
    """Limpa a cache em memória de ficheiros de trades."""
    _TRADE_CACHE.clear()

def clean_currency(series: pd.Series) -> np.ndarray:
    """
    Limpa símbolos monetários, espaços e normaliza vírgulas e pontos decimais.
    Suporta formatos internacionais ($1,250.50) e europeus (1.250,50 €).
    """
    if pd.api.types.is_numeric_dtype(series):
        return np.nan_to_num(series.astype(float).to_numpy(), nan=0.0)

    s = (
        series.astype(str)
        .str.replace('R$', '', regex=False)
        .str.replace('$', '', regex=False)
        .str.replace('€', '', regex=False)
        .str.replace('£', '', regex=False)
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
            sample = str(both.iloc[0])
            if sample.rfind(',') > sample.rfind('.'):
                s = s.str.replace('.', '', regex=False).str.replace(',', '.', regex=False)
            else:
                s = s.str.replace(',', '', regex=False)
        else:
            s = s.str.replace(',', '.', regex=False)

    return pd.to_numeric(s, errors='coerce').fillna(0.0).values

def load_trade_data(file_input: Union[str, bytes], filename: str = None) -> pd.DataFrame:
    """
    Carrega histórico de trades a partir de ficheiro (.xlsx, .xls ou .csv).
    Detecta automaticamente delimitadores e nomes de colunas (PnL, MFE, MAE, Data/Hora).
    Utiliza cache em memória indexada por (filepath, mtime) para evitar leituras redundantes de disco.
    """
    cache_key = None
    if isinstance(file_input, str) and os.path.isfile(file_input):
        abs_path = os.path.abspath(file_input)
        mtime = os.path.getmtime(abs_path)
        cache_key = (abs_path, mtime)
        if cache_key in _TRADE_CACHE:
            return _TRADE_CACHE[cache_key].copy()

    if isinstance(file_input, str):
        ext = os.path.splitext(file_input)[1].lower()
        if ext in ['.xlsx', '.xls']:
            try:
                df = pd.read_excel(file_input, engine='openpyxl')
            except Exception:
                df = pd.read_excel(file_input)
        else:
            try:
                df = pd.read_csv(file_input, sep=';')
                if len(df.columns) <= 1:
                    df = pd.read_csv(file_input, sep=',')
            except Exception:
                df = pd.read_csv(file_input, sep=',')
    else:
        # Ficheiro vindo de upload em memória (bytes)
        ext = os.path.splitext(filename or '')[1].lower()
        bio = io.BytesIO(file_input)
        if ext in ['.xlsx', '.xls']:
            try:
                df = pd.read_excel(bio, engine='openpyxl')
            except Exception:
                df = pd.read_excel(bio)
        else:
            try:
                df = pd.read_csv(bio, sep=';')
                if len(df.columns) <= 1:
                    bio.seek(0)
                    df = pd.read_csv(bio, sep=',')
            except Exception:
                bio.seek(0)
                df = pd.read_csv(bio, sep=',')

    df.columns = [str(c).strip() for c in df.columns]

    # Identificação inteligente de colunas de lucro/prejuízo
    profit_cols = [
        c for c in df.columns 
        if any(k in c.lower() for k in ["profit", "lucro", "pnl", "net p/l", "net p&l", "resultado"]) 
        or c.lower() in ["net", "gain"]
        and "cum" not in c.lower()
    ]
    mfe_cols = [c for c in df.columns if "mfe" in c.lower() or "max fav" in c.lower()]
    mae_cols = [c for c in df.columns if "mae" in c.lower() or "max adv" in c.lower()]
    time_cols = [
        c for c in df.columns 
        if any(k in c.lower() for k in [
            "closing time", "close time", "exit time", 
            "entry time", "open time", "time", "date", "data", "timestamp"
        ])
    ]

    if not profit_cols:
        raise ValueError(f"Coluna de lucro/PnL não encontrada. Colunas detectadas: {list(df.columns)}")

    profit_col = profit_cols[0]
    mfe_col = mfe_cols[0] if mfe_cols else profit_col
    mae_col = mae_cols[0] if mae_cols else profit_col
    date_col = time_cols[0] if time_cols else None

    df['Clean_Profit'] = clean_currency(df[profit_col])
    df['Clean_MFE'] = clean_currency(df[mfe_col])
    # Se MFE não existir explicitamente, para trades ganhos o MFE mínimo é o próprio lucro
    if not mfe_cols:
        df['Clean_MFE'] = np.maximum(df['Clean_Profit'], 0.0)

    df['Clean_MAE'] = np.abs(clean_currency(df[mae_col]))
    # Se MAE não existir explicitamente, para trades perdedores o MAE mínimo é a própria perda
    if not mae_cols:
        df['Clean_MAE'] = np.where(df['Clean_Profit'] < 0, np.abs(df['Clean_Profit']), 0.0)

    if date_col:
        df['Trade_Date'] = pd.to_datetime(df[date_col], errors='coerce', dayfirst=True)
        if df['Trade_Date'].isna().sum() > len(df) * 0.5:
            df['Trade_Date'] = pd.to_datetime(df[date_col], errors='coerce')
        df['Trade_Date'] = df['Trade_Date'].ffill().bfill()
        if df['Trade_Date'].isna().all():
            df['Trade_Date'] = pd.date_range(end=pd.Timestamp.now(), periods=len(df), freq='h')
    else:
        df['Trade_Date'] = pd.date_range(end=pd.Timestamp.now(), periods=len(df), freq='h')

    df = df.sort_values('Trade_Date').reset_index(drop=True)
    df['Date_Str'] = df['Trade_Date'].dt.strftime('%Y-%m-%d')
    if cache_key is not None:
        _TRADE_CACHE[cache_key] = df.copy()
    return df

def build_daily_trade_blocks(df: pd.DataFrame) -> List[np.ndarray]:
    """
    Agrupa trades por sessão/dia para preservar a correlação temporal intraday e o limite diário de perda (DLL).
    Retorna lista de matrizes Nx3 com as colunas [Clean_Profit, Clean_MFE, Clean_MAE].
    """
    grouped = df.groupby('Date_Str', sort=False)
    blocks = []
    for _, g in grouped:
        blocks.append(g[['Clean_Profit', 'Clean_MFE', 'Clean_MAE']].to_numpy(dtype=np.float64))
    return blocks
