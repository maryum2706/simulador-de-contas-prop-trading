import React, { useState } from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { DollarSign, Calendar, ArrowUpRight, ArrowDownRight, Layers } from 'lucide-react';

export default function CashFlowTimelineChart({ cashflow, noCardWrapper = true }) {
  const { isDark } = useTheme();
  const [showEventLog, setShowEventLog] = useState(false);
  if (!cashflow) return null;

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const pt = payload[0].payload;
      return (
        <div className="p-3 rounded-xl border font-mono text-xs shadow-xl bg-[#0B0F19]/95 border-white/[0.15] text-white">
          <div className="text-[11px] text-slate-400 font-semibold mb-1">
            Data: {pt.date} (Trade #{pt.idx})
          </div>
          <div className="flex justify-between space-x-3">
            <span className="text-slate-400">Saldo Líquido Real:</span>
            <span className={`font-bold ${pt.cum_net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              ${pt.cum_net.toLocaleString()}
            </span>
          </div>
          <div className="text-[10px] text-cyan-400 mt-1 uppercase font-semibold">
            Evento: {pt.type}
          </div>
        </div>
      );
    }
    return null;
  };

  const controlsBar = (
    <div className="flex items-center justify-end space-x-3 mb-4">
      <div className={`px-3 py-1.5 rounded-xl border font-mono text-xs flex items-center space-x-2 ${
        isDark ? 'bg-black/30 border-white/[0.08]' : 'bg-slate-50 border-slate-200'
      }`}>
        <span className="text-slate-400">Spend Multiplier:</span>
        <span className={`font-bold ${cashflow.spend_multiplier >= 3 ? 'text-emerald-400' : 'text-amber-400'}`}>
          {cashflow.spend_multiplier}x
        </span>
      </div>
      <button
        onClick={() => setShowEventLog(!showEventLog)}
        className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-medium transition-all ${
          showEventLog
            ? isDark ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-blue-100 text-blue-800 border-blue-300'
            : isDark ? 'bg-white/[0.04] text-slate-300 border-white/[0.08] hover:bg-white/[0.08]' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
        }`}
      >
        {showEventLog ? 'Ocultar Auditoria' : 'Ver Eventos'}
      </button>
    </div>
  );

  const chartContent = (
    <>
      {/* Gráfico de Lucro Líquido Acumulado */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={cashflow.cash_flow_curve} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="cfGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} />
            <XAxis dataKey="date" stroke={isDark ? "#64748B" : "#94A3B8"} tick={{ fontSize: 10, fontFamily: 'monospace' }} tickLine={false} />
            <YAxis stroke={isDark ? "#64748B" : "#94A3B8"} tick={{ fontSize: 10, fontFamily: 'monospace' }} tickFormatter={(v) => `$${v}`} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={0} stroke={isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)"} />
            <Area type="stepAfter" dataKey="cum_net" stroke="#10B981" strokeWidth={2} fill="url(#cfGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Resumo Anual Consolidado */}
      {cashflow.yearly_breakdown && cashflow.yearly_breakdown.length > 0 && (
        <div className="mt-5 pt-4 border-t border-white/[0.06]">
          <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-400 mb-2.5">
            Demonstrativo Anual de Fluxo de Caixa Real
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead>
                <tr className={`border-b ${isDark ? 'border-white/[0.08] text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                  <th className="py-2 px-3 font-semibold">Ano</th>
                  <th className="py-2 px-3 font-semibold text-right">Saques Líquidos (Payouts)</th>
                  <th className="py-2 px-3 font-semibold text-right">Custos (Evals + Ativação)</th>
                  <th className="py-2 px-3 font-semibold text-right">LUCRO LÍQUIDO REAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {cashflow.yearly_breakdown.map((row) => (
                  <tr key={row.year} className={isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50'}>
                    <td className="py-2.5 px-3 font-semibold">{row.year}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-400 font-semibold">+${row.payouts.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right text-rose-400 font-semibold">-${row.costs.toLocaleString()}</td>
                    <td className={`py-2.5 px-3 text-right font-bold ${row.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      ${row.net.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Registro de Auditoria de Eventos Expandível */}
      {showEventLog && cashflow.events && (
        <div className="mt-5 pt-4 border-t border-white/[0.06]">
          <h4 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-400 mb-2.5">
            Log de Auditoria Cronológica (Últimos 100 Eventos)
          </h4>
          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-2">
            {cashflow.events.map((ev, i) => (
              <div 
                key={i} 
                className={`p-2.5 rounded-lg border text-xs font-mono flex items-center justify-between ${
                  ev.type === 'PAYOUT' 
                    ? isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : ev.type.includes('BLOW')
                      ? isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-800'
                      : isDark ? 'bg-black/30 border-white/[0.05] text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-[11px] text-slate-400 font-semibold">{ev.date}</span>
                  <span className="font-semibold">{ev.label}</span>
                </div>
                <div className="flex items-center space-x-4">
                  <span className="font-bold">{ev.amount > 0 ? `+$${ev.amount.toLocaleString()}` : (ev.amount < 0 ? `-$${Math.abs(ev.amount).toLocaleString()}` : '$0.00')}</span>
                  <span className="text-[10px] text-slate-400">Saldo: ${ev.cum_net.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );

  if (noCardWrapper) {
    return (
      <div className="w-full">
        {controlsBar}
        {chartContent}
      </div>
    );
  }

  return (
    <div className="p-6 rounded-2xl border transition-all duration-300 glass-card border-white/[0.08] text-white shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold font-sans flex items-center space-x-2 text-white">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span>Fluxo de Caixa Real Histórico & Spend Multiplier</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            Simulação cronológica com taxas de avaliação, aprovações, ativações PA e saques (Framework JJ Simon)
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="px-3 py-1.5 rounded-xl border font-mono text-xs flex items-center space-x-2 bg-black/30 border-white/[0.08]">
            <span className="text-slate-400">Spend Multiplier:</span>
            <span className={`font-bold ${cashflow.spend_multiplier >= 3 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {cashflow.spend_multiplier}x
            </span>
          </div>
          <button
            onClick={() => setShowEventLog(!showEventLog)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-medium transition-all ${
              showEventLog
                ? isDark ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'bg-blue-100 text-blue-800 border-blue-300'
                : isDark ? 'bg-white/[0.04] text-slate-300 border-white/[0.08] hover:bg-white/[0.08]' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
          >
            {showEventLog ? 'Ocultar Auditoria' : 'Ver Eventos'}
          </button>
        </div>
      </div>

      {chartContent}
    </div>
  );
}
