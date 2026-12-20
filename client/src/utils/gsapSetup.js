import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export const MOTION_MEDIA_QUERY = '(prefers-reduced-motion: no-preference)';

/**
 * Entrance animation for centered auth cards using transform and opacity only.
 */
export function useAuthCardEntrance(scopeRef) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_MEDIA_QUERY, () => {
        gsap.from('.auth-card', {
          y: 18,
          opacity: 0,
          duration: 0.45,
          ease: 'power2.out',
          clearProps: 'transform',
        });
      });
      return () => mm.revert();
    },
    { scope: scopeRef }
  );
}

export { gsap, ScrollTrigger, useGSAP };
