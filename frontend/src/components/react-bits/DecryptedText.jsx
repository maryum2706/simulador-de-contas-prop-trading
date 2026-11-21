import React, { useEffect, useState, useRef } from 'react';

const DEFAULT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*<>[]{}/*-+=~';

export default function DecryptedText({
  text = '',
  speed = 35,
  maxIterations = 12,
  sequential = true,
  revealDirection = 'start',
  characters = DEFAULT_CHARS,
  className = '',
  encryptedClassName = 'text-cyan-400 opacity-70',
  animateOn = 'view',
  trigger = null
}) {
  const [displayText, setDisplayText] = useState(text);
  const [isHovering, setIsHovering] = useState(false);
  const [isScrambling, setIsScrambling] = useState(false);
  const intervalRef = useRef(null);

  const startScramble = () => {
    if (!text) return;
    setIsScrambling(true);

    let iteration = 0;
    const totalLength = text.length;

    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(() => {
      setDisplayText(() => {
        return text
          .split('')
          .map((char, index) => {
            if (char === ' ') return ' ';

            // If sequential reveal is enabled
            if (sequential) {
              const progressIndex = Math.floor(iteration / maxIterations * totalLength);
              const shouldReveal = revealDirection === 'end' 
                ? index >= totalLength - progressIndex 
                : index < progressIndex;
                
              if (shouldReveal) return text[index];
            } else {
              if (iteration >= maxIterations) return text[index];
            }

            return characters[Math.floor(Math.random() * characters.length)];
          })
          .join('');
      });

      iteration += 1;

      if (iteration > maxIterations + (sequential ? totalLength : 0)) {
        clearInterval(intervalRef.current);
        setDisplayText(text);
        setIsScrambling(false);
      }
    }, speed);
  };

  useEffect(() => {
    if (animateOn === 'view') {
      startScramble();
    } else {
      setDisplayText(text);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [text, trigger]);

  const handleMouseEnter = () => {
    if (animateOn === 'hover' && !isScrambling) {
      setIsHovering(true);
      startScramble();
    }
  };

  return (
    <span
      className={`inline-block font-mono ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setIsHovering(false)}
    >
      {displayText}
    </span>
  );
}
