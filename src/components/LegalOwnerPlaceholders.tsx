import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { PHASE1 } from '@/content/phase1';

/**
 * Explicit owner-confirmation placeholders.
 *
 * Phase 1 must not invent a legal entity, registration number, licence,
 * regulatory approval, custody relationship, provider partnership or
 * performance statistic. Anything not confirmed by the owner is listed here
 * instead of being guessed.
 */
const LegalOwnerPlaceholders = () => (
  <section
    aria-labelledby="owner-placeholders-title"
    className="border border-yellow-700/40 bg-yellow-950/15 p-6 md:p-8"
  >
    <div className="flex items-start gap-3">
      <AlertTriangle className="mt-0.5 shrink-0 text-yellow-600" size={18} aria-hidden="true" />
      <div className="min-w-0">
        <h2 id="owner-placeholders-title" className="t-section font-bold uppercase tracking-[0.15em] text-yellow-500 break-words">
          Owner confirmation required
        </h2>
        <p className="t-body mt-2 leading-relaxed text-slate-400">
          The items below are not published as facts. They must be confirmed and
          supplied by the owner (and, where required, counsel) before launch.
        </p>
        <ul className="mt-4 space-y-2">
          {PHASE1.legal.ownerPlaceholders.map((item) => (
            <li key={item} className="t-body flex items-start gap-2 leading-relaxed text-slate-400">
              <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 bg-yellow-600" />
              <span>
                <span className="font-bold text-yellow-600">[OWNER CONFIRMATION REQUIRED]</span>{" "}
                <span className="break-words">{item}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);

export default LegalOwnerPlaceholders;
