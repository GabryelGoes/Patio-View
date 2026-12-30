import React, { useLayoutEffect, useRef } from 'react';
import type { TvTextAlign } from '../utils/tvSlideText.ts';

export function TvFitText({
  as,
  text,
  size,
  min,
  align,
  className,
}: {
  as: 'h2' | 'p';
  text: string;
  size: number;
  min: number;
  align: TvTextAlign;
  className?: string;
}) {
  const ref = useRef<HTMLHeadingElement | HTMLParagraphElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.closest('main') ?? el.parentElement;
    const fit = () => {
      let px = size;
      el.style.fontSize = `${px}px`;
      el.style.lineHeight = '1.15';
      const limit = box ?? el;
      const overflows = () => {
        if (limit.scrollHeight > limit.clientHeight + 1 || limit.scrollWidth > limit.clientWidth + 1) return true;
        if (el.scrollWidth > el.clientWidth + 2) return true;
        if (el.scrollHeight > el.clientHeight + 2) return true;
        const bounds = limit.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        if (rect.bottom > bounds.bottom + 1 || rect.right > bounds.right + 1) return true;
        const sibling = el.previousElementSibling ?? el.nextElementSibling;
        if (sibling && (sibling.tagName === 'H2' || sibling.tagName === 'P')) {
          const other = sibling.getBoundingClientRect();
          if (el.tagName === 'P' && other.bottom > rect.top + 1) return true;
          if (el.tagName === 'H2' && rect.bottom > other.top + 1) return true;
        }
        return false;
      };
      let guard = 0;
      while (guard < 120 && px > min && overflows()) {
        px -= 1;
        el.style.fontSize = `${px}px`;
        guard += 1;
      }
    };
    fit();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (box) observer?.observe(box);
    window.addEventListener('resize', fit);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [text, size, min, align]);

  const Tag = as;
  return (
    <Tag
      ref={ref as never}
      className={className}
      style={{
        textAlign: align,
        width: '100%',
        maxWidth: '100%',
        overflowWrap: 'anywhere',
        wordBreak: 'break-word',
        whiteSpace: 'pre-wrap',
      }}
    >
      {text}
    </Tag>
  );
}
