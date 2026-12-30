import React from 'react';
import YoutubeTvPlayer from './YoutubeTvPlayer.tsx';
import UploadedVideoTvPlayer from './UploadedVideoTvPlayer.tsx';
import LocalVideoTvPlayer from './LocalVideoTvPlayer.tsx';
import { TvFitText } from './TvFitText.tsx';
import { isLocalVideoRef, localVideoName } from '../utils/localVideoFolder.ts';
import { resolveActiveVideoUrl } from '../utils/tvSlideVideo.ts';
import { slideTextLayout } from '../utils/tvSlideText.ts';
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

const TvSlidePage: React.FC<TvSlidePageProps> = ({ slide, fullscreen = false }) => {
  const t = slide.slideType;

  if (t === 'image' && slide.mediaUrl) {
    const fit = imgFitClass(slide.mediaObjectFit);
    if (fullscreen) {
      return (
        <div className="absolute inset-0 bg-black">
          <img src={slide.mediaUrl} alt={slide.title || 'Imagem'} className={`h-full w-full ${fit}`} />
        </div>
      );
    }
    return (
      <div className="flex-1 flex items-center justify-center min-h-0 px-6 py-4">
        <img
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
    const layout = slideTextLayout(slide);
    return (
      <div className="flex-1 flex flex-col items-stretch justify-center min-h-0 w-full overflow-hidden px-[4vw] gap-8">
        <TvFitText
          as="h2"
          text={slide.goalLabel || slide.title || 'Meta'}
          size={layout.titleFontSize}
          min={18}
          align={layout.textAlign}
          className="shrink-0 font-black text-white uppercase tracking-tight"
        />
        <div className="w-full max-w-3xl space-y-4 self-center">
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
        {layout.body ? (
          <TvFitText
            as="p"
            text={layout.body}
            size={layout.bodyFontSize}
            min={12}
            align={layout.textAlign}
            className="shrink-0 text-zinc-400 font-medium"
          />
        ) : null}
      </div>
    );
  }

  const isAlert = t === 'alert';
  const layout = slideTextLayout(slide);
  return (
    <div
      className={`flex-1 flex flex-col justify-center min-h-0 w-full overflow-hidden px-[4vw] gap-6 ${
        isAlert ? 'animate-pulse' : ''
      }`}
    >
      <TvFitText
        as="h2"
        text={slide.title || (isAlert ? 'Alerta' : 'Aviso')}
        size={layout.titleFontSize}
        min={18}
        align={layout.textAlign}
        className={`shrink-0 font-black uppercase ${isAlert ? 'text-red-400' : 'text-yellow-400'}`}
      />
      {layout.body ? (
        <TvFitText
          as="p"
          text={layout.body}
          size={layout.bodyFontSize}
          min={12}
          align={layout.textAlign}
          className="shrink-0 text-zinc-200 font-medium"
        />
      ) : null}
    </div>
  );
};

export default TvSlidePage;
