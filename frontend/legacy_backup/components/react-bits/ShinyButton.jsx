import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function ShinyButton({
  children,
  onClick,
  disabled = false,
  variant = 'primary', // 'primary' | 'secondary' | 'outline'
  className = '',
  icon: Icon = null,
  ...props
}) {
  const { isDark } = useTheme();

  let baseStyles = '';
  if (variant === 'primary') {
    baseStyles = isDark
      ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-black shadow-emerald-500/25 hover:shadow-cyan-500/35 border-emerald-400/30'
      : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-blue-500/25 hover:shadow-indigo-500/35 border-blue-400/40';
  } else if (variant === 'secondary') {
    baseStyles = isDark
      ? 'bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border-white/[0.12] shadow-sm'
      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200 shadow-sm';
  } else {
    baseStyles = isDark
      ? 'border-cyan-500/40 text-cyan-400 hover:bg-cyan-500/10'
      : 'border-blue-500/40 text-blue-700 hover:bg-blue-50';
  }

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group relative inline-flex items-center justify-center overflow-hidden rounded-xl border px-6 py-2.5 font-mono text-xs font-bold tracking-wide uppercase shadow-lg transition-all duration-300 active:scale-95 disabled:pointer-events-none disabled:opacity-50 ${baseStyles} ${className}`}
      {...props}
    >
      {/* Specular Shine Sweep Effect */}
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-full" />

      {/* Button Content */}
      <span className="relative z-10 flex items-center space-x-2">
        {Icon && <Icon className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />}
        <span>{children}</span>
      </span>
    </button>
  );
}
