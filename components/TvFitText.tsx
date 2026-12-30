import React, { useLayoutEffect, useRef } from 'react';
import type { TvTextAlign } from '../utils/tvSlideText.ts';

const MIN_SCALE = 0.1;

/** Reduz título e texto na mesma proporção até o bloco caber na área. */
function fitTextBlock(box: HTMLElement, title: HTMLElement, body: HTMLElement | null, titleSize: number, bodySize: number) {
  const apply = (scale: number) => {
    title.style.fontSize = `${Math.max(8, Math.floor(titleSize * scale * 10) / 10)}px`;
    if (body) body.style.fontSize = `${Math.max(8, Math.floor(bodySize * scale * 10) / 10)}px`;
  };
  const fits = () => {
    const style = window.getComputedStyle(box);
    const available = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const gap = body ? parseFloat(style.rowGap) || 0 : 0;
    const used = title.offsetHeight + (body ? body.offsetHeight : 0) + gap;
    return used <= available && title.scrollWidth <= title.clientWidth + 1 && (!body || body.scrollWidth <= body.clientWidth + 1);
  };
  apply(1);
  if (fits()) return;
  let low = MIN_SCALE;
  let high = 1;
  for (let i = 0; i < 10; i++) {
    const mid = (low + high) / 2;
    apply(mid);
    if (fits()) low = mid;
    else high = mid;
  }
  apply(low);
}

export function TvFitTextBlock({
  title,
  body,
  titleSize,
  bodySize,
  align,
  titleClassName,
  bodyClassName,
  className,
}: {
  title: string;
  body: string;
  titleSize: number;
  bodySize: number;
  align: TvTextAlign;
  titleClassName?: string;
  bodyClassName?: string;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const titleEl = titleRef.current;
    if (!box || !titleEl) return;
    let active = true;
    const fit = () => {
      if (active) fitTextBlock(box, titleEl, bodyRef.current, titleSize, bodySize);
    };
    fit();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    observer?.observe(box);
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    document.fonts?.addEventListener?.('loadingdone', fit);
    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener('resize', fit);
      document.fonts?.removeEventListener?.('loadingdone', fit);
    };
  }, [title, body, titleSize, bodySize, align]);

  const textStyle: React.CSSProperties = {
    textAlign: align,
    width: '100%',
    maxWidth: '100%',
    flex: '0 0 auto',
    margin: 0,
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    whiteSpace: 'pre-wrap',
  };

  return (
    <div
      ref={boxRef}
      data-tv-text-layout="native"
      className={className}
      style={{
        flex: '1 1 0%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'center',
        minHeight: 0,
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
        padding: '2vh 4vw',
        gap: '24px',
      }}
    >
      <h2 ref={titleRef} className={titleClassName} style={{ ...textStyle, lineHeight: 1.15 }}>
        {title}
      </h2>
      {body ? (
        <p ref={bodyRef} className={bodyClassName} style={{ ...textStyle, lineHeight: 1.35 }}>
          {body}
        </p>
      ) : null}
    </div>
  );
}
