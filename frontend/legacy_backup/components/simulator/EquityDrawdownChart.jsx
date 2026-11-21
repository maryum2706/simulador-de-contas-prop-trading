import React from 'react';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  Line, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { TrendingUp, ArrowDownRight } from 'lucide-react';

export default function EquityDrawdownChart({ data }) {
  const { isDark } = useTheme();
  if (!data || data.length === 0) return null;

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className={`p-3 rounded-xl border font-mono text-xs shadow-xl ${
          isDark 
            ? 'bg-[#0B0F19]/95 border-white/[0.15] text-white' 
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}>
          <div className="text-[11px] text-slate-400 font-semibold mb-1">
            Trade #{item.trade} ({item.date})
          </div>
          <div className="flex items-center justify-between space-x-4">
            <span className="text-emerald-400">Lucro Acumulado:</span>
            <span className="font-bold">${item.equity.toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between space-x-4 mt-0.5">
            <span className="text-rose-400">Rebaixamento (DD):</span>
            <span className="font-bold">${item.drawdown.toLocaleString()}</span>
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
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className={`text-sm font-bold font-sans flex items-center space-x-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>Curva de Capital Histórica & Drawdown Subaquático</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            Evolução do saldo fechado vs estagnação em rebaixamento (Ernie Chan Framework)
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="equityGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.0}/>
              </linearGradient>
              <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.0}/>
                <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.3}/>
              </linearGradient>
            </defs>
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} 
            />
            <XAxis 
              dataKey="trade" 
              stroke={isDark ? "#64748B" : "#94A3B8"} 
              tick={{ fontSize: 10, fontFamily: 'monospace' }}
              tickLine={false}
            />
            <YAxis 
              stroke={isDark ? "#64748B" : "#94A3B8"} 
              tick={{ fontSize: 10, fontFamily: 'monospace' }}
              tickFormatter={(v) => `$${v}`}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={0} stroke={isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)"} />
            <Area 
              type="monotone" 
              dataKey="equity" 
              stroke="#10B981" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#equityGrad)" 
            />
            <Area 
              type="monotone" 
              dataKey="drawdown" 
              stroke="#F43F5E" 
              strokeWidth={1.5}
              fillOpacity={1} 
              fill="url(#ddGrad)" 
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-end space-x-6 mt-3 text-xs font-mono text-slate-400">
        <div className="flex items-center space-x-2">
          <span className="w-3 h-0.5 bg-emerald-500 rounded"></span>
          <span>Capital Acumulado ($)</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-0.5 bg-rose-500 rounded"></span>
          <span>Drawdown Subaquático ($)</span>
        </div>
      </div>
    </div>
  );
}
