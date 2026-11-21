import React from 'react';

export default function GlassCanvas({
  children,
  className = '',
  title = '',
  subtitle = '',
  actions = null,
}) {
  return (
    <div
      className={`glass-panel rounded-3xl p-5 md:p-8 relative overflow-hidden transition-all duration-300 w-full ${className}`}
    >
      {/* Specular Ambient Glare Reflection on the Top Edge of Glass Window */}
      <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

      {/* Optional Canvas Header */}
      {(title || subtitle || actions) && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 z-10 relative">
          <div>
            {title && (
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-2">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-xs md:text-sm text-white/50 mt-1 font-sans">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2.5">{actions}</div>}
        </div>
      )}

      {/* Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}

