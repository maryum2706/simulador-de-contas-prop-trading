import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Trophy, ChevronDown, ChevronUp } from 'lucide-react';
import { SpotlightCard } from '../react-bits';

export default function PassesLeaderboard({ leaderboard }) {
  const { isDark } = useTheme();
  const [expandedPass, setExpandedPass] = useState(null);

  if (!leaderboard || leaderboard.length === 0) return null;

  return (
    <SpotlightCard
      spotlightColor={isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.06)'}
      className={`p-6 rounded-2xl border transition-all duration-300 ${
        isDark ? 'bg-[#0D111D]/80 border-white/[0.08]' : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className={`text-sm font-bold font-sans flex items-center space-x-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>Tabela Classificatória de Passes (Top 20 Melhores Combinações)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 font-mono">
            Classificados por Taxa de Aprovação Monte Carlo e Lucro Líquido Real
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs font-mono text-left">
          <thead>
            <tr className={`border-b ${isDark ? 'border-white/[0.08] text-slate-400' : 'border-slate-200 text-slate-500'}`}>
              <th className="py-2.5 px-3 font-semibold">Rank / ID</th>
              <th className="py-2.5 px-3 font-semibold text-right">Pass Rate (%)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Lucro Líquido</th>
              <th className="py-2.5 px-3 font-semibold text-right">Win Rate</th>
              <th className="py-2.5 px-3 font-semibold text-right">Max Drawdown</th>
              <th className="py-2.5 px-3 font-semibold text-right">Trades</th>
              <th className="py-2.5 px-3 font-semibold text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {leaderboard.map((row, idx) => {
              const isExpanded = expandedPass === row.pass_id;
              return (
                <React.Fragment key={row.pass_id}>
                  <tr className={isDark ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50'}>
                    <td className="py-2.5 px-3 font-semibold flex items-center space-x-2">
                      <span className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                        idx === 0 
                          ? 'bg-amber-400/20 text-amber-400 border border-amber-400/30' 
                          : (idx < 3 ? 'bg-cyan-400/20 text-cyan-400' : 'bg-slate-800 text-slate-400')
                      }`}>
                        #{idx + 1}
                      </span>
                      <span>Passe {row.pass_id}</span>
                    </td>
                    <td className={`py-2.5 px-3 text-right font-bold ${row.pass_rate >= 25 ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {row.pass_rate}%
                    </td>
                    <td className={`py-2.5 px-3 text-right font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      ${row.net_profit.toLocaleString()}
                    </td>
                    <td className={`py-2.5 px-3 text-right ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {row.win_rate}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-rose-500 font-semibold">
                      ${row.max_dd.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400">
                      {row.total_trades}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => setExpandedPass(isExpanded ? null : row.pass_id)}
                        className={`px-2 py-1 rounded text-[10px] font-medium border flex items-center space-x-1 mx-auto transition-colors ${
                          isExpanded
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                            : isDark ? 'bg-white/[0.03] text-slate-300 border-white/[0.08] hover:bg-white/[0.08]' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        <span>Parâmetros</span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className={isDark ? 'bg-black/30' : 'bg-slate-100/70'}>
                      <td colSpan={7} className="p-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                          {Object.entries(row.params || {}).map(([pk, pv]) => (
                            <div key={pk} className={`p-2 rounded border ${isDark ? 'bg-[#0B0F19] border-white/[0.06]' : 'bg-white border-slate-200'}`}>
                              <span className="text-slate-400 block text-[10px] truncate">{pk}</span>
                              <span className="font-bold text-cyan-400">{String(pv)}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </SpotlightCard>
  );
}
