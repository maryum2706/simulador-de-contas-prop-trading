import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export default function CountUp({
  to,
  from = 0,
  duration = 1.2,
  decimals = null,
  decimal = '.',
  separator = ',',
  prefix = '',
  suffix = '',
  className = '',
  ease = 'power2.out',
}) {
  const numTarget = typeof to === 'number' ? to : parseFloat(String(to).replace(/[^0-9.-]/g, ''));
  const isNumeric = !isNaN(numTarget);

  // Auto-detect decimals if not explicitly passed
  let resolvedDecimals = decimals;
  if (resolvedDecimals === null && isNumeric) {
    const str = String(to);
    if (str.includes('.')) {
      resolvedDecimals = str.split('.')[1].replace(/[^0-9]/g, '').length;
    } else {
      resolvedDecimals = 0;
    }
  } else if (resolvedDecimals === null) {
    resolvedDecimals = 0;
  }

  const [displayValue, setDisplayValue] = useState(() => {
    if (!isNumeric) return String(to);
    return formatNumber(from, resolvedDecimals, decimal, separator, prefix, suffix);
  });

  const valueRef = useRef({ val: from });
  const tweenRef = useRef(null);

  function formatNumber(num, dec, decPoint, thousandsSep, pfx, sfx) {
    const rounded = num.toFixed(dec);
    const parts = rounded.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
    const formatted = parts.join(decPoint);
    return `${pfx}${formatted}${sfx}`;
  }

  useEffect(() => {
    if (!isNumeric) {
      setDisplayValue(String(to));
      return;
    }

    if (tweenRef.current) {
      tweenRef.current.kill();
    }

    const startVal = valueRef.current.val;
    valueRef.current.val = startVal;

    tweenRef.current = gsap.to(valueRef.current, {
      val: numTarget,
      duration,
      ease,
      onUpdate: () => {
        setDisplayValue(
          formatNumber(
            valueRef.current.val,
            resolvedDecimals,
            decimal,
            separator,
            prefix,
            suffix
          )
        );
      },
      onComplete: () => {
        setDisplayValue(
          formatNumber(
            numTarget,
            resolvedDecimals,
            decimal,
            separator,
            prefix,
            suffix
          )
        );
      }
    });

    return () => {
      if (tweenRef.current) {
        tweenRef.current.kill();
      }
    };
  }, [numTarget, duration, resolvedDecimals, decimal, separator, prefix, suffix, ease, isNumeric, to]);

  return <span className={className}>{displayValue}</span>;
}
