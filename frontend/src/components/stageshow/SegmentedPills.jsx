import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function SegmentedPills({ options, value, onChange, size = 'sm' }) {
  return (
    <div className="inline-flex items-center p-1 rounded-xl border select-none bg-black/40 border-white/[0.08]">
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
                ? 'bg-white/15 text-white shadow-sm font-semibold border border-white/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]'
            }`}
          >
            {Icon && <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
