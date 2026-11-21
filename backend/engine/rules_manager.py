import os
import json
import glob
from typing import Dict, Any, List

RULES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "rules"))

def ensure_rules_dir():
    if not os.path.exists(RULES_DIR):
        os.makedirs(RULES_DIR, exist_ok=True)

def list_rules() -> List[Dict[str, Any]]:
    ensure_rules_dir()
    files = glob.glob(os.path.join(RULES_DIR, "*.json"))
    rule_list = []
    for f in files:
        base_name = os.path.splitext(os.path.basename(f))[0]
        try:
            with open(f, "r", encoding="utf-8") as jf:
                data = json.load(jf)
            rule_list.append({
                "id": base_name,
                "filename": os.path.basename(f),
                "firm_name": data.get("firm_name", base_name),
                "account_size": data.get("account_size", 50000.0),
                "trailing_mode": data.get("eval", {}).get("trailing_mode", "intraday_peak"),
                "drawdown_buffer": data.get("eval", {}).get("drawdown_buffer", 2500.0),
                "profit_target": data.get("eval", {}).get("profit_target", 3000.0),
                "challenge_fee": data.get("challenge_fee", 0.0),
                "activation_fee": data.get("activation_fee", 0.0),
                "rule_data": data
            })
        except Exception as e:
            continue

    # Ordenar por nome da empresa
    return sorted(rule_list, key=lambda x: (x["firm_name"], x["account_size"]))

def get_rule(rule_id: str) -> Dict[str, Any]:
    ensure_rules_dir()
    path = os.path.join(RULES_DIR, f"{rule_id}.json")
    if not os.path.exists(path):
        # Tenta com o nome exato caso tenha vindo com .json
        path = os.path.join(RULES_DIR, rule_id)
        if not os.path.exists(path):
            raise FileNotFoundError(f"Regra '{rule_id}' não encontrada.")

    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def save_rule(rule_id: str, rule_data: dict) -> str:
    ensure_rules_dir()
    clean_id = rule_id.lower().replace(" ", "_").replace(".json", "")
    path = os.path.join(RULES_DIR, f"{clean_id}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(rule_data, f, indent=2, ensure_ascii=False)
    return f"{clean_id}.json"
