import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { ShieldCheck } from 'lucide-react';
import StageWindow from '../stageshow/StageWindow';

export default function DeRiskMatrixTable({ matrix }) {
  const { isDark } = useTheme();
  if (!matrix || matrix.length === 0) return null;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'APROVADO':
        return isDark
          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
          : 'bg-emerald-50 text-emerald-800 border border-emerald-300';
      case 'ALERTA':
        return isDark
          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
          : 'bg-amber-50 text-amber-800 border border-amber-300';
      default:
        return isDark
          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
          : 'bg-rose-50 text-rose-800 border border-rose-300';
    }
  };

  return (
    <StageWindow
      title="Matriz de De-Risk & Sobrevivência na Conta Financiada"
      subtitle="FUNDED SURVIVAL FRAMEWORK (100% / 75% / 50%)"
      icon={ShieldCheck}
      badge={{
        label: '3 CENÁRIOS',
        className: isDark ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'bg-blue-50 text-blue-800 border-blue-200'
      }}
    >
      <div className="space-y-3">
        <p className="text-xs text-slate-400 font-mono">
          Dimensionamento ótimo de lote na fase financiada para maximizar o número de saques antes de atingir o rebaixamento
        </p>

        <div className="overflow-x-auto pt-1">
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className={`border-b ${isDark ? 'border-white/[0.08] text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                <th className="py-2.5 px-3 font-semibold">Cenário de Risco</th>
                <th className="py-2.5 px-3 font-semibold text-right">Perda Média</th>
                <th className="py-2.5 px-3 font-semibold text-right">Balas no Buffer</th>
                <th className="py-2.5 px-3 font-semibold text-right">Pior Trade / Buffer</th>
                <th className="py-2.5 px-3 font-semibold text-right">Média Saques</th>
                <th className="py-2.5 px-3 font-semibold text-right">Spend Mult.</th>
                <th className="py-2.5 px-3 font-semibold text-right">EV Líquido</th>
                <th className="py-2.5 px-3 font-semibold text-right">Lucro Líquido Real</th>
                <th className="py-2.5 px-3 font-semibold text-center">Status Funded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {matrix.map((row) => (
                <tr key={row.name} className={isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50'}>
                  <td className="py-3 px-3 font-semibold flex items-center space-x-2">
                    <span className={`w-2 h-2 rounded-full ${row.scale === 1 ? 'bg-cyan-400' : (row.scale === 0.75 ? 'bg-amber-400' : 'bg-emerald-400')}`}></span>
                    <span>{row.name}</span>
                  </td>
                  <td className="py-3 px-3 text-right text-rose-500 font-semibold">-${row.avg_loss}</td>
                  <td className="py-3 px-3 text-right font-semibold">{row.bullets} balas</td>
                  <td className={`py-3 px-3 text-right ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{row.worst_trade_pct}%</td>
                  <td className="py-3 px-3 text-right font-semibold">{row.avg_cycles} saques</td>
                  <td className="py-3 px-3 text-right font-semibold">{row.spend_multiplier}x</td>
                  <td className={`py-3 px-3 text-right font-bold ${row.ev > 0 ? (isDark ? 'text-emerald-400' : 'text-emerald-600') : (isDark ? 'text-rose-400' : 'text-rose-600')}`}>
                    ${row.ev.toLocaleString()}
                  </td>
                  <td className={`py-3 px-3 text-right font-bold ${row.total_net > 0 ? (isDark ? 'text-emerald-400' : 'text-emerald-600') : (isDark ? 'text-rose-400' : 'text-rose-600')}`}>
                    ${row.total_net.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadge(row.status)}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </StageWindow>
  );
}
