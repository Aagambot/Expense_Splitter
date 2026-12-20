import { useCallback, useRef } from 'react';
import { gsap, MOTION_MEDIA_QUERY, useGSAP } from './gsapSetup';

/**
 * Shared GSAP open/close animation for modals using transform and opacity only.
 */
export function useModalAnimation(onClose) {
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const closingRef = useRef(false);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_MEDIA_QUERY, () => {
        if (backdropRef.current) {
          gsap.fromTo(
            backdropRef.current,
            { opacity: 0 },
            { opacity: 1, duration: 0.2, ease: 'power2.out' }
          );
        }
        if (panelRef.current) {
          gsap.fromTo(
            panelRef.current,
            { opacity: 0, y: 14, scale: 0.97 },
            { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'power2.out' }
          );
        }
      });
      return () => mm.revert();
    },
    { scope: backdropRef }
  );

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    if (!window.matchMedia(MOTION_MEDIA_QUERY).matches) {
      onClose();
      return;
    }

    const tl = gsap.timeline({ onComplete: onClose });
    if (panelRef.current) {
      tl.to(panelRef.current, {
        opacity: 0,
        y: 10,
        scale: 0.97,
        duration: 0.16,
        ease: 'power2.in',
      });
    }
    if (backdropRef.current) {
      tl.to(backdropRef.current, { opacity: 0, duration: 0.16, ease: 'power2.in' }, '<');
    }
  }, [onClose]);

  return { backdropRef, panelRef, requestClose };
}
