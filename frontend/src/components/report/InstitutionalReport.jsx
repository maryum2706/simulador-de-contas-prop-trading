import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Printer, Download, ShieldCheck, CheckCircle2, AlertTriangle, XCircle, TrendingUp, Cpu, Flame, Target } from 'lucide-react';

export default function InstitutionalReport({ simulationData }) {
  const { isDark } = useTheme();

  if (!simulationData) {
    return (
      <div className={`p-12 text-center rounded-2xl border font-mono ${
        isDark ? 'bg-[#0D111D]/80 border-white/[0.08] text-slate-400' : 'bg-white border-slate-200 text-slate-500'
      }`}>
        <p className="text-sm">Nenhuma simulação foi executada ainda.</p>
        <p className="text-xs text-slate-500 mt-1">Execute uma simulação no módulo principal para gerar o dossier formal.</p>
      </div>
    );
  }

  const { metadata, verdicts, stats, aronson, ctrader_suite, monte_carlo, cashflow, derisk_matrix, sizing_calculator } = simulationData;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Botões de Ação Superior (não impressos) */}
      <div className="flex items-center justify-between no-print">
        <div className="text-xs font-mono text-slate-400">
          Dossier formatado para exportação em PDF de alta resolução (A4 / Retrato)
        </div>
        <button
          onClick={handlePrint}
          className={`px-5 py-2.5 rounded-xl font-mono text-xs font-bold tracking-wide uppercase transition-all duration-200 flex items-center space-x-2 shadow-lg ${
            isDark 
              ? 'bg-cyan-500 hover:bg-cyan-400 text-black shadow-cyan-500/20 active:scale-95' 
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20 active:scale-95'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>Exportar Relatório Institucional (PDF)</span>
        </button>
      </div>

      {/* Relatório Impresso / Na Tela */}
      <div className={`p-8 md:p-12 rounded-2xl border transition-all duration-300 shadow-sm print:shadow-none print:border-none print:p-0 ${
        isDark ? 'bg-[#0D111D] border-white/[0.08] text-slate-200' : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Cabeçalho do Dossier */}
        <div className="border-b pb-6 mb-8 border-current/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 mb-1">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-500">
                AUDITORIA QUANTITATIVA INDIVIDUAL
              </span>
              <span className="text-slate-400">|</span>
              <span className="font-mono text-xs text-slate-400">PROP DESK RESEARCH</span>
            </div>
            <h1 className="text-2xl font-bold font-sans tracking-tight">
              Relatório de Validação & Stress Test de Estratégia
            </h1>
            <p className="text-xs font-mono text-slate-400 mt-1">
              Simulador Monte Carlo com Barreiras Absorventes e Testes de Permutação
            </p>
          </div>

          <div className="text-right font-mono text-xs space-y-1">
            <div><span className="text-slate-400">Data do Relatório:</span> {new Date().toLocaleDateString('pt-PT')}</div>
            <div><span className="text-slate-400">Mesa Avaliada:</span> <strong className="text-cyan-400">{metadata.firm_name}</strong></div>
            <div><span className="text-slate-400">Conta:</span> ${metadata.account_size.toLocaleString()} ({metadata.trailing_mode})</div>
            <div><span className="text-slate-400">Amostra:</span> {metadata.total_trades} trades ({metadata.date_range})</div>
          </div>
        </div>

        {/* 1. Veredito Executivo */}
        <div className="mb-8">
          <h2 className="text-xs font-mono uppercase tracking-wider font-bold mb-3 opacity-75">
            [1] Resumo Executivo & Veredito Institucional
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
            <div className={`p-4 rounded-xl border ${
              verdicts.eval_crusher.status === 'APROVADO'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            }`}>
              <div className="font-bold flex items-center justify-between">
                <span>EVAL CRUSHER (FASE AVALIAÇÃO):</span>
                <span className="border border-current px-2 py-0.5 rounded">{verdicts.eval_crusher.status}</span>
              </div>
              <p className="mt-2 opacity-90 leading-relaxed">{verdicts.eval_crusher.message}</p>
            </div>

            <div className={`p-4 rounded-xl border ${
              verdicts.funded_survivor.status === 'APROVADO'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : (verdicts.funded_survivor.status === 'ALERTA' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400')
            }`}>
              <div className="font-bold flex items-center justify-between">
                <span>FUNDED SURVIVOR (FASE FINANCIADA):</span>
                <span className="border border-current px-2 py-0.5 rounded">{verdicts.funded_survivor.status}</span>
              </div>
              <p className="mt-2 opacity-90 leading-relaxed">{verdicts.funded_survivor.message}</p>
            </div>
          </div>
        </div>

        {/* 2. Microestrutura e Estatísticas Históricas */}
        <div className="mb-8">
          <h2 className="text-xs font-mono uppercase tracking-wider font-bold mb-3 opacity-75">
            [2] Estatísticas Históricas de Microestrutura (Base Challenge)
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
            <div className="p-3 rounded-lg border border-current/15">
              <span className="opacity-60 block">Taxa de Acerto (Win Rate)</span>
              <strong className={`text-base ${isDark ? 'text-cyan-400' : 'text-blue-700'}`}>{stats.win_rate}%</strong>
              <div className="text-[10px] opacity-70 mt-0.5">{stats.win_count}W / {stats.loss_count}L</div>
            </div>
            <div className="p-3 rounded-lg border border-current/15">
              <span className="opacity-60 block">Fator de Lucro (PF)</span>
              <strong className={`text-base ${isDark ? 'text-cyan-400' : 'text-blue-700'}`}>{stats.profit_factor}</strong>
              <div className="text-[10px] opacity-70 mt-0.5">Payoff: {stats.payoff_ratio}x</div>
            </div>
            <div className="p-3 rounded-lg border border-current/15">
              <span className="opacity-60 block">Sharpe Anualizado</span>
              <strong className={`text-base ${isDark ? 'text-cyan-400' : 'text-blue-700'}`}>{stats.sharpe_annualized}</strong>
              <div className="text-[10px] opacity-70 mt-0.5">t-score: {stats.t_score}</div>
            </div>
            <div className="p-3 rounded-lg border border-current/15">
              <span className="opacity-60 block">Max Drawdown Histórico</span>
              <strong className={`text-base ${isDark ? 'text-rose-400' : 'text-rose-700'}`}>${stats.hist_max_dd.toLocaleString()}</strong>
              <div className="text-[10px] opacity-70 mt-0.5">Duração: {stats.hist_max_ddd_trades} trades</div>
            </div>
          </div>
        </div>

        {/* 3. Diagnóstico Monte Carlo & Anti-Overfitting */}
        <div className="mb-8">
          <h2 className="text-xs font-mono uppercase tracking-wider font-bold mb-3 opacity-75">
            [3] Diagnóstico Estatístico de Monte Carlo & Teste Aronson
          </h2>
          <div className="p-4 rounded-xl border border-current/15 font-mono text-xs space-y-2">
            <div className="flex justify-between border-b border-current/10 pb-1.5">
              <span className="opacity-70">Taxa de Aprovação Monte Carlo (Pass Rate):</span>
              <strong className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>{monte_carlo.pass_rate}% (Alvo ≥ 25%)</strong>
            </div>
            <div className="flex justify-between border-b border-current/10 pb-1.5">
              <span className="opacity-70">P-Valor de Permutação (Aronson vs Ruído):</span>
              <strong className={aronson.p_value < 0.05 ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : (isDark ? 'text-rose-400' : 'text-rose-700')}>
                p = {aronson.p_value} ({aronson.label})
              </strong>
            </div>
            <div className="flex justify-between border-b border-current/10 pb-1.5">
              <span className="opacity-70">Monte Carlo Max Drawdown (95% Confiança):</span>
              <strong className={isDark ? 'text-rose-400' : 'text-rose-700'}>${monte_carlo.mc_dd_95.toLocaleString()}</strong>
            </div>
            <div className="flex justify-between border-b border-current/10 pb-1.5">
              <span className="opacity-70">Valor Esperado Líquido (EV) por Tentativa:</span>
              <strong className={monte_carlo.expected_value_base > 0 ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : (isDark ? 'text-rose-400' : 'text-rose-700')}>
                ${monte_carlo.expected_value_base.toLocaleString()} / tentativa
              </strong>
            </div>
            <div className="flex justify-between pt-0.5">
              <span className="opacity-70">Spend Multiplier (JJ Simon Metric):</span>
              <strong className={isDark ? 'text-cyan-400' : 'text-blue-700'}>{cashflow.spend_multiplier}x retorno sobre taxas</strong>
            </div>
          </div>
        </div>

        {/* 4. Matriz de De-Risk na Fase Financiada */}
        <div className="mb-8 page-break">
          <h2 className="text-xs font-mono uppercase tracking-wider font-bold mb-3 opacity-75">
            [4] Matriz de Sobrevivência na Fase Financiada (De-Risk Framework)
          </h2>
          <table className="w-full text-xs font-mono text-left border border-current/15 rounded-lg overflow-hidden">
            <thead className="bg-current/5 border-b border-current/15">
              <tr>
                <th className="p-2.5">Cenário</th>
                <th className="p-2.5 text-right">Perda Média</th>
                <th className="p-2.5 text-right">Balas Buffer</th>
                <th className="p-2.5 text-right">Média Saques</th>
                <th className="p-2.5 text-right">Spend Mult.</th>
                <th className="p-2.5 text-right">EV Líquido</th>
                <th className="p-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/10">
              {derisk_matrix.map(row => (
                <tr key={row.name}>
                  <td className="p-2.5 font-bold">{row.name}</td>
                  <td className="p-2.5 text-right text-rose-400">-${row.avg_loss}</td>
                  <td className="p-2.5 text-right">{row.bullets}</td>
                  <td className="p-2.5 text-right">{row.avg_cycles}</td>
                  <td className="p-2.5 text-right">{row.spend_multiplier}x</td>
                  <td className="p-2.5 text-right font-bold">${row.ev.toLocaleString()}</td>
                  <td className="p-2.5 text-center font-bold">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 5. Dimensionamento de Metas (Esteira JJ Simon) */}
        <div>
          <h2 className="text-xs font-mono uppercase tracking-wider font-bold mb-3 opacity-75">
            [5] Dimensionamento de Metas & Alocação de Capital (JJ Simon Sizing)
          </h2>
          <table className="w-full text-xs font-mono text-left border border-current/15 rounded-lg overflow-hidden">
            <thead className="bg-current/5 border-b border-current/15">
              <tr>
                <th className="p-2.5">Meta Mensal Líquida</th>
                <th className="p-2.5 text-right">Contas em Paralelo</th>
                <th className="p-2.5 text-right">Orçamento Mensal de Taxas</th>
                <th className="p-2.5 text-center">Viabilidade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/10">
              {sizing_calculator.map(row => (
                <tr key={row.monthly_target}>
                  <td className="p-2.5 font-bold">${row.monthly_target.toLocaleString()} / mês</td>
                  <td className="p-2.5 text-right">{row.parallel_accounts} contas</td>
                  <td className="p-2.5 text-right font-bold text-amber-400">${row.budget_needed.toLocaleString()} / mês</td>
                  <td className="p-2.5 text-center font-bold text-emerald-400">
                    {row.is_viable ? 'VIÁVEL' : 'INVIÁVEL'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Rodapé de Assinatura e Auditoria */}
        <div className="mt-12 pt-6 border-t border-current/15 flex justify-between items-center text-[10px] font-mono opacity-60">
          <div>Autenticação do Algoritmo: NumPy / Pandas Simulation Engine v2.0</div>
          <div>Auditoria Formal de Risco Quantitativo · Prop Trading Simulator</div>
        </div>
      </div>
    </div>
  );
}
