import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { AlertTriangle, XCircle, CheckCircle2 } from 'lucide-react';
import { DecryptedText, SpotlightCard, CountUp } from '../react-bits';

export default function RobustnessVerdict({ data }) {
  const { isDark } = useTheme();
  if (!data) return null;

  const isRobust = data.overall_diagnosis === 'ROBUSTO';
  const isModerate = data.overall_diagnosis === 'MODERADO';

  const badgeStyle = isRobust
    ? isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-300 text-emerald-800'
    : isModerate
      ? isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-300 text-amber-800'
      : isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-300 text-rose-800';

  const spotlight = isRobust
    ? (isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.08)')
    : isModerate
      ? (isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.08)')
      : (isDark ? 'rgba(244, 63, 94, 0.16)' : 'rgba(244, 63, 94, 0.08)');

  const diagnosisLabel = isRobust
    ? 'ROBUSTO - PLATÔS ESTÁVEIS DETECTADOS'
    : isModerate
      ? 'MODERADO - TRANSIÇÃO DE PARÂMETROS'
      : 'FRÁGIL - PICOS ISOLADOS (ALTO RISCO DE OVERFITTING)';

  return (
    <SpotlightCard spotlightColor={spotlight} className="rounded-2xl">
      <div className={`p-6 rounded-2xl border transition-all duration-300 ${badgeStyle}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            {isRobust ? (
              <CheckCircle2 className="w-8 h-8 flex-shrink-0" />
            ) : isModerate ? (
              <AlertTriangle className="w-8 h-8 flex-shrink-0" />
            ) : (
              <XCircle className="w-8 h-8 flex-shrink-0" />
            )}
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs uppercase tracking-wider font-semibold opacity-80">
                  Diagnóstico de Otimização & Curve-Fitting
                </span>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full border border-current">
                  <CountUp to={data.robustness_score} suffix="% Score" duration={1} />
                </span>
              </div>
              <h2 className="text-lg font-bold font-sans mt-0.5">
                <DecryptedText text={diagnosisLabel} speed={30} maxIterations={10} />
              </h2>
              <p className="text-xs font-mono opacity-90 mt-1">
                {isRobust
                  ? 'Os parâmetros ótimos estão situados em vales e platôs amplos. Variações operacionais mantêm o retorno consistente.'
                  : isModerate
                    ? 'Alguns parâmetros demonstram estabilidade, enquanto outros apresentam declínio acentuado nas bordas vizinhas.'
                    : 'O melhor resultado é um pico estreito e isolado. Pequenas variações de volatilidade ou spread tendem a quebrar a estratégia.'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-6 font-mono text-xs border-t md:border-t-0 md:border-l border-current/20 pt-3 md:pt-0 md:pl-6">
            <div>
              <div className="opacity-70">Passes Avaliados</div>
              <div className="text-xl font-bold mt-0.5">
                <CountUp to={data.total_passes} duration={1} />
              </div>
            </div>
            <div>
              <div className="opacity-70">Parâmetros Analisados</div>
              <div className="text-xl font-bold mt-0.5">
                <CountUp to={Object.keys(data.sensitivity || {}).length} duration={0.8} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}
