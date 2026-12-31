"use client";

import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** The sticky header shrinks on desktop, so measure it instead of guessing. */
const headerOffset = () => document.querySelector('header')?.getBoundingClientRect().height ?? 80;
const MAX_ATTEMPTS = 20;

type ScrollToTopProps = { pathname?: string; hash?: string };

// The router can render a location that lags the URL by a transition, so the
// rendered location is passed in and wins over the context one.
const ScrollToTop = ({ pathname: shownPathname, hash: shownHash }: ScrollToTopProps = {}) => {
  const location = useLocation();
  const pathname = shownPathname ?? location.pathname;
  const hash = shownHash ?? location.hash;

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }

    const id = decodeURIComponent(hash.slice(1));
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    // Lazy routes mount a tick after this effect runs, so retry briefly until
    // the anchor exists instead of staying at the top of the page.
    const scrollToAnchor = () => {
      if (cancelled) return;
      const target = document.getElementById(id);
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY - headerOffset();
        window.scrollTo({ top: Math.max(top, 0), behavior: "auto" });
        return;
      }
      if (attempts++ < MAX_ATTEMPTS) {
        timer = setTimeout(scrollToAnchor, 50);
      }
    };

    scrollToAnchor();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;