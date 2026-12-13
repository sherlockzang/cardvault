import { useEffect, useRef, useState } from 'react';

// Filter and sort the full collection, but only mount the next rows when
// approaching the end of the current ones. A real button supports keyboard use.
export function usePageSlice<T>(items: T[], size: number) {
  const [page, setPage] = useState({ items, count: size });
  const trigger = useRef<HTMLButtonElement>(null);
  const count = page.items === items ? page.count : size;
  const more = count < items.length;
  const next = () => setPage({ items, count: count + size });

  useEffect(() => {
    const node = trigger.current;
    if (!node || !more || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setPage({ items, count: count + size });
      }
    }, { rootMargin: '650px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [items, count, size, more]);
  return { rows: items.slice(0, count), more, trigger, next };
}
