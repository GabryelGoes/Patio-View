import type { TvSlide } from '../types.ts';

export type TvTextAlign = 'left' | 'center' | 'right' | 'justify';

const ALIGN_RE = /\[\[tv_text_align:(left|center|right|justify)\]\]/i;
const TITLE_SIZE_RE = /\[\[tv_title_size:(\d{1,3})\]\]/i;
const BODY_SIZE_RE = /\[\[tv_body_size:(\d{1,3})\]\]/i;
const MARKER_RE =
  /\[\[tv_fullscreen_image\]\]|\[\[tv_text_align:(?:left|center|right|justify)\]\]|\[\[tv_title_size:\d{1,3}\]\]|\[\[tv_body_size:\d{1,3}\]\]/gi;

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function alignOf(value: unknown): TvTextAlign {
  const s = String(value ?? '')
    .trim()
    .toLowerCase();
  if (s === 'left' || s === 'right' || s === 'justify' || s === 'center') return s;
  return 'center';
}

/** Lê alinhamento e tamanho da playlist; marcadores no body são só reserva. */
export function slideTextLayout(slide: TvSlide): {
  body: string;
  textAlign: TvTextAlign;
  titleFontSize: number;
  bodyFontSize: number;
} {
  const raw = String(slide.body ?? '');
  const alignMatch = raw.match(ALIGN_RE);
  const titleMatch = raw.match(TITLE_SIZE_RE);
  const bodyMatch = raw.match(BODY_SIZE_RE);
  return {
    body: raw.replace(MARKER_RE, '').replace(/^\s+|\s+$/g, ''),
    textAlign: alignOf(slide.textAlign ?? alignMatch?.[1]),
    titleFontSize: clamp(slide.titleFontSize ?? titleMatch?.[1], 72, 28, 140),
    bodyFontSize: clamp(slide.bodyFontSize ?? bodyMatch?.[1], 30, 16, 80),
  };
}
