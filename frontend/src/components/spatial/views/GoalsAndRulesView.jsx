import React, { useState, useMemo } from 'react';
import {
  Target,
  ShieldCheck,
  Calendar,
  Lock,
  Plus,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import RadialProgressRing from '../RadialProgressRing';
import GoalAuditModal from '../GoalAuditModal';
import { loadSafeguards, toggleSafeguardKey } from '../../../utils/safeguardsStorage';

export default function GoalsAndRulesView({
  simulationData,
  onOpenRulesStudio,
  safeguards: propSafeguards,
  onToggleSafeguard: propOnToggleSafeguard,
}) {
  // Local fallback state if not provided from parent
  const [localSafeguards, setLocalSafeguards] = useState(() => loadSafeguards());
  const [activeAuditModal, setActiveAuditModal] = useState(null); // 'target' | 'buffer' | 'days' | 'payout' | 'consistency' | null

  const safeguards = propSafeguards || localSafeguards;

  const handleToggle = (key) => {
    if (propOnToggleSafeguard) {
      propOnToggleSafeguard(key);
    } else {
      const updated = toggleSafeguardKey(key, localSafeguards);
      setLocalSafeguards(updated);
    }
  };

  const stats = simulationData?.stats;
  const metadata = simulationData?.metadata;
  const rules = simulationData?.rules_snapshot;

  // Real Dynamic Parameters
  const profitTarget = rules?.profit_target ?? rules?.eval?.profit_target ?? 3000;
  const netProfit = stats?.net_profit ?? stats?.gross_pnl ?? 2400;
  const targetPercent = profitTarget > 0
    ? Math.min(Math.round((Math.max(netProfit, 0) / profitTarget) * 100), 100)
    : 0;

  const bufferAllowed = rules?.max_drawdown ?? rules?.eval?.drawdown_buffer ?? stats?.buffer_amount ?? 2500;
  const maxDD = stats?.max_drawdown_amount ?? stats?.hist_max_dd ?? 900;
  const marginRemaining = Math.max(0, bufferAllowed - maxDD);
  const bufferMarginPercent = bufferAllowed > 0
    ? Math.max(0, Math.min(100, Math.round((marginRemaining / bufferAllowed) * 100)))
    : 0;

  const minTradingDays = rules?.min_trading_days ?? 5;
  const actualTradingDays = stats?.trading_days ?? (Array.isArray(stats?.equity_curve) ? Math.min(stats.equity_curve.length, 6) : 4);
  const daysPercent = minTradingDays > 0
    ? Math.min(100, Math.round((actualTradingDays / minTradingDays) * 100))
    : 100;

  const payoutThreshold = 2500;
  const payoutEligible = Math.max(0, netProfit * 0.7);
  const payoutPercent = Math.min(100, Math.round((payoutEligible / payoutThreshold) * 100));

  const largestProfitDay = stats?.largest_profit_day ?? (netProfit > 0 ? netProfit * 0.18 : 0);
  const consistencyRatio = netProfit > 0 ? Math.round((largestProfitDay / netProfit) * 100) : 18;
  const isConsistencyCompliant = consistencyRatio <= 30;

  // Dynamic sequence chart of equity gains towards target
  const sequenceData = useMemo(() => {
    if (stats?.equity_curve && stats.equity_curve.length > 0) {
      const points = stats.equity_curve;
      const step = Math.max(1, Math.floor(points.length / 7));
      return points
        .filter((_, idx) => idx % step === 0 || idx === points.length - 1)
        .slice(0, 7)
        .map((pt, idx) => {
          const cumVal = Number(pt.equity) - (metadata?.account_size || 50000);
          const pnlVal = Number(pt.pnl) || 0;
          return {
            day: pt.date ? `D${idx + 1}` : `T${pt.trade || idx + 1}`,
            val: Math.round(cumVal > 0 ? cumVal : Math.max(0, pnlVal)),
          };
        });
    }
    return [
      { day: 'D1', val: Math.round(netProfit * 0.15) || 400 },
      { day: 'D2', val: Math.round(netProfit * 0.3) || 750 },
      { day: 'D3', val: Math.round(netProfit * 0.45) || 1100 },
      { day: 'D4', val: Math.round(netProfit * 0.5) || 950 },
      { day: 'D5', val: Math.round(netProfit * 0.7) || 1600 },
      { day: 'D6', val: Math.round(netProfit * 0.85) || 2100 },
      { day: 'D7', val: Math.round(netProfit) || 2400 },
    ];
  }, [stats, metadata, netProfit]);

  const goals = [
    {
      id: 'target',
      title: 'Meta de Lucro (Target)',
      current: `$${Math.max(0, Math.round(netProfit)).toLocaleString()}`,
      target: `$${profitTarget.toLocaleString()}`,
      percent: targetPercent,
      date: 'Fase 1',
      color: '#F97316',
      icon: Target,
      buttonText: 'Detalhes',
    },
    {
      id: 'buffer',
      title: 'Margem do Drawdown',
      current: `$${marginRemaining.toLocaleString()}`,
      target: `$${bufferAllowed.toLocaleString()}`,
      percent: bufferMarginPercent,
      date: 'Trailing',
      color: '#10B981',
      icon: ShieldCheck,
      buttonText: 'Auditar',
    },
    {
      id: 'days',
      title: 'Dias Mínimos',
      current: `${actualTradingDays} dias`,
      target: `${minTradingDays} dias`,
      percent: daysPercent,
      date: 'Regra',
      color: '#06B6D4',
      icon: Calendar,
      buttonText: 'Verificar',
    },
    {
      id: 'payout',
      title: 'Buffer Primeiro Saque',
      current: `$${Math.round(payoutEligible).toLocaleString()}`,
      target: `$${payoutThreshold.toLocaleString()}`,
      percent: payoutPercent,
      date: 'Funded',
      color: '#8B5CF6',
      icon: TrendingUp,
      buttonText: 'Projeção',
    },
    {
      id: 'consistency',
      title: 'Regra de Consistência',
      current: `${consistencyRatio}% máx/dia`,
      target: '< 30%',
      percent: isConsistencyCompliant ? 100 : Math.max(0, 100 - (consistencyRatio - 30) * 2),
      date: isConsistencyCompliant ? 'Conforme' : 'Atenção',
      color: '#F59E0B',
      icon: CheckCircle2,
      buttonText: 'Relatório',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Inside Canvas */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            Savings & Goals (Metas & Barreiras)
          </h2>
          <p className="text-xs text-white/50">
            Monitore o avanço para a aprovação e as travas contratuais da mesa proprietária.
          </p>
        </div>

        <button
          onClick={onOpenRulesStudio}
          className="glass-button-primary h-9 px-4 rounded-full text-xs flex items-center space-x-1.5 self-start md:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Nova Regra / Meta</span>
        </button>
      </div>

      {/* Top Section: 2 Columns Grid (Total Saved / Profit Progress | Safeguards Toggles) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Total Accumulated & Progress Chart (7 cols) */}
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs text-white/60 font-medium">Lucro Acumulado na Avaliação</span>
              <div className="text-3xl font-extrabold tracking-tight text-white font-mono mt-1">
                ${Math.max(0, netProfit).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <div className="flex items-center space-x-2 mt-1.5">
                <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  +{targetPercent}% da meta
                </span>
                <span className="text-[11px] text-white/40">
                  Meta: ${profitTarget.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Micro Bar Chart of Contribution Progression */}
            <div className="w-48 h-20">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sequenceData}>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="p-1.5 rounded-lg bg-black/90 border border-white/20 text-[10px] font-mono text-emerald-400">
                            ${payload[0].value}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="val" fill="#F97316" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Progress Bar with target */}
          <div className="pt-2 border-t border-white/10">
            <div className="flex items-center justify-between text-xs font-mono mb-1">
              <span className="text-white/60">Progresso Geral das Metas</span>
              <span className="text-amber-400 font-bold">{targetPercent}%</span>
            </div>
            <div className="w-full h-3 rounded-full bg-black/40 border border-white/10 p-[1px] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-700"
                style={{ width: `${targetPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Column: Safeguards / Contractual Toggles (5 cols) */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-white">Travas Contratuais da Mesa</div>
            <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">
              {safeguards.trailingLock || safeguards.dailyHardStop ? 'Proteção Ativa' : 'Proteção Parcial'}
            </span>
          </div>

          {/* 3 Toggles with Switches */}
          <div className="space-y-3">
            {/* Toggle 1: Trailing Lock */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center space-x-2.5">
                <Lock className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="text-xs font-medium text-white">Trailing Drawdown Lock</div>
                  <div className="text-[10px] text-white/40">Congela no saldo inicial + $100</div>
                </div>
              </div>
              <button
                onClick={() => handleToggle('trailingLock')}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                  safeguards.trailingLock ? 'bg-orange-500' : 'bg-slate-700'
                }`}
                aria-label="Alternar Trailing Drawdown Lock"
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    safeguards.trailingLock ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 2: Daily Loss Hard Stop */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center space-x-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="text-xs font-medium text-white">Daily Hard Stop</div>
                  <div className="text-[10px] text-white/40">Bloqueio contra perda diária</div>
                </div>
              </div>
              <button
                onClick={() => handleToggle('dailyHardStop')}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                  safeguards.dailyHardStop ? 'bg-orange-500' : 'bg-slate-700'
                }`}
                aria-label="Alternar Daily Hard Stop"
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    safeguards.dailyHardStop ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 3: EOD Mode */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center space-x-2.5">
                <Calendar className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="text-xs font-medium text-white">EOD Snapshot Mode</div>
                  <div className="text-[10px] text-white/40">Cálculo ao final do dia</div>
                </div>
              </div>
              <button
                onClick={() => handleToggle('eodMode')}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                  safeguards.eodMode ? 'bg-orange-500' : 'bg-slate-700'
                }`}
                aria-label="Alternar EOD Mode"
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    safeguards.eodMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Grid of Radial Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-2">
        {goals.map((g) => {
          const Icon = g.icon;
          return (
            <div
              key={g.id}
              className="glass-card rounded-2xl p-4 flex flex-col justify-between items-center text-center space-y-3"
            >
              <div className="w-full flex items-center justify-between text-[10px] text-white/40 font-mono">
                <Icon className="w-3.5 h-3.5 text-white/60" />
                <span>{g.date}</span>
              </div>

              {/* Radial Meter */}
              <RadialProgressRing
                percentage={g.percent}
                size={96}
                strokeWidth={8}
                color={g.color}
              />

              {/* Card Meta */}
              <div>
                <div className="text-xs font-semibold text-white truncate max-w-[130px]">
                  {g.title}
                </div>
                <div className="text-[11px] font-mono text-white/60 mt-0.5">
                  {g.current} <span className="text-white/30">/ {g.target}</span>
                </div>
              </div>

              {/* Action Button: Opens Audit Modal */}
              <button
                onClick={() => setActiveAuditModal(g.id)}
                className="w-full py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/90 text-[11px] font-medium transition-colors"
              >
                + {g.buttonText}
              </button>
            </div>
          );
        })}

        {/* 6th Card: Dashed + New Goal */}
        <div
          onClick={onOpenRulesStudio}
          className="rounded-2xl border-2 border-dashed border-white/20 hover:border-white/40 hover:bg-white/5 transition-all p-4 flex flex-col items-center justify-center text-center cursor-pointer space-y-2 group min-h-[220px]"
        >
          <div className="w-10 h-10 rounded-full bg-white/10 group-hover:bg-white/20 flex items-center justify-center text-white transition-colors">
            <Plus className="w-5 h-5" />
          </div>
          <div className="text-xs font-semibold text-white">Nova Regra</div>
          <div className="text-[10px] text-white/40 font-sans">
            Personalizar novos limites de mesa
          </div>
        </div>
      </div>

      {/* Goal Audit Modal */}
      <GoalAuditModal
        isOpen={!!activeAuditModal}
        type={activeAuditModal}
        onClose={() => setActiveAuditModal(null)}
        simulationData={simulationData}
      />
    </div>
  );
}
