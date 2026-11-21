import React from 'react';
import { useSpatialTheme } from '../../context/SpatialThemeContext';

export default function SpatialBackground() {
  const { activeTheme } = useSpatialTheme();

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none transition-colors duration-700" style={{ backgroundColor: activeTheme.bgBase }}>
      {/* Primary Top Ambient Glow */}
      <div
        className="absolute inset-0 transition-all duration-700 opacity-90"
        style={{ background: activeTheme.ambientGlow }}
      />

      {/* Secondary Bottom Ambient Glow */}
      <div
        className="absolute inset-0 transition-all duration-700 opacity-80"
        style={{ background: activeTheme.ambientGlow2 }}
      />

      {/* Warm Cinematic Top Center Light Source (Studio Ceiling Light Effect) */}
      <div className="absolute top-[-160px] left-1/2 -translate-x-1/2 w-[720px] h-[340px] bg-gradient-to-b from-white/10 via-amber-200/5 to-transparent rounded-full blur-3xl" />

      {/* Soft Vignette / Depth of Field Layer */}
      <div className="absolute inset-0 bg-radial from-transparent via-black/20 to-black/60" />

      {/* Subtle Quant Micro-Grid Pattern */}
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.4) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.4) 1px, transparent 1px)
          `,
          backgroundSize: '36px 36px',
        }}
      />
    </div>
  );
}

