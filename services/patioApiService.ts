/**
 * Serviço que consome a API do sistema principal para o painel do pátio (ordens de serviço).
 */

import { WorkshopData, Vehicle, Stage, TvSlide, TvWeeklyGoal } from '../types';
import { normalizeTvChimeConfig, type TvChimeScheduleConfig } from '../utils/tvChimeSchedule';
import { attachSlideGoalPeriod, normalizePlaylistGoal } from '../utils/tvHeaderGoals';
import { tvDisplayImageUrl } from '../utils/tvSlideText';

const getEnv = (key: string): string =>
  (import.meta as any).env?.[key] ?? '';

const API_BASE = getEnv('VITE_API_BASE').replace(/\/+$/, '');

/** Token de leitura da TV (deve casar com TV_API_TOKEN no servidor). Opcional. */
const TV_TOKEN = getEnv('VITE_TV_TOKEN').trim();

/** Headers de autenticação para as chamadas da TV (envia o token se configurado). */
const tvHeaders = (): Record<string, string> =>
  TV_TOKEN ? { Authorization: `Bearer ${TV_TOKEN}` } : {};

/** Mapeia status da API (snake_case) para o tipo Stage usado no app (nomes para exibição). */
const STATUS_TO_STAGE: Record<string, Stage> = {
  AGUARDANDO_AVALIACAO: 'Aguardando Avaliação',
  AVALIACAO_TECNICA: 'Avaliação Técnica',
  AGUARDANDO_APROVACAO: 'Aguardando Aprovação',
  ORCAMENTO_APROVADO: 'Orçamento Aprovado',
  AGUARDANDO_PECAS: 'Aguardando Peças',
  PECAS_DISPONIVEIS: 'Peças Disponíveis',
  EM_SERVICO: 'Em Serviço',
  FASE_DE_TESTE: 'Fase de Teste',
  FINALIZADO: 'Finalizado',
  GARANTIA: 'Garantia',
  ORCAMENTO_NAO_APROVADO: 'Orçamento Não Aprovado',
};

function mapStatusToStage(status: string): Stage {
  return STATUS_TO_STAGE[status] ?? 'Aguardando Avaliação';
}

/** Resposta de um item de GET /api/service-orders (snake_case). */
interface ServiceOrderRow {
  id: string;
  os_number?: number;
  customer_id?: string;
  vehicle_model?: string | null;
  module_identification?: string | null;
  plate?: string | null;
  mileage_km?: number | null;
  delivery_date?: string | null;
  issue_description?: string | null;
  status: string;
  assigned_technician?: string | null;
  assigned_technician_name?: string | null;
  garantia_tag?: boolean;
  /**
   * Saída Temporária: OS aberta, mas o veículo está fora do pátio.
   * A API envia o booleano da coluna `temporarily_absent`.
   */
  temporarily_absent?: boolean | null;
  order_type?: 'vehicle' | 'module';
  created_at?: string;
  updated_at?: string;
  /** Nome do cliente (enriquecido pelo backend na listagem). */
  customer_name?: string | null;
  customers?: { id: string; name?: string; phone?: string } | null;
}

/**
 * A TV do pátio mostra só quem está no pátio.
 * Cancelados e veículos em Saída Temporária (ausentes) ficam de fora,
 * no mesmo critério do quadro principal do sistema.
 */
function isPresentOnPatio(row: ServiceOrderRow): boolean {
  if (row.status === 'CANCELLED') return false;
  return row.temporarily_absent !== true;
}

function formatDeliveryDate(value: string | null | undefined): string {
  if (!value) return '---';
  try {
    return new Date(value).toLocaleDateString('pt-BR');
  } catch {
    return '---';
  }
}

/** Interpreta data de entrega (YYYY-MM-DD ou ISO) como data local, sem mudança de fuso. */
function parseDeliveryDateLocal(value: string | null | undefined): Date | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const s = value.trim();
  const datePart = s.slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const [, y, m, d] = match.map(Number);
    return new Date(y, m - 1, d); // meia-noite no fuso local
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? undefined : d;
}

function formatLastActivity(value: string | null | undefined): string {
  if (!value) return '--:--';
  try {
    return new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

/** Retorna apenas o primeiro nome (primeira palavra) do cliente. */
function firstNameOnly(fullName: string | null | undefined): string {
  const name = (fullName ?? '').trim();
  if (!name) return 'Cliente';
  const first = name.split(/\s+/)[0];
  return first || 'Cliente';
}

/** Normaliza um slide da playlist (API envia pinImmediate; aceita pin_immediate se vier). */
function normalizeTvSlide(raw: Record<string, unknown>): TvSlide {
  const base = raw as unknown as TvSlide;
  const pin = base.pinImmediate === true || raw.pin_immediate === true;
  const mediaPlaylist = Array.isArray(raw.mediaPlaylist)
    ? (raw.mediaPlaylist as unknown[]).map((u) => String(u).trim()).filter(Boolean)
    : Array.isArray(raw.media_playlist)
      ? (raw.media_playlist as unknown[]).map((u) => String(u).trim()).filter(Boolean)
      : base.mediaPlaylist;
  if (base.slideType === 'image') {
    return {
      ...base,
      pinImmediate: pin,
      mediaUrl: tvDisplayImageUrl(base.mediaUrl || mediaPlaylist?.[0], API_BASE),
      mediaPlaylist: mediaPlaylist?.map((u) => tvDisplayImageUrl(u, API_BASE) ?? u),
    };
  }
  return attachSlideGoalPeriod({ ...base, pinImmediate: pin, mediaPlaylist }, raw);
}

async function fetchTvPlaylist(): Promise<{
  tvSlides: TvSlide[];
  weeklyGoal: TvWeeklyGoal | null;
  monthlyGoal: TvWeeklyGoal | null;
  chimeSchedule: TvChimeScheduleConfig | null;
}> {
  const empty = { tvSlides: [], weeklyGoal: null, monthlyGoal: null, chimeSchedule: null };
  if (!API_BASE) return empty;
  try {
    const res = await fetch(`${API_BASE}/tv/playlist?scope=patio`, { cache: 'no-store', headers: tvHeaders() });
    if (!res.ok) return empty;
    const data = await res.json();
    const slides = Array.isArray(data.slides)
      ? (data.slides as Record<string, unknown>[]).map(normalizeTvSlide)
      : [];
    const weeklyGoal = normalizePlaylistGoal(data.weeklyGoal, 'weekly');
    const monthlyGoal = normalizePlaylistGoal(data.monthlyGoal ?? data.monthly_goal, 'monthly');
    const chimeSchedule = normalizeTvChimeConfig(data.chimeSchedule ?? null);
    return { tvSlides: slides, weeklyGoal, monthlyGoal, chimeSchedule };
  } catch {
    return empty;
  }
}

export async function fetchWorkshopData(): Promise<WorkshopData> {
  if (!API_BASE) {
    console.warn('VITE_API_BASE não configurada.');
    return {
      boardName: 'Configurar VITE_API_BASE no ambiente',
      vehicles: [],
      tvSlides: [],
      weeklyGoal: null,
      monthlyGoal: null,
      chimeSchedule: null,
    };
  }

  try {
    const params = new URLSearchParams();
    params.set('orderType', 'vehicle'); // só veículos no pátio
    const url = `${API_BASE}/service-orders?${params.toString()}`;
    const [res, tvBundle] = await Promise.all([fetch(url, { headers: tvHeaders() }), fetchTvPlaylist()]);

    if (!res.ok) {
      const text = await res.text();
      console.error('API service-orders error:', res.status, text);
      return {
        boardName: 'Erro de Conexão',
        vehicles: [],
        tvSlides: tvBundle.tvSlides,
        weeklyGoal: tvBundle.weeklyGoal,
        monthlyGoal: tvBundle.monthlyGoal,
        chimeSchedule: tvBundle.chimeSchedule,
      };
    }

    const rows: ServiceOrderRow[] = await res.json();
    const vehicles: Vehicle[] = rows
      .filter(isPresentOnPatio)
      .map((row) => {
        const customerName = firstNameOnly(row.customer_name ?? row.customers?.name);
        const model = row.order_type === 'module'
          ? (row.module_identification || row.vehicle_model || 'Módulo')
          : (row.vehicle_model || row.module_identification || 'Veículo');
        const deliveryDate = formatDeliveryDate(row.delivery_date);
        const rawDue = parseDeliveryDateLocal(row.delivery_date);

        return {
          id: row.id,
          model,
          plate: row.plate ?? '---',
          client: customerName,
          stage: mapStatusToStage(row.status),
          deliveryDate,
          rawDueDate: rawDue,
          mechanic: (row.assigned_technician_name || row.assigned_technician || 'Pátio').trim() || 'Pátio',
          lastActivity: formatLastActivity(row.updated_at ?? row.created_at),
          registeredAt: row.created_at,
          garantiaTag: row.garantia_tag === true,
        };
      });

    return {
      boardName: 'Rei do ABS • Gestão de Pátio',
      vehicles,
      tvSlides: tvBundle.tvSlides,
      weeklyGoal: tvBundle.weeklyGoal,
      monthlyGoal: tvBundle.monthlyGoal,
      chimeSchedule: tvBundle.chimeSchedule,
    };
  } catch (err) {
    console.error('Erro ao buscar dados do pátio:', err);
    return {
      boardName: 'Erro de Conexão',
      vehicles: [],
      tvSlides: [],
      weeklyGoal: null,
      monthlyGoal: null,
      chimeSchedule: null,
    };
  }
}
