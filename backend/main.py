import os
import sys
import glob
import shutil
from typing import Optional, Dict, Any, List

# Ensure backend directory is in sys.path for direct imports
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel

from engine.data_loader import load_trade_data
from engine.statistics import calculate_microstructure_stats
from engine.monte_carlo import (
    run_aronson_permutation_test,
    run_monte_carlo_resampling_suite,
    run_full_monte_carlo_simulation
)
from engine.cashflow import (
    simulate_chronological_timeline,
    build_derisk_matrix,
    calculate_jj_simon_sizing
)
from engine.stability import analyze_optimization_run
from engine.rules_manager import list_rules, get_rule, save_rule

app = FastAPI(
    title="Prop Trading Quantitative Simulator API",
    description="Motor de Simulação Monte Carlo, Testes de Permutação e Anti-Overfitting para Mesas Proprietárias",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TRADES_DIR = os.path.join(BASE_DIR, "trades")
RULES_DIR = os.path.join(BASE_DIR, "rules")
FRONTEND_DIST = os.path.join(BASE_DIR, "frontend", "dist")

os.makedirs(TRADES_DIR, exist_ok=True)
os.makedirs(RULES_DIR, exist_ok=True)

# =====================================================================
# ROTAS DE GESTÃO DE FICHEIROS E DADOS
# =====================================================================

@app.get("/api/health")
def health():
    return {"status": "ok", "platform": "PropSimulator Quantitative Terminal"}

@app.get("/api/files/trades")
def list_trade_files():
    files = []
    for ext in ["*.xlsx", "*.xls", "*.csv"]:
        for f in glob.glob(os.path.join(TRADES_DIR, ext)):
            size_kb = round(os.path.getsize(f) / 1024, 1)
            files.append({
                "filename": os.path.basename(f),
                "size_kb": size_kb,
                "is_excel": f.endswith((".xlsx", ".xls"))
            })
    return sorted(files, key=lambda x: x["filename"].lower())

@app.post("/api/files/upload")
async def upload_trade_file(file: UploadFile = File(...)):
    filename = file.filename
    clean_name = os.path.basename(filename)
    dest_path = os.path.join(TRADES_DIR, clean_name)
    with open(dest_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    size_kb = round(os.path.getsize(dest_path) / 1024, 1)
    return {"filename": clean_name, "size_kb": size_kb, "message": "Ficheiro enviado com sucesso."}

@app.get("/api/files/optimizations")
def list_optimization_runs():
    runs = []
    for item in os.listdir(BASE_DIR):
        p = os.path.join(BASE_DIR, item)
        if os.path.isdir(p) and ("optimization" in item.lower() or "opt" in item.lower() or "run" in item.lower()):
            passes_count = len([d for d in glob.glob(os.path.join(p, "*")) if os.path.isdir(d) and os.path.basename(d).isdigit()])
            runs.append({
                "folder_name": item,
                "passes_count": passes_count
            })
    return runs

# =====================================================================
# ROTAS DE REGRAS DE PROP TRADING
# =====================================================================

@app.get("/api/rules")
def get_all_rules():
    return list_rules()

@app.get("/api/rules/{rule_id}")
def get_single_rule(rule_id: str):
    try:
        return get_rule(rule_id)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))

class RuleSaveRequest(BaseModel):
    rule_id: str
    rule_data: Dict[str, Any]

@app.post("/api/rules")
def create_or_update_rule(req: RuleSaveRequest):
    saved_name = save_rule(req.rule_id, req.rule_data)
    return {"status": "saved", "filename": saved_name}

# =====================================================================
# ROTA PRINCIPAL: SIMULADOR DE AVALIAÇÃO & FUNDED
# =====================================================================

class SimulationRequest(BaseModel):
    trade_filename: str
    rule_id: Optional[str] = None
    custom_rule: Optional[Dict[str, Any]] = None
    iterations: Optional[int] = 1500

@app.post("/api/simulate")
def run_simulation(req: SimulationRequest):
    raw_rule_id = req.rule_id.strip() if req.rule_id else None
    raw_trade_filename = req.trade_filename.strip() if req.trade_filename else None

    # Validação e higienização contra Path Traversal
    if (
        not raw_trade_filename
        or os.path.basename(raw_trade_filename) != raw_trade_filename
        or ".." in raw_trade_filename
        or "/" in raw_trade_filename
        or "\\" in raw_trade_filename
        or os.path.isabs(raw_trade_filename)
    ):
        raise HTTPException(status_code=400, detail="Invalid filename format: directory traversal not allowed.")

    trade_path = os.path.abspath(os.path.join(TRADES_DIR, raw_trade_filename))
    if os.path.commonpath([TRADES_DIR, trade_path]) != TRADES_DIR:
        raise HTTPException(status_code=400, detail="Invalid filename format: directory traversal not allowed.")

    if raw_rule_id:
        if (
            os.path.basename(raw_rule_id) != raw_rule_id
            or ".." in raw_rule_id
            or "/" in raw_rule_id
            or "\\" in raw_rule_id
            or os.path.isabs(raw_rule_id)
        ):
            raise HTTPException(status_code=400, detail="Invalid filename format: directory traversal not allowed.")
        rule_file_name = raw_rule_id if raw_rule_id.endswith(".json") else f"{raw_rule_id}.json"
        rule_path = os.path.abspath(os.path.join(RULES_DIR, rule_file_name))
        if os.path.commonpath([RULES_DIR, rule_path]) != RULES_DIR:
            raise HTTPException(status_code=400, detail="Invalid filename format: directory traversal not allowed.")

    # 1. Carregar Regra Dinamicamente
    if req.custom_rule:
        rules = req.custom_rule
    elif raw_rule_id:
        rule_file_name = raw_rule_id if raw_rule_id.endswith(".json") else f"{raw_rule_id}.json"
        rule_path = os.path.join(RULES_DIR, rule_file_name)
        if not os.path.exists(rule_path):
            try:
                rules = get_rule(raw_rule_id)
            except Exception:
                raise HTTPException(status_code=404, detail=f"Regra '{req.rule_id}' não encontrada no diretório de regras ({rule_file_name}).")
        else:
            try:
                rules = get_rule(raw_rule_id)
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Erro ao ler regra '{req.rule_id}': {str(e)}")
    else:
        all_r = list_rules()
        if all_r:
            rules = all_r[0]["rule_data"]
        else:
            raise HTTPException(status_code=404, detail="Nenhuma regra configurada no diretório de regras.")

    # 2. Carregar Trades
    if not os.path.exists(trade_path):
        raise HTTPException(status_code=404, detail=f"Ficheiro de trades '{req.trade_filename}' não encontrado.")

    try:
        df = load_trade_data(trade_path)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Erro ao ler ficheiro de trades: {str(e)}")

    if len(df) < 5:
        raise HTTPException(status_code=400, detail="O histórico precisa conter pelo menos 5 trades.")

    iterations = max(300, min(req.iterations or 1500, 5000))

    # 3. Estatísticas Históricas e Microestrutura
    stats = calculate_microstructure_stats(df, rules)

    # 4. Teste de Permutação de Aronson
    pnl_series = df['Clean_Profit'].to_numpy(dtype=float)
    aronson = run_aronson_permutation_test(pnl_series, num_permutations=iterations)

    # 5. Suite de Reamostragem cTrader (4 Métodos)
    eval_rules = rules.get("eval", {})
    target_eval = float(eval_rules.get("profit_target") or 3000.0)
    buffer_eval = float(eval_rules.get("drawdown_buffer") or 2500.0)
    ctrader_suite = run_monte_carlo_resampling_suite(
        pnl_series, target=target_eval, buffer=buffer_eval, iterations=min(1200, iterations), block_size=4
    )

    # 6. Simulação Completa de Monte Carlo por Blocos Diários (Barreira Absorvente)
    mc_results = run_full_monte_carlo_simulation(df, rules, iterations=iterations)

    # 7. Fluxo de Caixa Cronológico Real (JJ Simon Framework)
    cashflow = simulate_chronological_timeline(df, rules, funded_risk_scale=1.0)

    # 8. Matriz de De-Risk (100%, 75%, 50%)
    derisk_matrix = build_derisk_matrix(df, rules, mc_results, stats)

    # 9. Calculadora de Dimensionamento de Metas JJ Simon
    ev_base = mc_results.get("expected_value_base", 0.0)
    cost_base = float(rules.get("challenge_fee") or 0.0) + float(rules.get("activation_fee") or 0.0)
    sizing_calculator = calculate_jj_simon_sizing(ev_base, cost_base)

    # 10. Vereditos Executivos Institucionais
    pass_rate = mc_results["pass_rate"]
    bullets = stats["effective_bullets"]
    worst_loss_to_buffer = stats["worst_loss_to_buffer"]
    t_score = stats["t_score"]
    aronson_p = aronson["p_value"]

    # Veredito EVAL CRUSHER
    eval_approved = bool(pass_rate >= 25.0 and ev_base > 0 and bullets >= 4.0)
    eval_status = "APROVADO" if eval_approved else ("ALERTA" if pass_rate >= 20.0 and ev_base > 0 else "REPROVADO")

    # Veredito FUNDED SURVIVOR
    funded_approved = bool(aronson_p < 0.05 and bullets >= 4.0 and worst_loss_to_buffer < 100.0 and cashflow["spend_multiplier"] >= 2.0)
    funded_status = "APROVADO" if funded_approved else ("ALERTA" if bullets >= 3.0 and worst_loss_to_buffer < 100.0 else "REPROVADO")

    return {
        "metadata": {
            "firm_name": rules.get("firm_name", "Prop Firm"),
            "account_size": float(rules.get("account_size") or 50000.0),
            "trailing_mode": eval_rules.get("trailing_mode", "intraday_peak").upper(),
            "trade_filename": req.trade_filename,
            "total_trades": len(df),
            "date_range": f"{df['Date_Str'].iloc[0]} até {df['Date_Str'].iloc[-1]}" if len(df) > 0 else ""
        },
        "verdicts": {
            "eval_crusher": {
                "status": eval_status,
                "approved": eval_approved,
                "message": f"Taxa de aprovação de {pass_rate:.1f}%, suporte de {bullets:.1f} balas e EV de +${ev_base:,.2f}."
                if eval_approved else f"Requer atenção no buffer (suporta {bullets:.1f} balas) ou taxa de aprovação ({pass_rate:.1f}%)."
            },
            "funded_survivor": {
                "status": funded_status,
                "approved": funded_approved,
                "message": f"P-valor Aronson de {aronson_p:.4f}, Spend Multiplier de {cashflow['spend_multiplier']:.2f}x e {bullets:.1f} balas."
                if funded_approved else f"Risco elevado na fase financiada. Pior perda consome {worst_loss_to_buffer:.1f}% do buffer."
            }
        },
        "stats": stats,
        "aronson": aronson,
        "ctrader_suite": ctrader_suite,
        "monte_carlo": mc_results,
        "cashflow": cashflow,
        "derisk_matrix": derisk_matrix,
        "sizing_calculator": sizing_calculator,
        "rules_snapshot": rules
    }

# =====================================================================
# ROTA DE ANÁLISE DE ESTABILIDADE DE PARÂMETROS (ANTI-OVERFITTING)
# =====================================================================

class StabilityRequest(BaseModel):
    run_folder: str
    target: Optional[float] = 3000.0
    buffer: Optional[float] = 2500.0

@app.post("/api/stability")
def run_stability_analysis(req: StabilityRequest):
    folder_path = os.path.join(BASE_DIR, req.run_folder)
    if not os.path.exists(folder_path):
        raise HTTPException(status_code=404, detail=f"Pasta de otimização '{req.run_folder}' não encontrada.")

    target = req.target or 3000.0
    buffer = req.buffer or 2500.0

    result = analyze_optimization_run(folder_path, target=target, buffer=buffer)
    if "error" in result and result.get("total_passes", 0) == 0:
        raise HTTPException(status_code=400, detail=result["error"])

    return result

# =====================================================================
# SERVIÇO DE FICHEIROS ESTÁTICOS FRONTEND
# =====================================================================

if os.path.exists(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
