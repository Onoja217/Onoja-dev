import { useEffect, useState } from 'react';

export function ScrollPortraitBackdrop() {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionPreference.matches) return;

    let frame = 0;
    const updateProgress = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const scrollableHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const nextProgress =
          scrollableHeight > 0
            ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight))
            : 0;
        setScrollProgress(nextProgress);
      });
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  const imageOpacity = 0.12 + Math.sin(scrollProgress * Math.PI) * 0.1;
  const imageScale = 1.04 + scrollProgress * 0.08;
  const horizontalPosition = 72 - scrollProgress * 18;

  return (
    <div className="scroll-portrait-backdrop" aria-hidden="true" data-testid="scroll-portrait-backdrop">
      <img
        src="/profile-photo.jpg"
        alt=""
        className="scroll-portrait-backdrop__image"
        loading="eager"
        decoding="async"
        style={{
          opacity: imageOpacity,
          objectPosition: `${horizontalPosition}% center`,
          transform: `translate3d(0, calc(-50% + ${scrollProgress * 36}px), 0) scale(${imageScale})`,
        }}
      />
      <div className="scroll-portrait-backdrop__wash" />
    </div>
  );
}
