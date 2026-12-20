import { useRef, useState } from 'react';
import { formatPaise } from '../utils/currency';
import { gsap, MOTION_MEDIA_QUERY, useGSAP } from '../utils/gsapSetup';

export default function BalanceAmount({ paise, showPlus = false, className = '' }) {
  const target = Number.isInteger(paise) ? paise : Math.round(Number(paise) || 0);
  const [displayPaise, setDisplayPaise] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(MOTION_MEDIA_QUERY).matches ? 0 : target
  );
  const prevTargetRef = useRef(0);
  const rootRef = useRef(null);

  useGSAP(
    () => {
      const start = prevTargetRef.current;
      prevTargetRef.current = target;

      if (start === target) {
        setDisplayPaise(target);
        return;
      }

      if (!window.matchMedia(MOTION_MEDIA_QUERY).matches) {
        setDisplayPaise(target);
        return;
      }

      const mm = gsap.matchMedia();
      mm.add(MOTION_MEDIA_QUERY, () => {
        const counter = { value: start };
        gsap.to(counter, {
          value: target,
          duration: 0.55,
          ease: 'power2.out',
          onUpdate: () => {
            setDisplayPaise(Math.round(counter.value));
          },
          onComplete: () => {
            setDisplayPaise(target);
          },
        });
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [target] }
  );

  return (
    <span ref={rootRef} className={className}>
      {formatPaise(displayPaise, { showPlus })}
    </span>
  );
}
