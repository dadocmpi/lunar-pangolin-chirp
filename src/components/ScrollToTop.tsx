"use client";

import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Height of the sticky site header, so anchors are not hidden behind it. */
const HEADER_OFFSET = 80;
const MAX_ATTEMPTS = 20;

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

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
        const top = target.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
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