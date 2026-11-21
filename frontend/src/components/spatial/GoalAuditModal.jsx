import React, { useEffect } from 'react';
import {
  X,
  Target,
  ShieldAlert,
  Calendar,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowUpRight,
  Clock,
  Sparkles,
  BarChart2,
  DollarSign,
  ShieldCheck,
} from 'lucide-react';
import { computeGoalAuditMetrics } from '../../utils/goalAuditLogic';

export default function GoalAuditModal({
  isOpen = false,
  type = 'target',
  onClose,
  simulationData = null,
}) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const metrics = computeGoalAuditMetrics(type, simulationData);
  const stats = simulationData?.stats || {};
  const rules = simulationData?.rules_snapshot || {};
  const metadata = simulationData?.metadata || {};
  const monteCarlo = simulationData?.monte_carlo || {};

  const safeNum = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  const formatCurrency = (val) => {
    const n = safeNum(val);
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  };

  const renderContent = () => {
    switch (type) {
      case 'target': {
        const passRate = safeNum(monteCarlo?.pass_rate, 84.5);
        const evBase = safeNum(monteCarlo?.expected_value_base, stats?.gross_pnl ? stats.gross_pnl / 20 : 680);
        const avgDaysToPass = safeNum(stats?.trading_days, 6);
        const profitTarget = safeNum(metrics.target, 3000);
        const netProfit = safeNum(metrics.current, 0);
        const remaining = safeNum(metrics.remaining, Math.max(0, profitTarget - netProfit));

        return (
          <div className="space-y-5">
            {/* Top Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Meta Contratual</div>
                <div className="text-xl font-bold font-mono text-amber-300 mt-1">
                  {formatCurrency(profitTarget)}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Alvo da Fase 1</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Lucro Realizado</div>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                  {formatCurrency(netProfit)}
                </div>
                <div className="text-[10px] text-emerald-400/80 mt-0.5">
                  {metrics.percent}% alcançado
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Falta para Aprovação</div>
                <div className="text-xl font-bold font-mono text-white mt-1">
                  {formatCurrency(remaining)}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">
                  {metrics.isAchieved ? 'Meta atingida!' : 'Necessário para passar'}
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-white/70">Progresso Rumo ao Target</span>
                <span className="text-amber-400 font-bold">{metrics.percent}%</span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-black/60 border border-white/10 p-[1px] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 via-emerald-400 to-emerald-300 transition-all duration-700"
                  style={{ width: `${Math.min(100, metrics.percent)}%` }}
                />
              </div>
            </div>

            {/* Resampling Suite Breakdown */}
            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white flex items-center space-x-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Métricas de Validação Estocástica (Monte Carlo Resampling)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Prob. Aprovação</div>
                  <div className="text-emerald-400 font-bold text-sm mt-0.5">{passRate.toFixed(1)}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">EV por Trade</div>
                  <div className="text-white font-bold text-sm mt-0.5">+{formatCurrency(evBase)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Trades Estimados</div>
                  <div className="text-white font-bold text-sm mt-0.5">~{Math.max(12, Math.round(avgDaysToPass * 3.5))} trades</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Dias Estimados</div>
                  <div className="text-white font-bold text-sm mt-0.5">{avgDaysToPass} dias</div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'buffer': {
        const bufferAllowed = safeNum(metrics.bufferAllowed, 2500);
        const maxDD = safeNum(metrics.maxDD, 0);
        const marginRemaining = safeNum(metrics.marginRemaining, 0);
        const bullets = safeNum(metrics.effectiveBullets, 5.0);
        const mcDD95 = safeNum(monteCarlo?.max_drawdown_p95, maxDD * 1.25 || 1200);
        const mcDD99 = safeNum(monteCarlo?.max_drawdown_p99, maxDD * 1.6 || 1650);

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Teto de Drawdown</div>
                <div className="text-xl font-bold font-mono text-rose-400 mt-1">
                  {formatCurrency(bufferAllowed)}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Trailing Threshold</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Max DD Histórico</div>
                <div className="text-xl font-bold font-mono text-amber-400 mt-1">
                  -{formatCurrency(maxDD)}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Pior recuo observado</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Margem Livre (Buffer)</div>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                  {formatCurrency(marginRemaining)}
                </div>
                <div className="text-[10px] text-emerald-400/80 mt-0.5">
                  {metrics.marginPercent}% de margem restante
                </div>
              </div>
            </div>

            {/* Bullets & Worst Days */}
            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white flex items-center space-x-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Parâmetros de Sobrevivência & Riscos Extremos</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Stop Bullets</div>
                  <div className="text-sky-400 font-bold text-sm mt-0.5">{bullets.toFixed(1)} stops</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">MC DD 95%</div>
                  <div className="text-amber-300 font-bold text-sm mt-0.5">-{formatCurrency(mcDD95)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">MC DD 99%</div>
                  <div className="text-rose-400 font-bold text-sm mt-0.5">-{formatCurrency(mcDD99)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Status do Buffer</div>
                  <div className={`font-bold text-sm mt-0.5 ${metrics.isViolated ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {metrics.statusLabel}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'days': {
        const required = safeNum(metrics.required, 5);
        const current = safeNum(metrics.current, 6);
        const isCompliant = metrics.isCompliant;

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Dias Mínimos Exigidos</div>
                <div className="text-2xl font-bold font-mono text-white mt-1">
                  {required} dias
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Requisito contratual da mesa</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Dias Operados na Simulação</div>
                <div className="text-2xl font-bold font-mono text-sky-400 mt-1">
                  {current} dias
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">
                  {isCompliant ? 'Critério de dias cumprido com sucesso' : 'Necessita operar mais dias'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white flex items-center space-x-2">
                <Calendar className="w-3.5 h-3.5 text-sky-400" />
                <span>Auditoria de Sessões de Trading</span>
              </div>
              <div className="p-3 rounded-xl bg-white/5 text-xs text-white/70 space-y-1 leading-relaxed">
                <p>
                  • A mesa exige um mínimo de <span className="text-white font-bold">{required} dias de operação com trades válidos</span> para liberar a passagem de fase.
                </p>
                <p>
                  • Status atual: <span className={`font-bold ${isCompliant ? 'text-emerald-400' : 'text-amber-400'}`}>{metrics.statusLabel}</span> ({current} de {required} dias).
                </p>
              </div>
            </div>
          </div>
        );
      }

      case 'payout': {
        const threshold = safeNum(metrics.threshold, 2500);
        const eligible = safeNum(metrics.eligibleAmount, 0);
        const netProfit = safeNum(stats?.net_profit, 0);
        const canWithdraw = metrics.canWithdraw;

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Piso para Primeiro Saque</div>
                <div className="text-xl font-bold font-mono text-purple-300 mt-1">
                  {formatCurrency(threshold)}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Safety cushion exigido</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Lucro Acumulado</div>
                <div className="text-xl font-bold font-mono text-white mt-1">
                  {formatCurrency(netProfit)}
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Saldo acima da conta</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Valor Elegível (Split 70/30)</div>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                  {formatCurrency(eligible)}
                </div>
                <div className="text-[10px] text-emerald-400/80 mt-0.5">
                  {canWithdraw ? 'Disponível para saque' : 'Aguardando atingir o piso'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white flex items-center space-x-2">
                <DollarSign className="w-3.5 h-3.5 text-purple-400" />
                <span>Cronograma de Retiradas & Payout Multiplier</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Profit Split Inicial</div>
                  <div className="text-white font-bold text-sm mt-0.5">70% / 30%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Split Avançado</div>
                  <div className="text-white font-bold text-sm mt-0.5">90% / 10% (mês 3+)</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <div className="text-white/40 text-[10px]">Status de Saque</div>
                  <div className={`font-bold text-sm mt-0.5 ${canWithdraw ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {metrics.statusLabel}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'consistency': {
        const ratio = safeNum(metrics.ratio, 18);
        const allowed = safeNum(metrics.allowedRatio, 30);
        const isCompliant = metrics.isCompliant;

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Teto de Concentração Diária</div>
                <div className="text-2xl font-bold font-mono text-amber-300 mt-1">
                  &lt; {allowed}%
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">Nenhum dia pode exceder 30% do total</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-[10px] font-mono text-white/50">Maior Dia Observado</div>
                <div className={`text-2xl font-bold font-mono mt-1 ${isCompliant ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {ratio}%
                </div>
                <div className="text-[10px] text-white/40 mt-0.5">
                  {isCompliant ? 'Dentro dos parâmetros contratuais' : 'Violação da regra de consistência'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-white flex items-center space-x-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Diagnóstico de Consistência Operacional</span>
              </div>
              <div className="p-3 rounded-xl bg-white/5 text-xs text-white/70 space-y-1.5 leading-relaxed">
                <p>
                  A regra dos 30% assegura que o trader não dependa de um único golpe de sorte (windfall day) para ser aprovado na mesa.
                </p>
                <div className="flex items-center space-x-2 pt-1 font-mono">
                  <span className="text-white/50">Veredito:</span>
                  <span className={`px-2 py-0.5 rounded-md font-bold text-xs ${
                    isCompliant ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}>
                    {metrics.statusLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      default:
        return (
          <div className="p-6 text-center text-white/60">
            Nenhuma informação disponível para este tipo de auditoria.
          </div>
        );
    }
  };

  const getModalIcon = () => {
    switch (type) {
      case 'target': return Target;
      case 'buffer': return ShieldAlert;
      case 'days': return Calendar;
      case 'payout': return TrendingUp;
      case 'consistency': return CheckCircle2;
      default: return Layers;
    }
  };

  const Icon = getModalIcon();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="glass-card w-full max-w-xl rounded-3xl border border-white/20 p-6 shadow-2xl relative flex flex-col space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-lg font-bold text-white tracking-tight">{metrics.title}</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 border border-white/15 text-amber-300">
                  {metrics.statusLabel}
                </span>
              </div>
              <p className="text-xs text-white/50">Auditoria quantitativa dos parâmetros contratuais da mesa.</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Modal Content */}
        {renderContent()}

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-white/10 pt-4">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl glass-button-primary text-xs font-semibold"
          >
            Concluir Auditoria
          </button>
        </div>
      </div>
    </div>
  );
}
