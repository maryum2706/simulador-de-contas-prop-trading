import React, { useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function SpotlightCard({
  children,
  className = '',
  spotlightColor,
  onClick,
  ...props
}) {
  const { isDark } = useTheme();
  const cardRef = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const defaultSpotlight = isDark
    ? 'rgba(6, 182, 212, 0.15)'
    : 'rgba(59, 130, 246, 0.09)';

  const activeSpotlightColor = spotlightColor || defaultSpotlight;

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPosition({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  const handleMouseEnter = () => {
    setOpacity(1);
  };

  const handleMouseLeave = () => {
    setOpacity(0);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={`relative overflow-hidden transition-all duration-300 ${className}`}
      {...props}
    >
      {/* Dynamic Cursor Spotlight Overlay */}
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300 ease-out z-10"
        style={{
          opacity,
          background: `radial-gradient(450px circle at ${position.x}px ${position.y}px, ${activeSpotlightColor}, transparent 75%)`,
        }}
      />
      <div className="relative z-20 h-full">{children}</div>
    </div>
  );
}
