import React from 'react';

export default function ShinyText({
  text,
  disabled = false,
  speed = 4,
  className = ''
}) {
  const animationDuration = `${speed}s`;

  return (
    <span
      className={`inline-block font-mono ${disabled ? '' : 'animate-shine'} ${className}`}
      style={{
        backgroundImage: 'linear-gradient(120deg, rgba(255, 255, 255, 0.2) 30%, rgba(255, 255, 255, 0.95) 50%, rgba(255, 255, 255, 0.2) 70%)',
        backgroundSize: '250% 100%',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: disabled ? 'inherit' : 'transparent',
        animationDuration,
      }}
    >
      {text}
    </span>
  );
}
