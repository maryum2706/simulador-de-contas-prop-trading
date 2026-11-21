import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';

export default function SmoothScroll({ children, className = '' }) {
  const wrapperRef = useRef(null);
  const contentRef = useRef(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    if (!wrapperRef.current || !contentRef.current) return;

    const lenis = new Lenis({
      wrapper: wrapperRef.current,
      content: contentRef.current,
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.5,
    });

    lenisRef.current = lenis;

    let reqId;
    function raf(time) {
      lenis.raf(time);
      reqId = requestAnimationFrame(raf);
    }
    reqId = requestAnimationFrame(raf);

    return () => {
      if (reqId) cancelAnimationFrame(reqId);
      lenis.destroy();
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className={`overflow-y-auto overflow-x-hidden ${className}`}
      style={{ scrollBehavior: 'auto' }}
    >
      <div ref={contentRef} className="min-w-0 w-full flex flex-col">
        {children}
      </div>
    </div>
  );
}
