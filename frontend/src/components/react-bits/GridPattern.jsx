import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function GridPattern({
  width = 36,
  height = 36,
  x = -1,
  y = -1,
  strokeDasharray = '0',
  className = '',
  ...props
}) {
  const { isDark } = useTheme();

  const strokeColor = isDark
    ? 'rgba(255, 255, 255, 0.03)'
    : 'rgba(0, 0, 0, 0.035)';

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full stroke-current"
        style={{ color: strokeColor }}
        {...props}
      >
        <defs>
          <pattern
            id="quant-grid-pattern"
            width={width}
            height={height}
            patternUnits="userSpaceOnUse"
            x={x}
            y={y}
          >
            <path
              d={`M.5 ${height}V.5H${width}`}
              fill="none"
              strokeDasharray={strokeDasharray}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" strokeWidth={0} fill="url(#quant-grid-pattern)" />
      </svg>
      {/* Radial vignette mask so center/edges breathe smoothly */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 50% 10%, transparent 40%, #070A11 95%)'
            : 'radial-gradient(circle at 50% 10%, transparent 40%, #F8FAFC 95%)'
        }}
      />
    </div>
  );
}
