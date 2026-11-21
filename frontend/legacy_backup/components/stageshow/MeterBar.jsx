import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function MeterBar({
  value,
  max = 100,
  target,
  tone = 'cyan', // 'cyan', 'emerald', 'rose', 'amber'
  height = 6,
  label,
  valueLabel
}) {
  const { isDark } = useTheme();

  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const targetPct = target ? Math.min(100, Math.max(0, (target / max) * 100)) : null;

  const toneGradients = {
    cyan: isDark ? 'from-cyan-500 to-blue-500' : 'from-blue-500 to-indigo-600',
    emerald: isDark ? 'from-emerald-400 to-teal-500' : 'from-emerald-500 to-teal-600',
    rose: isDark ? 'from-rose-500 to-red-600' : 'from-rose-500 to-red-600',
    amber: isDark ? 'from-amber-400 to-orange-500' : 'from-amber-500 to-orange-500',
  };

  return (
    <div className="w-full space-y-1.5">
      {(label || valueLabel) && (
        <div className="flex justify-between items-center text-[11px] font-mono">
          {label && <span className="text-slate-400">{label}</span>}
          {valueLabel && (
            <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
              {valueLabel}
            </span>
          )}
        </div>
      )}

      <div
        className={`relative w-full rounded-full overflow-hidden ${
          isDark ? 'bg-white/[0.06]' : 'bg-slate-200'
        }`}
        style={{ height: `${height}px` }}
      >
        {/* Fill bar */}
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${toneGradients[tone] || toneGradients.cyan}`}
          style={{ width: `${pct}%` }}
        />

        {/* Target line if provided */}
        {targetPct !== null && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/80 shadow-sm z-10"
            style={{ left: `${targetPct}%` }}
            title={`Alvo mínimo: ${target}`}
          />
        )}
      </div>
    </div>
  );
}
