import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { 
  Percent, 
  DollarSign, 
  Flame, 
  Crosshair, 
  TrendingUp, 
  ShieldAlert, 
  Gauge,
  ArrowUpRight
} from 'lucide-react';
import { SpotlightCard, CountUp } from '../react-bits';

export default function KPIGrid({ stats, monteCarlo, aronson, cashflow }) {
  const { isDark } = useTheme();
  if (!stats || !monteCarlo) return null;

  const kpis = [
    {
      label: 'Pass Rate Monte Carlo',
      rawVal: monteCarlo.pass_rate,
      prefix: '',
      suffix: '%',
      decimals: 1,
      subvalue: `Média: ${monteCarlo.avg_trades_to_pass} trades / pass`,
      status: monteCarlo.pass_rate >= 25 ? 'positive' : 'warning',
      icon: Percent,
      hint: 'Alvo: ≥ 25%',
      spotlight: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.10)'
    },
    {
      label: 'Valor Esperado (EV)',
      rawVal: monteCarlo.expected_value_base,
      prefix: '$',
      suffix: '',
      decimals: 0,
      subvalue: `ROI: ${monteCarlo.roi_per_attempt}% / tentativa`,
      status: monteCarlo.expected_value_base > 0 ? 'positive' : 'negative',
      icon: DollarSign,
      hint: 'Líquido de taxas',
      spotlight: monteCarlo.expected_value_base > 0 
        ? (isDark ? 'rgba(6, 182, 212, 0.16)' : 'rgba(14, 165, 233, 0.10)')
        : (isDark ? 'rgba(244, 63, 94, 0.16)' : 'rgba(244, 63, 94, 0.10)')
    },
    {
      label: 'Spend Multiplier',
      rawVal: cashflow.spend_multiplier,
      prefix: '',
      suffix: 'x',
      decimals: 2,
      subvalue: `Saques $${cashflow.total_payouts.toLocaleString()}`,
      status: cashflow.spend_multiplier >= 3.0 ? 'positive' : (cashflow.spend_multiplier >= 1.5 ? 'warning' : 'negative'),
      icon: Flame,
      hint: 'JJ Simon Metric',
      spotlight: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.10)'
    },
    {
      label: 'Balas no Buffer',
      rawVal: stats.effective_bullets,
      prefix: '',
      suffix: '',
      decimals: 1,
      subvalue: `Perda média: -$${stats.avg_loss}`,
      status: stats.bullets_approved ? 'positive' : 'negative',
      icon: Crosshair,
      hint: 'Alvo: ≥ 4.0 balas',
      spotlight: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)'
    },
    {
      label: 'Aronson Test (p)',
      rawVal: aronson.p_value,
      prefix: 'p = ',
      suffix: '',
      decimals: 3,
      subvalue: aronson.label,
      status: aronson.status === 'EDGE_CONFIRMADO' ? 'positive' : (aronson.status === 'EDGE_ACEITAVEL' ? 'warning' : 'negative'),
      icon: Gauge,
      hint: 'vs Ruído Nulo',
      spotlight: isDark ? 'rgba(168, 85, 247, 0.16)' : 'rgba(168, 85, 247, 0.10)'
    },
    {
      label: 'Sharpe Anualizado',
      rawVal: stats.sharpe_annualized,
      prefix: '',
      suffix: '',
      decimals: 2,
      subvalue: `t-score: ${stats.t_score} ${stats.t_score_robust ? '✓' : '!' }`,
      status: stats.sharpe_annualized >= 1.5 ? 'positive' : 'neutral',
      icon: TrendingUp,
      hint: '252 dias',
      spotlight: isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(59, 130, 246, 0.08)'
    },
    {
      label: 'Profit Factor',
      rawVal: stats.profit_factor,
      prefix: '',
      suffix: ' PF',
      decimals: 2,
      subvalue: `Win Rate: ${stats.win_rate}% (${stats.win_count}W)`,
      status: stats.profit_factor >= 1.4 ? 'positive' : 'neutral',
      icon: ArrowUpRight,
      hint: `Payoff: ${stats.payoff_ratio}x`,
      spotlight: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)'
    },
    {
      label: 'Max Drawdown Histórico',
      rawVal: stats.hist_max_dd,
      prefix: '$',
      suffix: '',
      decimals: 0,
      subvalue: `Duração: ${stats.hist_max_ddd_trades} trades`,
      status: 'neutral',
      icon: ShieldAlert,
      hint: `Pior: -$${stats.worst_single_loss}`,
      spotlight: isDark ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)'
    },
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case 'positive':
        return isDark ? 'text-emerald-400' : 'text-emerald-600';
      case 'warning':
        return isDark ? 'text-amber-400' : 'text-amber-600';
      case 'negative':
        return isDark ? 'text-rose-400' : 'text-rose-600';
      default:
        return isDark ? 'text-cyan-400' : 'text-blue-600';
    }
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
      {kpis.map((kpi, idx) => {
        const Icon = kpi.icon;
        return (
          <SpotlightCard
            key={idx}
            spotlightColor={kpi.spotlight}
            className={`gsap-card p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
              isDark 
                ? 'bg-[#0B0F19]/90 border-white/[0.08] hover:border-white/[0.2] shadow-sm backdrop-blur-sm' 
                : 'bg-white border-slate-200/90 shadow-sm hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-mono text-slate-400 truncate flex items-center space-x-1.5">
                <Icon className="w-3 h-3 text-slate-500" />
                <span>{kpi.label}</span>
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border border-current/20 text-slate-400 flex-shrink-0">
                {kpi.hint}
              </span>
            </div>

            <div>
              <div className={`text-xl font-mono font-bold tracking-tight ${getStatusColor(kpi.status)}`}>
                <CountUp
                  to={kpi.rawVal}
                  prefix={kpi.prefix}
                  suffix={kpi.suffix}
                  decimals={kpi.decimals}
                  duration={1.2}
                />
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-1 font-mono">
                {kpi.subvalue}
              </div>
            </div>
          </SpotlightCard>
        );
      })}
    </div>
  );
}
