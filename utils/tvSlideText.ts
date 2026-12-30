import type { TvSlide } from '../types.ts';

export type TvTextAlign = 'left' | 'center' | 'right' | 'justify';

const ALIGN_RE = /\[\[tv_text_align:(left|center|right|justify)\]\]/i;
const TITLE_SIZE_RE = /\[\[tv_title_size:(\d{1,3})\]\]/i;
const BODY_SIZE_RE = /\[\[tv_body_size:(\d{1,3})\]\]/i;
const MARKER_RE = /\[\[tv_[a-z0-9_]+(?::[^\]\n]*)?\]\]/gi;

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  if (value == null || value === '') return fallback;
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

/** Remove marcadores internos de layout, inclusive com valor inválido. */
export function stripTvMarkers(raw: unknown): string {
  let text = String(raw ?? '');
  for (let prev = ''; prev !== text; ) {
    prev = text;
    text = text.replace(MARKER_RE, '');
  }
  return text.trim();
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
    body: stripTvMarkers(raw),
    textAlign: alignOf(slide.textAlign ?? alignMatch?.[1]),
    titleFontSize: clamp(slide.titleFontSize ?? titleMatch?.[1], 72, 28, 140),
    bodyFontSize: clamp(slide.bodyFontSize ?? bodyMatch?.[1], 30, 16, 80),
  };
}

/** HEIC que ainda vier cru da API passa pela conversão em JPEG do servidor. */
export function tvDisplayImageUrl(url: string | null | undefined, apiBase: string): string | null {
  const value = String(url ?? '').trim();
  if (!value) return null;
  if (value.includes('/api/tv/heic-preview?')) return value;
  if (!apiBase || !/^https:\/\/[^/]+\.supabase\.co\/[^?#]*\.hei[cf](?:[?#]|$)/i.test(value)) return value;
  return `${apiBase.replace(/\/+$/, '')}/tv/heic-preview?url=${encodeURIComponent(value)}`;
}
