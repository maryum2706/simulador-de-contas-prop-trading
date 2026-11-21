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
  lights = true,
  noPadding = false
}) {
  const { isDark } = useTheme();

  return (
    <div
      className={`rounded-2xl border transition-all duration-300 overflow-hidden flex flex-col ${
        isDark
          ? 'bg-[#0B0F19] border-white/[0.08] shadow-[0_20px_45px_-15px_rgba(0,0,0,0.6)]'
          : 'bg-white border-slate-200/90 shadow-[0_15px_35px_-10px_rgba(0,0,0,0.06)]'
      } ${className}`}
    >
      {/* Window Top Bar (Chrome) */}
      <div
        className={`px-4 py-3 border-b flex items-center justify-between flex-shrink-0 select-none ${
          isDark
            ? 'bg-[#0E1322] border-white/[0.06]'
            : 'bg-slate-50/80 border-slate-200/80'
        }`}
      >
        {/* Left: macOS Traffic Lights + Title */}
        <div className="flex items-center space-x-3.5">
          {lights && (
            <div className="flex items-center space-x-1.5 flex-shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57] border border-[#e0443e]/50 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e] border border-[#d89e24]/50 shadow-sm" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#28c840] border border-[#1aab29]/50 shadow-sm" />
            </div>
          )}

          <div className="flex items-center space-x-2">
            {Icon && <Icon className={`w-3.5 h-3.5 ${isDark ? 'text-cyan-400' : 'text-blue-600'}`} />}
            {title && (
              <span
                className={`text-xs font-mono font-semibold tracking-tight ${
                  isDark ? 'text-slate-200' : 'text-slate-800'
                }`}
              >
                {title}
              </span>
            )}
            {subtitle && (
              <>
                <span className="text-slate-500 text-[11px] font-mono">/</span>
                <span className="text-[11px] font-mono text-slate-400 hidden sm:inline truncate max-w-xs">
                  {subtitle}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Badge / Actions */}
        <div className="flex items-center space-x-2.5">
          {badge && (
            <span
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${badge.className || ''}`}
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
