import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Restores viewport scroll position on route navigation so links from the footer
 * or deep inside pages open at the top of the target screen.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}
