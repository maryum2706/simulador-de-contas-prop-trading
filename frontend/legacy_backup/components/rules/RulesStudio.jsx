import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { ShieldCheck, Save, Code, CheckCircle, Sliders, AlertCircle } from 'lucide-react';
import { saveRule } from '../../services/api';

export default function RulesStudio({ existingRules, onRuleSaved }) {
  const { isDark } = useTheme();

  // Template inicial
  const [firmName, setFirmName] = useState('Apex Trader Funding');
  const [accountSize, setAccountSize] = useState(50000);
  const [challengeFee, setChallengeFee] = useState(35.0);
  const [activationFee, setActivationFee] = useState(140.0);

  // Eval
  const [evalTarget, setEvalTarget] = useState(3000);
  const [evalBuffer, setEvalBuffer] = useState(2500);
  const [evalTrailing, setEvalTrailing] = useState('intraday_peak');
  const [evalDll, setEvalDll] = useState('');
  const [evalConsistency, setEvalConsistency] = useState('');

  // Funded
  const [fundedBuffer, setFundedBuffer] = useState(2500);
  const [fundedTrailing, setFundedTrailing] = useState('intraday_peak');
  const [trailLockAt, setTrailLockAt] = useState(50100);
  const [payoutThreshold, setPayoutThreshold] = useState(2600);
  const [minPayout, setMinPayout] = useState(500);
  const [maxPayout, setMaxPayout] = useState(2000);
  const [profitSplit, setProfitSplit] = useState(1.0);
  const [maxCycles, setMaxCycles] = useState(5);

  const [ruleId, setRuleId] = useState('apex_50k_custom');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Carregar preset ao selecionar
  const handleSelectPreset = (e) => {
    const selected = existingRules.find(r => r.id === e.target.value);
    if (selected && selected.rule_data) {
      const d = selected.rule_data;
      setFirmName(d.firm_name || '');
      setAccountSize(d.account_size || 50000);
      setChallengeFee(d.challenge_fee || 0);
      setActivationFee(d.activation_fee || 0);

      const ev = d.eval || {};
      setEvalTarget(ev.profit_target || 3000);
      setEvalBuffer(ev.drawdown_buffer || 2500);
      setEvalTrailing(ev.trailing_mode || 'intraday_peak');
      setEvalDll(ev.daily_loss_limit !== null && ev.daily_loss_limit !== undefined ? ev.daily_loss_limit : '');
      setEvalConsistency(ev.consistency_rule !== null && ev.consistency_rule !== undefined ? ev.consistency_rule : '');

      const fd = d.funded || {};
      setFundedBuffer(fd.drawdown_buffer || 2500);
      setFundedTrailing(fd.trailing_mode || 'intraday_peak');
      setTrailLockAt(fd.trail_lock_at || (d.account_size + 100));
      setPayoutThreshold(fd.payout_threshold || 2600);
      setMinPayout(fd.min_payout || 500);
      setMaxPayout(fd.max_payout || 2000);
      setProfitSplit(fd.profit_split || 1.0);
      setMaxCycles(fd.max_cycles || 5);

      setRuleId(`${selected.id}_edit`);
    }
  };

  const compiledJson = {
    firm_name: firmName,
    account_size: Number(accountSize),
    challenge_fee: Number(challengeFee),
    activation_fee: Number(activationFee),
    eval: {
      profit_target: evalTarget ? Number(evalTarget) : null,
      drawdown_buffer: Number(evalBuffer),
      trailing_mode: evalTrailing,
      daily_loss_limit: evalDll ? Number(evalDll) : null,
      consistency_rule: evalConsistency ? Number(evalConsistency) : null,
      min_trading_days: 7
    },
    funded: {
      drawdown_buffer: Number(fundedBuffer),
      trailing_mode: fundedTrailing,
      trail_lock_at: trailLockAt ? Number(trailLockAt) : null,
      payout_threshold: Number(payoutThreshold),
      min_payout: Number(minPayout),
      max_payout: Number(maxPayout),
      profit_split: Number(profitSplit),
      max_cycles: Number(maxCycles)
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!ruleId) return;
    setIsSaving(true);
    try {
      await saveRule(ruleId, compiledJson);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      if (onRuleSaved) onRuleSaved();
    } catch (err) {
      alert('Erro ao salvar regra: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Formulário Visual */}
      <div className={`lg:col-span-7 p-6 rounded-2xl border transition-all duration-300 shadow-sm ${
        isDark ? 'bg-[#0D111D]/80 border-white/[0.08]' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className={`text-sm font-bold font-sans flex items-center space-x-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Configurador de Regras Contratuais</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              Defina os limites de drawdown, metas e saques da mesa proprietária
            </p>
          </div>

          {/* Carregar Preset */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-mono text-slate-400">Modelo:</span>
            <select
              onChange={handleSelectPreset}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none ${
                isDark ? 'bg-black/40 border-white/[0.1] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <option value="">Selecionar Modelo Existente...</option>
              {existingRules.map(r => (
                <option key={r.id} value={r.id}>{r.firm_name} (${r.account_size.toLocaleString()})</option>
              ))}
            </select>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Seção 1: Dados Gerais da Conta */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-400 mb-3 flex items-center space-x-1.5">
              <span>[1] Dados Gerais & Custos</span>
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Nome da Mesa</label>
                <input
                  type="text"
                  value={firmName}
                  onChange={(e) => setFirmName(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Tamanho da Conta ($)</label>
                <input
                  type="number"
                  value={accountSize}
                  onChange={(e) => setAccountSize(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Taxa de Avaliação ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={challengeFee}
                  onChange={(e) => setChallengeFee(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Taxa de Ativação ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={activationFee}
                  onChange={(e) => setActivationFee(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Seção 2: Fase de Avaliação (Eval) */}
          <div className="pt-3 border-t border-white/[0.06]">
            <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-400 mb-3">
              [2] Regras da Avaliação (Challenge Phase)
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Meta de Lucro ($)</label>
                <input
                  type="number"
                  value={evalTarget}
                  onChange={(e) => setEvalTarget(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Buffer de Drawdown ($)</label>
                <input
                  type="number"
                  value={evalBuffer}
                  onChange={(e) => setEvalBuffer(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Tipo de Trailing</label>
                <select
                  value={evalTrailing}
                  onChange={(e) => setEvalTrailing(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="intraday_peak">Intraday Peak (Pico Máx)</option>
                  <option value="eod">EOD (Fechamento do Dia)</option>
                  <option value="static">Estático (Fixo)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Daily Loss Limit ($)</label>
                <input
                  type="number"
                  placeholder="Vazio = Sem DLL"
                  value={evalDll}
                  onChange={(e) => setEvalDll(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Seção 3: Fase Financiada (Funded / PA) */}
          <div className="pt-3 border-t border-white/[0.06]">
            <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-400 mb-3">
              [3] Regras da Conta Financiada (PA / Live)
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Travar Trailing Em ($)</label>
                <input
                  type="number"
                  value={trailLockAt}
                  onChange={(e) => setTrailLockAt(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Gatilho de Saque ($)</label>
                <input
                  type="number"
                  value={payoutThreshold}
                  onChange={(e) => setPayoutThreshold(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Saque Mínimo ($)</label>
                <input
                  type="number"
                  value={minPayout}
                  onChange={(e) => setMinPayout(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-slate-400 block mb-1">Saque Máximo ($)</label>
                <input
                  type="number"
                  value={maxPayout}
                  onChange={(e) => setMaxPayout(e.target.value)}
                  className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                    isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Identificador e Ação */}
          <div className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 max-w-xs">
              <label className="text-[11px] font-mono text-slate-400 block mb-1">Identificador do Ficheiro (.json)</label>
              <input
                type="text"
                value={ruleId}
                onChange={(e) => setRuleId(e.target.value)}
                className={`w-full px-2.5 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                  isDark ? 'bg-black/30 border-white/[0.08] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className={`px-6 py-2.5 rounded-xl font-mono text-xs font-bold tracking-wide uppercase transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg ${
                saveSuccess
                  ? 'bg-emerald-500 text-black'
                  : isDark
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20 active:scale-95'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 active:scale-95'
              }`}
            >
              {saveSuccess ? (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Regra Salva!</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? 'Salvando...' : 'Salvar Regra (.json)'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Visualizador do JSON em Tempo Real */}
      <div className={`lg:col-span-5 p-6 rounded-2xl border transition-all duration-300 shadow-sm flex flex-col ${
        isDark ? 'bg-[#0D111D]/80 border-white/[0.08]' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-400 flex items-center space-x-1.5">
            <Code className="w-3.5 h-3.5 text-cyan-400" />
            <span>JSON Contratual Compilado</span>
          </h4>
          <span className="text-[10px] font-mono text-slate-400">rules/{ruleId}.json</span>
        </div>

        <pre className={`p-4 rounded-xl border text-[11px] font-mono overflow-auto flex-1 leading-relaxed ${
          isDark ? 'bg-black/50 border-white/[0.06] text-cyan-300' : 'bg-slate-900 text-cyan-300'
        }`}>
          {JSON.stringify(compiledJson, null, 2)}
        </pre>
      </div>
    </div>
  );
}
