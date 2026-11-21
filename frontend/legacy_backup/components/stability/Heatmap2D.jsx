import React from 'react';
import { 
  ResponsiveContainer, 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  ZAxis, 
  Tooltip, 
  CartesianGrid, 
  Cell 
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { Grid, Sparkles } from 'lucide-react';

export default function Heatmap2D({ heatmapData, paramX, paramY }) {
  const { isDark } = useTheme();
  if (!heatmapData || heatmapData.length === 0) return null;

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const pt = payload[0].payload;
      return (
        <div className={`p-3 rounded-xl border font-mono text-xs shadow-xl space-y-1 ${
          isDark ? 'bg-[#0B0F19]/95 border-white/[0.15] text-white' : 'bg-white/95 border-slate-200 text-slate-900'
        }`}>
          <div className="text-[11px] text-slate-400 font-semibold mb-1">
            Passe #{pt.pass_id}
          </div>
          <div className="flex justify-between space-x-3 text-cyan-400">
            <span>{paramX}:</span>
            <span className="font-bold">{pt.x}</span>
          </div>
          <div className="flex justify-between space-x-3 text-cyan-400">
            <span>{paramY}:</span>
            <span className="font-bold">{pt.y}</span>
          </div>
          <div className="flex justify-between space-x-3 text-emerald-400 pt-1 border-t border-white/[0.08]">
            <span>Lucro Líquido:</span>
            <span className="font-bold">${pt.profit.toLocaleString()}</span>
          </div>
          <div className="flex justify-between space-x-3 text-amber-400">
            <span>Pass Rate:</span>
            <span className="font-bold">{pt.pass_rate}%</span>
          </div>
          <div className="flex justify-between space-x-3 text-rose-400">
            <span>Max Drawdown:</span>
            <span className="font-bold">${pt.max_dd.toLocaleString()}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  const getColor = (passRate) => {
    if (passRate >= 35) return '#10B981'; // Emerald
    if (passRate >= 20) return '#06B6D4'; // Cyan
    if (passRate >= 10) return '#F59E0B'; // Amber
    return '#F43F5E'; // Rose
  };

  return (
    <div className={`p-6 rounded-2xl border transition-all duration-300 ${
      isDark ? 'bg-[#0D111D]/80 border-white/[0.08]' : 'bg-white border-slate-200 shadow-sm'
    }`}>
      <div className="mb-4">
        <h3 className={`text-sm font-bold font-sans flex items-center space-x-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
          <Grid className="w-4 h-4 text-purple-400" />
          <span>Matriz de Dispersão 2D & Correlação de Parâmetros</span>
        </h3>
        <p className="text-xs text-slate-400 mt-0.5 font-mono">
          Relação entre os 2 parâmetros mais variáveis ({paramX} vs {paramY}) mapeados pela Taxa de Aprovação Monte Carlo
        </p>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} />
            <XAxis 
              type="number" 
              dataKey="x" 
              name={paramX} 
              stroke={isDark ? "#64748B" : "#94A3B8"} 
              tick={{ fontSize: 10, fontFamily: 'monospace' }} 
              label={{ value: paramX, position: 'bottom', offset: -5, fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11, fontFamily: 'monospace' }}
              tickLine={false} 
            />
            <YAxis 
              type="number" 
              dataKey="y" 
              name={paramY} 
              stroke={isDark ? "#64748B" : "#94A3B8"} 
              tick={{ fontSize: 10, fontFamily: 'monospace' }} 
              label={{ value: paramY, angle: -90, position: 'left', offset: 0, fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11, fontFamily: 'monospace' }}
              tickLine={false} 
            />
            <ZAxis type="number" range={[60, 220]} />
            <Tooltip content={<CustomTooltip />} />
            <Scatter data={heatmapData}>
              {heatmapData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={getColor(entry.pass_rate)} 
                  fillOpacity={0.8}
                  stroke={isDark ? "#000" : "#fff"}
                  strokeWidth={1}
                />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 mt-4 text-xs font-mono text-slate-400">
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
          <span>Pass Rate ≥ 35% (Excelente)</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
          <span>20% - 35% (Viável)</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
          <span>10% - 20% (Atenção)</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
          <span>&lt; 10% (Frágil)</span>
        </div>
      </div>
    </div>
  );
}
