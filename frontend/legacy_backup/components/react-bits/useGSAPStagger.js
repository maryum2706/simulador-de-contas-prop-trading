import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export function useGSAPStagger(containerRef, deps = [], selector = '.gsap-card', stagger = 0.08) {
  useEffect(() => {
    if (!containerRef.current) return;
    const elements = containerRef.current.querySelectorAll(selector);
    if (!elements || elements.length === 0) return;

    gsap.fromTo(
      elements,
      {
        opacity: 0,
        y: 18,
        scale: 0.98,
      },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.55,
        stagger: stagger,
        ease: 'power3.out',
        clearProps: 'transform',
      }
    );
  }, deps);
}
