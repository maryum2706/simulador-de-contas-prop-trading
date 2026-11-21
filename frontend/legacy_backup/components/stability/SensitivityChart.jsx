import React, { useState } from 'react';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  Line, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Legend 
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { Sliders, CheckCircle, AlertTriangle } from 'lucide-react';

export default function SensitivityChart({ sensitivity }) {
  const { isDark } = useTheme();
  const paramKeys = Object.keys(sensitivity || {});
  const [selectedParam, setSelectedParam] = useState(paramKeys[0] || '');

  if (!sensitivity || paramKeys.length === 0) return null;

  const currentParam = sensitivity[selectedParam] || sensitivity[paramKeys[0]];
  const points = currentParam?.points || [];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const pt = payload[0].payload;
      return (
        <div className={`p-3 rounded-xl border font-mono text-xs shadow-xl space-y-1 ${
          isDark ? 'bg-[#0B0F19]/95 border-white/[0.15] text-white' : 'bg-white/95 border-slate-200 text-slate-900'
        }`}>
          <div className="text-[11px] text-slate-400 font-semibold mb-1">
            Valor do Parâmetro: {pt.val} ({pt.count} passes)
          </div>
          <div className="flex justify-between space-x-3 text-emerald-400">
            <span>Lucro Médio:</span>
            <span className="font-bold">${pt.avg_profit.toLocaleString()}</span>
          </div>
          <div className="flex justify-between space-x-3 text-cyan-400">
            <span>Pass Rate Monte Carlo:</span>
            <span className="font-bold">{pt.avg_pass_rate}%</span>
          </div>
          <div className="flex justify-between space-x-3 text-rose-400">
            <span>Drawdown Médio:</span>
            <span className="font-bold">${pt.avg_dd.toLocaleString()}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className={`p-6 rounded-2xl border transition-all duration-300 ${
      isDark ? 'bg-[#0D111D]/80 border-white/[0.08]' : 'bg-white border-slate-200 shadow-sm'
    }`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className={`text-sm font-bold font-sans flex items-center space-x-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>Curva de Sensibilidade & Platô de Parâmetros</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            Variação da performance ao alterar parâmetros vizinhos para detectar robustez vs fragilidade
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={selectedParam}
            onChange={(e) => setSelectedParam(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
              isDark ? 'bg-black/40 border-white/[0.1] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            {paramKeys.map((k) => (
              <option key={k} value={k}>
                Parâmetro: {k}
              </option>
            ))}
          </select>

          <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border flex items-center space-x-1.5 ${
            currentParam.is_plateau
              ? isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}>
            {currentParam.is_plateau ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            <span>{currentParam.classification}</span>
          </span>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} />
            <XAxis dataKey="val" stroke={isDark ? "#64748B" : "#94A3B8"} tick={{ fontSize: 10, fontFamily: 'monospace' }} tickLine={false} />
            <YAxis yAxisId="left" stroke={isDark ? "#64748B" : "#94A3B8"} tick={{ fontSize: 10, fontFamily: 'monospace' }} tickFormatter={(v) => `$${v}`} tickLine={false} />
            <YAxis yAxisId="right" orientation="right" stroke={isDark ? "#64748B" : "#94A3B8"} tick={{ fontSize: 10, fontFamily: 'monospace' }} tickFormatter={(v) => `${v}%`} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace', paddingTop: '8px' }} />
            <Bar yAxisId="left" dataKey="avg_profit" name="Lucro Médio ($)" fill={isDark ? "#10B981" : "#059669"} radius={[4, 4, 0, 0]} opacity={0.7} />
            <Line yAxisId="right" type="monotone" dataKey="avg_pass_rate" name="Pass Rate Monte Carlo (%)" stroke="#06B6D4" strokeWidth={2.5} dot={{ r: 4 }} />
            <Line yAxisId="left" type="monotone" dataKey="avg_dd" name="Drawdown Médio ($)" stroke="#F43F5E" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between text-xs font-mono text-slate-400 mt-3 pt-3 border-t border-white/[0.04]">
        <span>Valor Ótimo do Parâmetro: <strong>{currentParam.best_val}</strong></span>
        <span>Comportamento: <strong>{currentParam.classification}</strong></span>
      </div>
    </div>
  );
}
