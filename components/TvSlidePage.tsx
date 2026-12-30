import React, { useEffect, useState } from 'react';
import YoutubeTvPlayer from './YoutubeTvPlayer.tsx';
import UploadedVideoTvPlayer from './UploadedVideoTvPlayer.tsx';
import LocalVideoTvPlayer from './LocalVideoTvPlayer.tsx';
import { TvFitTextBlock } from './TvFitText.tsx';
import { isLocalVideoRef, localVideoName } from '../utils/localVideoFolder.ts';
import { resolveActiveVideoUrl } from '../utils/tvSlideVideo.ts';
import { slideTextLayout, stripTvMarkers } from '../utils/tvSlideText.ts';
import type { TvSlide } from '../types.ts';

interface TvSlidePageProps {
  slide: TvSlide;
  /** Mídia ocupa a tela toda (sem cabeçalho/bordas). */
  fullscreen?: boolean;
}

function imgFitClass(fit: TvSlide['mediaObjectFit']): string {
  switch (fit) {
    case 'cover':
      return 'object-cover';
    case 'fill':
      return 'object-fill';
    default:
      return 'object-contain';
  }
}

function formatMoney(n: number): string {
  try {
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  } catch {
    return String(n);
  }
}

/** Extrai o ID de qualquer URL comum do YouTube. */
function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  try {
    const u = new URL(url);
    const v = u.searchParams.get('v');
    if (v && /^[\w-]{11}$/.test(v)) return v;
  } catch {
    /* ignore */
  }
  return null;
}

/** Sem filtro, opacidade ou mistura: a TV mostra as cores do arquivo. */
const NEUTRAL_IMAGE_STYLE: React.CSSProperties = {
  filter: 'none',
  opacity: 1,
  mixBlendMode: 'normal',
  forcedColorAdjust: 'none',
};

const IMAGE_RETRY_LIMIT = 3;

function TvSlideImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!failed || attempt >= IMAGE_RETRY_LIMIT) return;
    const id = window.setTimeout(() => {
      setFailed(false);
      setAttempt((n) => n + 1);
    }, 2500 * (attempt + 1));
    return () => window.clearTimeout(id);
  }, [failed, attempt]);

  return (
    <img
      key={attempt}
      src={src}
      alt={alt}
      className={className}
      data-tv-slide-image="true"
      style={NEUTRAL_IMAGE_STYLE}
      onError={() => setFailed(true)}
    />
  );
}

const TvSlidePage: React.FC<TvSlidePageProps> = ({ slide, fullscreen = false }) => {
  const t = slide.slideType;

  if (t === 'image' && slide.mediaUrl) {
    const fit = imgFitClass(slide.mediaObjectFit);
    if (fullscreen) {
      return (
        <div className="absolute inset-0 bg-black">
          <TvSlideImage key={slide.mediaUrl} src={slide.mediaUrl} alt={slide.title || 'Imagem'} className={`h-full w-full ${fit}`} />
        </div>
      );
    }
    return (
      <div className="flex-1 flex items-center justify-center min-h-0 px-6 py-4">
        <TvSlideImage
          key={slide.mediaUrl}
          src={slide.mediaUrl}
          alt={slide.title || 'Imagem'}
          className={`max-w-full max-h-full ${fit} rounded-2xl border border-white/10 shadow-2xl`}
        />
      </div>
    );
  }

  if (t === 'video') {
    /** Um único vídeo por visita ao slide — a rotação da playlist é feita no App ao paginar. */
    const mediaUrl = resolveActiveVideoUrl(slide);
    if (!mediaUrl) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-8 text-center">
          <p className="text-xl font-black text-amber-300">Vídeo não configurado</p>
          <p className="max-w-lg text-sm font-semibold text-zinc-400">
            No painel de gestão, abra o slide de vídeo e adicione pelo menos um arquivo na rotação.
          </p>
        </div>
      );
    }
    const isYoutube = /youtube\.com|youtu\.be/.test(mediaUrl);
    if (isYoutube) {
      const id = extractYoutubeId(mediaUrl);
      if (!id) {
        return (
          <div className="flex-1 flex items-center justify-center text-red-400/90 font-bold px-6">
            Link do YouTube inválido
          </div>
        );
      }
      if (fullscreen) {
        return (
          <div className="absolute inset-0 bg-black">
            <YoutubeTvPlayer videoId={id} title={slide.title || 'Vídeo'} />
          </div>
        );
      }
      return (
        <div className="relative flex-1 min-h-0 w-full flex flex-col">
          <div className="relative flex-1 min-h-[50vh] w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
            <YoutubeTvPlayer videoId={id} title={slide.title || 'Vídeo'} />
          </div>
        </div>
      );
    }
    const videoFit = slide.mediaObjectFit ?? 'contain';
    const player = isLocalVideoRef(mediaUrl) ? (
      <LocalVideoTvPlayer key={mediaUrl} name={localVideoName(mediaUrl)} objectFit={videoFit} />
    ) : (
      <UploadedVideoTvPlayer key={mediaUrl} src={mediaUrl} objectFit={videoFit} />
    );
    if (fullscreen) {
      return <div className="absolute inset-0 bg-black">{player}</div>;
    }
    return (
      <div className="relative flex-1 min-h-0 w-full flex flex-col">
        <div className="relative flex-1 min-h-[50vh] w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
          {player}
        </div>
      </div>
    );
  }

  if (t === 'goal') {
    const cur = slide.goalCurrent ?? 0;
    const tgt = slide.goalTarget ?? 1;
    const pct = tgt > 0 ? Math.min(100, Math.max(0, (cur / tgt) * 100)) : 0;
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-0 px-10 gap-8">
        <h2 className="text-4xl md:text-6xl font-black text-white text-center uppercase tracking-tight">
          {stripTvMarkers(slide.goalLabel || slide.title) || 'Meta'}
        </h2>
        <div className="w-full max-w-3xl space-y-4">
          {slide.goalShowValues === true ? (
            <div className="flex justify-between text-yellow-400 font-black text-2xl md:text-4xl gap-4">
              <span className="min-w-0 truncate">{formatMoney(cur)}</span>
              <span className="text-white/40 shrink-0">/</span>
              <span className="min-w-0 truncate text-right">{formatMoney(tgt)}</span>
            </div>
          ) : (
            <p className="text-center text-5xl md:text-7xl font-black tabular-nums text-yellow-400">{Math.round(pct)}%</p>
          )}
          <div className="h-6 rounded-full bg-white/10 overflow-hidden border border-white/20">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-yellow-400 to-orange-500 transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        {stripTvMarkers(slide.body) ? <p className="text-zinc-400 text-center text-lg max-w-2xl">{stripTvMarkers(slide.body)}</p> : null}
      </div>
    );
  }

  const isAlert = t === 'alert';
  const layout = slideTextLayout(slide);
  return (
    <TvFitTextBlock
      title={stripTvMarkers(slide.title) || (isAlert ? 'Alerta' : 'Aviso')}
      body={layout.body}
      titleSize={layout.titleFontSize}
      bodySize={layout.bodyFontSize}
      align={layout.textAlign}
      className={isAlert ? 'animate-pulse' : ''}
      titleClassName={`font-black uppercase ${isAlert ? 'text-red-400' : 'text-yellow-400'}`}
      bodyClassName="text-zinc-200 font-medium"
    />
  );
};

export default TvSlidePage;
