import React from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  ReferenceLine, 
  Cell 
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { Gauge, CheckCircle, AlertOctagon } from 'lucide-react';
import StageWindow from '../stageshow/StageWindow';

export default function AronsonPermutationChart({ aronson }) {
  const { isDark } = useTheme();
  if (!aronson || !aronson.histogram || aronson.histogram.length === 0) return null;

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="p-3 rounded-xl border font-mono text-xs shadow-xl bg-[#0B0F19]/95 border-white/[0.15] text-white">
          <div>Retorno Médio Permutado: <span className="font-bold">${item.bin}</span></div>
          <div>Frequência: <span className="font-bold">{item.count} simulações</span></div>
          <div className="text-[11px] mt-1 text-slate-400">
            {item.bin >= aronson.strategy_mean ? 'Superou média real (Hipótese Nula)' : 'Abaixo da média real'}
          </div>
        </div>
      );
    }
    return null;
  };

  const isConfirmed = aronson.status === 'EDGE_CONFIRMADO' || aronson.status === 'EDGE_ACEITAVEL';

  const getConciseConfidence = () => {
    if (aronson.p_value < 0.01 || aronson.status === 'EDGE_CONFIRMADO') {
      return 'Alpha Confirmado (99%)';
    }
    if (aronson.p_value < 0.05 || aronson.status === 'EDGE_ACEITAVEL') {
      return 'Alpha Aceitável (95%)';
    }
    return 'Ruído Estatístico';
  };

  const badgeObj = {
    label: `p = ${aronson.p_value} • ${getConciseConfidence()}`,
    className: isConfirmed
      ? isDark ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-emerald-50 text-emerald-800 border-emerald-300'
      : isDark ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' : 'bg-rose-50 text-rose-800 border-rose-300'
  };

  return (
    <StageWindow
      title="Teste de Permutação de Aronson"
      subtitle="Detrended Monte Carlo Permutation (MCP)"
      icon={Gauge}
      badge={badgeObj}
    >
      <div className="space-y-3">
        <p className="text-xs text-slate-400 font-mono">
          Avaliação de significância estatística do retorno médio contra a hipótese nula de ruído aleatório
        </p>

        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={aronson.histogram} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid 
                strokeDasharray="3 3" 
                stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} 
              />
              <XAxis 
                dataKey="bin" 
                stroke={isDark ? "#64748B" : "#94A3B8"} 
                tick={{ fontSize: 10, fontFamily: 'monospace' }}
                tickFormatter={(v) => `$${v}`}
                tickLine={false}
              />
              <YAxis 
                stroke={isDark ? "#64748B" : "#94A3B8"} 
                tick={{ fontSize: 10, fontFamily: 'monospace' }}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine 
                x={aronson.strategy_mean} 
                stroke="#10B981" 
                strokeWidth={2}
                label={{ value: `Média: +$${aronson.strategy_mean}`, fill: '#10B981', fontSize: 10, position: 'top', fontFamily: 'monospace' }} 
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {aronson.histogram.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.bin >= aronson.strategy_mean ? '#F43F5E' : (isDark ? '#6366F1' : '#3B82F6')} 
                    opacity={entry.bin >= aronson.strategy_mean ? 0.9 : 0.6}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-between text-xs font-mono text-slate-400 pt-2 border-t border-white/[0.04]">
          <span>P-Valor contra ruído: <strong className={isConfirmed ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : (isDark ? 'text-rose-400' : 'text-rose-700')}>{aronson.p_value}</strong></span>
          <span>Média Histórica: <strong>+${aronson.strategy_mean} / trade</strong></span>
        </div>
      </div>
    </StageWindow>
  );
}
