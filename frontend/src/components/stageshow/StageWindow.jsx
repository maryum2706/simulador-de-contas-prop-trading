import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function StageWindow({
  title,
  subtitle,
  icon: Icon,
  badge,
  actions,
  children,
  className = '',
  lights = false,
  noPadding = false
}) {
  return (
    <div
      className={`rounded-2xl border transition-all duration-300 overflow-hidden flex flex-col glass-card border-white/[0.11] shadow-[0_20px_45px_-15px_rgba(0,0,0,0.6)] backdrop-blur-2xl ${className}`}
    >
      {/* Window Top Bar (Chrome) */}
      <div
        className="px-4 py-3 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 flex-shrink-0 select-none bg-white/[0.03] border-white/[0.08]"
      >
        {/* Left: macOS Traffic Lights (optional) + Title */}
        <div className="min-w-0 flex items-center space-x-3.5">
          {lights && (
            <div className="flex items-center space-x-1.5 flex-shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57] border border-[#e0443e]/50 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e] border border-[#d89e24]/50 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#28c840] border border-[#1aab29]/50 shadow-sm" />
            </div>
          )}

          <div className="min-w-0 flex items-center space-x-2">
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0 text-cyan-400" />}
            {title && (
              <span className="text-xs font-mono font-semibold tracking-tight shrink-0 text-slate-200">
                {title}
              </span>
            )}
            {subtitle && (
              <>
                <span className="text-slate-500 text-[11px] font-mono shrink-0">/</span>
                <span className="text-[11px] font-mono text-slate-400 hidden sm:inline truncate max-w-sm lg:max-w-none">
                  {subtitle}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Badge / Actions */}
        <div className="shrink-0 flex items-center space-x-2.5">
          {badge && (
            <span
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${badge.className || ''}`}
            >
              {badge.label}
            </span>
          )}
          {actions}
        </div>
      </div>

      {/* Window Content Body */}
      <div className={`flex-1 ${noPadding ? '' : 'p-5 md:p-6'}`}>
        {children}
      </div>
    </div>
  );
}
