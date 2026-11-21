import React from 'react';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { Target, ShieldAlert, Cpu } from 'lucide-react';

export default function MonteCarloFanChart({ data, target, floor }) {
  const { isDark } = useTheme();
  if (!data || data.length === 0) return null;

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const pt = payload[0].payload;
      return (
        <div className={`p-3 rounded-xl border font-mono text-xs shadow-xl space-y-1 ${
          isDark 
            ? 'bg-[#0B0F19]/95 border-white/[0.15] text-white' 
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}>
          <div className="text-[11px] text-slate-400 font-semibold mb-1">
            Passo #{pt.step} da Simulação
          </div>
          <div className="flex justify-between space-x-3 text-cyan-400">
            <span>95º Percentil (Otimista):</span>
            <span className="font-bold">${pt.p95.toLocaleString()}</span>
          </div>
          <div className="flex justify-between space-x-3 text-emerald-400">
            <span>75º Percentil:</span>
            <span className="font-bold">${pt.p75.toLocaleString()}</span>
          </div>
          <div className={`flex justify-between space-x-3 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <span>50º Percentil (Mediana):</span>
            <span>${pt.p50.toLocaleString()}</span>
          </div>
          <div className="flex justify-between space-x-3 text-amber-400">
            <span>25º Percentil:</span>
            <span className="font-bold">${pt.p25.toLocaleString()}</span>
          </div>
          <div className="flex justify-between space-x-3 text-rose-400">
            <span>5º Percentil (Stress):</span>
            <span className="font-bold">${pt.p5.toLocaleString()}</span>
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
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span>Cone de Probabilidade Monte Carlo (Fan Chart)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            Dispersão de caminhos simulados por blocos diários com barreiras absorventes contratuais
          </p>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"} 
            />
            <XAxis 
              dataKey="step" 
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
            
            {/* Linhas de Barreira da Mesa */}
            <ReferenceLine 
              y={target} 
              stroke="#10B981" 
              strokeDasharray="5 5" 
              label={{ value: `Meta: +$${target}`, fill: '#10B981', fontSize: 10, position: 'top', fontFamily: 'monospace' }} 
            />
            <ReferenceLine 
              y={floor} 
              stroke="#F43F5E" 
              strokeDasharray="5 5" 
              label={{ value: `Floor: -$${Math.abs(floor)}`, fill: '#F43F5E', fontSize: 10, position: 'bottom', fontFamily: 'monospace' }} 
            />

            {/* Linhas de Percentis */}
            <Line type="monotone" dataKey="p95" stroke="#06B6D4" strokeWidth={1.5} dot={false} strokeOpacity={0.8} />
            <Line type="monotone" dataKey="p75" stroke={isDark ? "#10B981" : "#059669"} strokeWidth={1.5} dot={false} strokeOpacity={0.8} />
            <Line type="monotone" dataKey="p50" stroke={isDark ? "#FFFFFF" : "#0F172A"} strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="p25" stroke={isDark ? "#F59E0B" : "#D97706"} strokeWidth={1.5} dot={false} strokeOpacity={0.8} />
            <Line type="monotone" dataKey="p5" stroke={isDark ? "#F43F5E" : "#E11D48"} strokeWidth={1.5} dot={false} strokeOpacity={0.8} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 mt-3 text-xs font-mono text-slate-400">
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
          <span>95º Percentil</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-emerald-400' : 'bg-emerald-600'}`}></span>
          <span>75º Percentil</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-white border border-slate-600' : 'bg-slate-900 border border-slate-300'}`}></span>
          <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>50º Mediana</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-amber-400' : 'bg-amber-600'}`}></span>
          <span>25º Percentil</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${isDark ? 'bg-rose-500' : 'bg-rose-600'}`}></span>
          <span>5º Stress Test</span>
        </div>
      </div>
    </div>
  );
}
