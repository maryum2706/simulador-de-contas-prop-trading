import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Calculator, AlertCircle } from 'lucide-react';
import StageWindow from '../stageshow/StageWindow';
import { SpotlightCard, CountUp } from '../react-bits';

export default function JJSizingCalculator({ evBase, costBase }) {
  const { isDark } = useTheme();
  const [customGoal, setCustomGoal] = useState(5000);

  const isViable = evBase > 0;
  const attemptsNeeded = isViable ? (customGoal / evBase) : 0;
  const budgetNeeded = attemptsNeeded * costBase;
  const roiFees = budgetNeeded > 0 ? ((customGoal / budgetNeeded) * 100) : 0;

  return (
    <StageWindow
      title="Dimensionamento de Metas & Alocação de Capital"
      subtitle="CALCULADORA DE ESTEIRA JJ SIMON"
      icon={Calculator}
      badge={{
        label: isViable ? 'ESTEIRA VIÁVEL' : 'AJUSTE REQUERIDO',
        className: isViable
          ? isDark ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-emerald-50 text-emerald-800 border-emerald-300'
          : isDark ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' : 'bg-rose-50 text-rose-800 border-rose-300'
      }}
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-400 font-mono">
          Cálculo quantitativo de contas em paralelo e capital de giro em taxas para uma meta mensal de saques
        </p>

        {!isViable ? (
          <div className={`p-4 rounded-xl border flex items-center space-x-3 text-xs font-mono ${
            isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>
              O modelo atual apresenta Valor Esperado (EV) negativo ou nulo (-${Math.abs(evBase).toFixed(2)}/tentativa). Ajuste o risco ou a estratégia antes de escalar a esteira.
            </span>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Slider de Meta Financeira Mensal */}
            <div className={`p-4 rounded-xl border ${isDark ? 'bg-black/30 border-white/[0.06]' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex justify-between items-center mb-2 font-mono">
                <span className="text-xs text-slate-400">Meta Mensal Líquida Desejada:</span>
                <span className="text-base font-bold text-amber-400 font-mono">${customGoal.toLocaleString()} / mês</span>
              </div>
              <input
                type="range"
                min="1000"
                max="25000"
                step="500"
                value={customGoal}
                onChange={(e) => setCustomGoal(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-700/40 rounded-lg"
              />
            </div>

            {/* Cartões de Resultados da Esteira */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <SpotlightCard
                spotlightColor={isDark ? 'rgba(6, 182, 212, 0.15)' : 'rgba(14, 165, 233, 0.08)'}
                className={`p-4 rounded-xl border ${isDark ? 'bg-black/20 border-white/[0.06] hover:border-white/[0.15]' : 'bg-white border-slate-200 shadow-sm'}`}
              >
                <div className="text-[11px] font-mono text-slate-400">Contas / Mês em Paralelo</div>
                <div className="text-2xl font-mono font-bold text-cyan-400 mt-1">
                  <CountUp to={attemptsNeeded} decimals={1} suffix=" tentativas" />
                </div>
                <div className="text-[10px] text-slate-400 mt-1 font-mono">
                  Baseado no EV de +${evBase.toFixed(2)} por conta
                </div>
              </SpotlightCard>

              <SpotlightCard
                spotlightColor={isDark ? 'rgba(245, 158, 11, 0.15)' : 'rgba(245, 158, 11, 0.08)'}
                className={`p-4 rounded-xl border ${isDark ? 'bg-black/20 border-white/[0.06] hover:border-white/[0.15]' : 'bg-white border-slate-200 shadow-sm'}`}
              >
                <div className="text-[11px] font-mono text-slate-400">Orçamento de Taxas Requerido</div>
                <div className="text-2xl font-mono font-bold text-amber-400 mt-1">
                  <CountUp to={budgetNeeded} prefix="$" decimals={0} suffix=" / mês" />
                </div>
                <div className="text-[10px] text-slate-400 mt-1 font-mono">
                  Custo de ${costBase.toFixed(2)} (Eval + Ativação)
                </div>
              </SpotlightCard>

              <SpotlightCard
                spotlightColor={isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.08)'}
                className={`p-4 rounded-xl border ${isDark ? 'bg-black/20 border-white/[0.06] hover:border-white/[0.15]' : 'bg-white border-slate-200 shadow-sm'}`}
              >
                <div className="text-[11px] font-mono text-slate-400">Retorno Estimado sobre Taxas</div>
                <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                  <CountUp to={roiFees} prefix="+" suffix="%" decimals={0} />
                </div>
                <div className="text-[10px] text-slate-400 mt-1 font-mono">
                  Multiplicador líquido esperado
                </div>
              </SpotlightCard>
            </div>
          </div>
        )}
      </div>
    </StageWindow>
  );
}
