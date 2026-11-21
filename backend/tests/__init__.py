"""
Backend Test Suite Package Initialization
Provides sys.path bootstrap, test fixtures, and synthetic data generators.
"""

import os
import sys
import unittest
import numpy as np
import pandas as pd
from typing import List, Optional

# Bootstrap sys.path so 'engine' and 'main' can be imported cleanly
TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.abspath(os.path.join(TESTS_DIR, ".."))
WORKSPACE_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
RULES_DIR = os.path.join(WORKSPACE_DIR, "rules")
TRADES_DIR = os.path.join(WORKSPACE_DIR, "trades")

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)
if WORKSPACE_DIR not in sys.path:
    sys.path.insert(0, WORKSPACE_DIR)


def get_rules_dir() -> str:
    """Returns absolute path to rules/ directory."""
    return RULES_DIR


def get_trades_dir() -> str:
    """Returns absolute path to trades/ directory."""
    return TRADES_DIR


def create_synthetic_trade_df(
    profits: List[float],
    mfe: Optional[List[float]] = None,
    mae: Optional[List[float]] = None,
    dates: Optional[List[str]] = None
) -> pd.DataFrame:
    """
    Creates a standardized trade DataFrame ready for backend engine functions.
    
    Args:
        profits: List of numeric trade PnL values.
        mfe: Optional list of Maximum Favorable Excursion values.
             Defaults to max(pnl, 0.0).
        mae: Optional list of Maximum Adverse Excursion values.
             Defaults to abs(pnl) if pnl < 0 else 0.0.
        dates: Optional list of date strings (YYYY-MM-DD).
               Defaults to 2 trades per day across consecutive days starting at 2026-01-01.
               
    Returns:
        pd.DataFrame with columns: Clean_Profit, Clean_MFE, Clean_MAE, Date_Str, Trade_Date.
    """
    n = len(profits)
    if mfe is None:
        mfe = [max(float(p), 0.0) for p in profits]
    if mae is None:
        mae = [abs(float(p)) if float(p) < 0 else 0.0 for p in profits]
    if dates is None:
        # Default: 2 trades per calendar day
        date_strs = []
        for i in range(n):
            day_offset = i // 2
            # Use pandas timestamp to avoid invalid month/day overflow
            ts = pd.Timestamp("2026-01-01") + pd.Timedelta(days=day_offset)
            date_strs.append(ts.strftime("%Y-%m-%d"))
        dates = date_strs

    trade_dates = pd.to_datetime(dates)

    df = pd.DataFrame({
        "Clean_Profit": np.array(profits, dtype=np.float64),
        "Clean_MFE": np.array(mfe, dtype=np.float64),
        "Clean_MAE": np.array(mae, dtype=np.float64),
        "Date_Str": np.array(dates, dtype=object),
        "Trade_Date": trade_dates
    })
    return df
