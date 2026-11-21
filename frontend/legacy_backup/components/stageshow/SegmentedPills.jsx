import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function SegmentedPills({ options, value, onChange, size = 'sm' }) {
  const { isDark } = useTheme();

  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl border select-none ${
        isDark
          ? 'bg-black/40 border-white/[0.08]'
          : 'bg-slate-100 border-slate-200'
      }`}
    >
      {options.map((opt) => {
        const isActive = value === opt.id;
        const Icon = opt.icon;

        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all duration-150 ${
              isActive
                ? isDark
                  ? 'bg-white/10 text-white shadow-sm font-semibold border border-white/10'
                  : 'bg-white text-slate-900 shadow-sm font-semibold border border-slate-200/80'
                : isDark
                  ? 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            {Icon && <Icon className={`w-3.5 h-3.5 ${isActive ? (isDark ? 'text-cyan-400' : 'text-blue-600') : 'text-slate-400'}`} />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
