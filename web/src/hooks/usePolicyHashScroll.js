import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Converts a section heading like "12. Help Center Data" into a clean URL slug ("help-center-data").
 */
export function slugifyPolicyHeading(text, stripLeadingNumber = true) {
  let clean = String(text || '').trim();
  if (stripLeadingNumber) {
    clean = clean.replace(/^\d+\.\s*/, '');
  }
  return clean
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Assigns anchor IDs and scroll margins to all <h2> section titles inside containerRef,
 * scrolls smoothly when URL #hash matches any title (explicit id, slug, or numbered slug),
 * and adds a subtle hover "#" anchor button on each heading to jump/update the URL hash.
 */
export function usePolicyHashScroll(containerRef) {
  const { hash } = useLocation();

  // Assign deterministic IDs, scroll offset, and interactive # anchor links on mount
  useEffect(() => {
    const container = containerRef?.current;
    if (!container) return;

    const headings = Array.from(container.querySelectorAll('h2'));
    const usedIds = new Set();
    const addedAnchors = [];

    headings.forEach((h2) => {
      h2.style.scrollMarginTop = '6rem';

      const rawText = h2.dataset.headingText || h2.textContent || '';
      h2.dataset.headingText = rawText;

      if (!h2.id) {
        let baseSlug = slugifyPolicyHeading(rawText, true) || slugifyPolicyHeading(rawText, false);
        if (baseSlug) {
          let candidate = baseSlug;
          let counter = 2;
          while (usedIds.has(candidate) || document.getElementById(candidate)) {
            candidate = `${baseSlug}-${counter++}`;
          }
          h2.id = candidate;
        }
      }
      if (h2.id) usedIds.add(h2.id);

      // Attach a subtle "#" anchor icon if not already present
      if (h2.id && !h2.querySelector('[data-policy-anchor]')) {
        h2.classList.add('group');
        const anchor = document.createElement('a');
        anchor.href = `#${h2.id}`;
        anchor.dataset.policyAnchor = 'true';
        anchor.title = `Link to ${rawText.trim()}`;
        anchor.setAttribute('aria-label', `Link to ${rawText.trim()}`);
        anchor.textContent = '#';
        anchor.className =
          'ml-2 text-blue-400 dark:text-blue-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity text-lg font-normal no-underline hover:text-blue-600 dark:hover:text-blue-300';
        anchor.addEventListener('click', (e) => {
          e.preventDefault();
          const targetHash = `#${h2.id}`;
          if (window.location.hash !== targetHash) {
            window.history.replaceState(null, '', targetHash);
          }
          h2.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        h2.appendChild(anchor);
        addedAnchors.push(anchor);
      }
    });

    return () => {
      addedAnchors.forEach((a) => a.remove());
    };
  }, [containerRef]);

  // Scroll smoothly whenever the route/window hash changes
  useEffect(() => {
    const rawHash = (hash || window.location.hash || '').replace(/^#/, '');
    if (!rawHash) return;

    const decoded = decodeURIComponent(rawHash).trim();
    const normalizedTarget = slugifyPolicyHeading(decoded, false);
    const unnumberedTarget = slugifyPolicyHeading(decoded, true);

    const scrollToTarget = () => {
      const container = containerRef?.current;
      let target = document.getElementById(decoded);

      if (!target && container) {
        const headings = Array.from(container.querySelectorAll('h2'));
        target = headings.find((h2) => {
          const text = h2.dataset.headingText || h2.textContent || '';
          const unnumbered = slugifyPolicyHeading(text, true);
          const numbered = slugifyPolicyHeading(text, false);
          return (
            h2.id?.toLowerCase() === decoded.toLowerCase() ||
            unnumbered === normalizedTarget ||
            unnumbered === unnumberedTarget ||
            numbered === normalizedTarget
          );
        });
      }

      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const timer = setTimeout(scrollToTarget, 100);
    return () => clearTimeout(timer);
  }, [hash, containerRef]);
}
