import type { Metrics } from './parser';

/** Interacciones públicas del numerador: likes + reposts + respuestas + guardados. */
export function publicInteractions(m: Metrics): number {
  return m.likes + m.reposts + m.replies + m.bookmarks;
}

/**
 * Tasa de interacción pública = (likes + reposts + respuestas + guardados) / views × 100.
 * Devuelve null si el denominador es cero: sin resultado, no un 0 %.
 */
export function publicEngagementRate(m: Metrics): number | null {
  if (m.views <= 0) return null;
  return (publicInteractions(m) / m.views) * 100;
}

/** Umbral propio de Ratio para "Post Ganador". No es una medida de calidad de X. */
export const WIN_THRESHOLD = 4;

/**
 * Mínimo de views para calificar (decisión del 2026-09-28): con pocas views el ER es muy variable.
 * Con ER real de 4 %, 100 views pueden mostrar ~0-8 %; 1.000 views, ~2,8-5,2 %.
 */
export const WIN_MIN_VIEWS = 1000;

/**
 * Compara con el valor que se muestra (un decimal), para que "4,0 %" siempre cuente como ganador
 * y "3,96 %" (que se ve como 4,0 %) no quede afuera. Además exige un mínimo de views.
 */
export function isWinPost(rate: number, views: number): boolean {
  return views >= WIN_MIN_VIEWS && Math.round(rate * 10) / 10 >= WIN_THRESHOLD;
}
