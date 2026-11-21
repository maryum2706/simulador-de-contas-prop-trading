import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Shuffle, Repeat, Grid, Compass, Layers } from 'lucide-react';
import StageWindow from '../stageshow/StageWindow';
import { SpotlightCard, CountUp } from '../react-bits';

export default function CTraderSuiteCards({ suite }) {
  const { isDark } = useTheme();
  if (!suite) return null;

  const icons = {
    reshuffle: Shuffle,
    bootstrap: Repeat,
    block: Grid,
    stationary: Compass,
  };

  return (
    <StageWindow
      title="Suite de Reamostragem Monte Carlo"
      subtitle="4 Métodos Oficiais cTrader"
      icon={Layers}
      badge={{
        label: '4 MODELOS',
        className: isDark ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'bg-blue-50 text-blue-800 border-blue-200'
      }}
    >
      <div className="space-y-3">
        <p className="text-xs text-slate-400 font-mono">
          Comparativo de 4 formulações de reamostragem para validação de consistência estocástica
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          {Object.entries(suite).map(([key, item]) => {
            const Icon = icons[key.toLowerCase()] || Repeat;
            const isPassed = item.pass_rate >= 25.0;

            return (
              <SpotlightCard
                key={key}
                spotlightColor={isPassed 
                  ? (isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)')
                  : (isDark ? 'rgba(244, 63, 94, 0.12)' : 'rgba(244, 63, 94, 0.08)')}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all ${
                  isDark 
                    ? 'bg-black/30 border-white/[0.06] hover:border-white/[0.15]' 
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`font-mono text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {item.name}
                    </span>
                    <div className={`p-1.5 rounded-lg ${isDark ? 'bg-white/[0.05] text-cyan-400' : 'bg-slate-200 text-blue-700'}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  <div className="space-y-1 my-2">
                    <div className="flex items-baseline justify-between font-mono">
                      <span className="text-[11px] text-slate-400">Pass Rate:</span>
                      <span className={`text-base font-bold ${isPassed ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : (isDark ? 'text-rose-400' : 'text-rose-700')}`}>
                        <CountUp to={item.pass_rate} suffix="%" decimals={1} duration={1} />
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between font-mono">
                      <span className="text-[11px] text-slate-400">Max DD (95%):</span>
                      <span className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        <CountUp to={item.dd_95} prefix="$" decimals={0} duration={1} />
                      </span>
                    </div>
                  </div>
                </div>

                <p className={`text-[10px] mt-2 pt-2 border-t leading-relaxed font-mono ${isDark ? 'text-slate-400 border-white/[0.04]' : 'text-slate-500 border-slate-200'}`}>
                  {item.description}
                </p>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </StageWindow>
  );
}
