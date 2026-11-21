const BASE_URL = '/api';

export async function fetchTradeFiles() {
  const res = await fetch(`${BASE_URL}/files/trades`);
  if (!res.ok) throw new Error('Falha ao listar ficheiros de trades.');
  return res.json();
}

export async function uploadTradeFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${BASE_URL}/files/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Falha no upload do ficheiro de trades.');
  return res.json();
}

export async function fetchRules() {
  const res = await fetch(`${BASE_URL}/rules`);
  if (!res.ok) throw new Error('Falha ao listar regras de prop.');
  return res.json();
}

export async function saveRule(ruleId, ruleData) {
  const res = await fetch(`${BASE_URL}/rules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rule_id: ruleId, rule_data: ruleData }),
  });
  if (!res.ok) throw new Error('Falha ao salvar regra de prop.');
  return res.json();
}

export async function runSimulation(tradeFilename, ruleId = null, customRule = null, iterations = 1500) {
  const res = await fetch(`${BASE_URL}/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      trade_filename: tradeFilename,
      rule_id: ruleId,
      custom_rule: customRule,
      iterations: iterations,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Erro na simulação.' }));
    throw new Error(err.detail || 'Erro ao processar simulação.');
  }
  return res.json();
}

export async function fetchOptimizationRuns() {
  const res = await fetch(`${BASE_URL}/files/optimizations`);
  if (!res.ok) throw new Error('Falha ao listar pastas de otimização.');
  return res.json();
}

export async function runStabilityAnalysis(runFolder, target = 3000, buffer = 2500) {
  const res = await fetch(`${BASE_URL}/stability`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      run_folder: runFolder,
      target: target,
      buffer: buffer,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Erro na análise de estabilidade.' }));
    throw new Error(err.detail || 'Erro ao analisar estabilidade.');
  }
  return res.json();
}
