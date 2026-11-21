import React from 'react';
import { Award, Zap } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import StageWindow from '../stageshow/StageWindow';
import MeterBar from '../stageshow/MeterBar';
import { DecryptedText, SpotlightCard } from '../react-bits';

export default function VerdictBanner({ verdicts, metadata, stats, monteCarlo, cashflow }) {
  const { isDark } = useTheme();
  if (!verdicts) return null;

  const { eval_crusher, funded_survivor } = verdicts;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'APROVADO':
        return {
          raw: '[✓] APROVADO',
          className: isDark
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
            : 'bg-emerald-50 text-emerald-800 border-emerald-300'
        };
      case 'ALERTA':
        return {
          raw: '[!] ALERTA',
          className: isDark
            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
            : 'bg-amber-50 text-amber-800 border-amber-300'
        };
      default:
        return {
          raw: '[✗] REPROVADO',
          className: isDark
            ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
            : 'bg-rose-50 text-rose-800 border-rose-300'
        };
    }
  };

  const evalBadge = getStatusBadge(eval_crusher.status);
  const fundedBadge = getStatusBadge(funded_survivor.status);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* 1. EVAL CRUSHER WINDOW */}
      <SpotlightCard
        spotlightColor={eval_crusher.status === 'APROVADO' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)'}
        className="rounded-2xl"
      >
        <StageWindow
          title="Fase de Avaliação (Challenge)"
          subtitle="EVAL CRUSHER FRAMEWORK"
          icon={Zap}
          className="border-0 shadow-none bg-transparent"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Classificação Contratual
                </div>
                <div className="text-base font-bold font-sans mt-0.5 flex items-center space-x-2">
                  <span className={eval_crusher.status === 'APROVADO' ? 'text-emerald-400' : 'text-rose-400'}>
                    <DecryptedText
                      text={eval_crusher.status === 'APROVADO' ? 'Estratégia Aprovada para Avaliação' : 'Ajuste de Risco Necessário'}
                      speed={25}
                      maxIterations={10}
                    />
                  </span>
                </div>
              </div>

              {/* Status Badge moved inside card body to keep header title clean without ellipsis */}
              <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border shrink-0 flex items-center gap-1.5 shadow-sm ${evalBadge.className}`}>
                <DecryptedText text={evalBadge.raw} speed={30} maxIterations={8} />
              </span>
            </div>

            <p className="text-xs font-mono leading-relaxed opacity-90 text-slate-300 dark:text-slate-300">
              {eval_crusher.message}
            </p>

            {/* Micro Meters */}
            {monteCarlo && stats && (
              <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                <MeterBar
                  label="Taxa de Aprovação Monte Carlo (Pass Rate)"
                  value={monteCarlo.pass_rate}
                  max={50}
                  target={25}
                  valueLabel={`${monteCarlo.pass_rate}% (Alvo: ≥25%)`}
                  tone={monteCarlo.pass_rate >= 25 ? 'emerald' : 'rose'}
                />
                <MeterBar
                  label="Balas de Proteção no Buffer"
                  value={stats.effective_bullets}
                  max={8}
                  target={4.0}
                  valueLabel={`${stats.effective_bullets} perdas (Alvo: ≥4.0)`}
                  tone={stats.effective_bullets >= 4.0 ? 'emerald' : 'rose'}
                />
              </div>
            )}
          </div>
        </StageWindow>
      </SpotlightCard>

      {/* 2. FUNDED SURVIVOR WINDOW */}
      <SpotlightCard
        spotlightColor={funded_survivor.status === 'APROVADO' ? 'rgba(6, 182, 212, 0.12)' : 'rgba(245, 158, 11, 0.12)'}
        className="rounded-2xl"
      >
        <StageWindow
          title="Fase Financiada (PA / Live)"
          subtitle="FUNDED SURVIVOR CLASSIFICATION"
          icon={Award}
          className="border-0 shadow-none bg-transparent"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                  Classificação de Sobrevivência
                </div>
                <div className="text-base font-bold font-sans mt-0.5 flex items-center space-x-2">
                  <span className={funded_survivor.status === 'APROVADO' ? 'text-cyan-400' : 'text-amber-400'}>
                    <DecryptedText
                      text={funded_survivor.status === 'APROVADO' ? 'Apta para Manutenção de Saques' : 'Risco de Violação Precoce'}
                      speed={25}
                      maxIterations={10}
                    />
                  </span>
                </div>
              </div>

              {/* Status Badge moved inside card body to keep header title clean without ellipsis */}
              <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border shrink-0 flex items-center gap-1.5 shadow-sm ${fundedBadge.className}`}>
                <DecryptedText text={fundedBadge.raw} speed={30} maxIterations={8} />
              </span>
            </div>

            <p className="text-xs font-mono leading-relaxed opacity-90 text-slate-300 dark:text-slate-300">
              {funded_survivor.message}
            </p>

            {/* Micro Meters */}
            {cashflow && stats && (
              <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                <MeterBar
                  label="Spend Multiplier de Saques (JJ Simon Metric)"
                  value={cashflow.spend_multiplier}
                  max={10}
                  target={3.0}
                  valueLabel={`${cashflow.spend_multiplier}x (Alvo: ≥3.0x)`}
                  tone={cashflow.spend_multiplier >= 3.0 ? 'emerald' : (cashflow.spend_multiplier >= 1.5 ? 'amber' : 'rose')}
                />
                <MeterBar
                  label="Impacto da Pior Perda no Buffer da Mesa"
                  value={stats.worst_loss_to_buffer}
                  max={100}
                  target={100}
                  valueLabel={`${stats.worst_loss_to_buffer}% do buffer total`}
                  tone={stats.worst_loss_to_buffer < 50 ? 'emerald' : (stats.worst_loss_to_buffer < 80 ? 'amber' : 'rose')}
                />
              </div>
            )}
          </div>
        </StageWindow>
      </SpotlightCard>
    </div>
  );
}
