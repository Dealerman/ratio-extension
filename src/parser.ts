// Lectura del aria-label de la barra de métricas de un post de X.
// Formato verificado (2026-09-28), con conteos exactos y sin separador de miles:
//   "145 replies, 193 reposts, 1136 likes, 89 bookmarks, 188084 views"
//   "43959 Responders, 76306 reposts, 635905 Me gusta, 32055 guardados y 38851309 vistas" (2026-12-01)
//   "52 respuestas, 15 reposts, 258 Me gusta, 176 elementos guardados, 39545 reproducciones"
// X omite las métricas en cero, así que una métrica ausente vale 0 solo si la etiqueta trae views.

export interface Metrics {
  replies: number;
  reposts: number;
  likes: number;
  bookmarks: number;
  views: number;
}

type MetricKey = keyof Metrics;

const TERMS: Record<string, MetricKey> = {
  reply: 'replies',
  replies: 'replies',
  respuesta: 'replies',
  respuestas: 'replies',
  responder: 'replies',
  responders: 'replies',
  repost: 'reposts',
  reposts: 'reposts',
  like: 'likes',
  likes: 'likes',
  'me gusta': 'likes',
  bookmark: 'bookmarks',
  bookmarks: 'bookmarks',
  'elemento guardado': 'bookmarks',
  'elementos guardados': 'bookmarks',
  guardado: 'bookmarks',
  guardados: 'bookmarks',
  view: 'views',
  views: 'views',
  reproducción: 'views',
  reproducciones: 'views',
  vista: 'views',
  vistas: 'views',
};

const PART = /^(\d+)\s+(\S.*)$/;

/**
 * Devuelve las métricas de la etiqueta, o null si no se puede leer con confianza:
 * sin views, con un término desconocido, un número no entero o una métrica repetida.
 */
export function parseMetricsLabel(label: string | null | undefined): Metrics | null {
  if (!label) return null;

  const found: Partial<Metrics> = {};
  for (const raw of label.split(/,|\s+y\s+|\s+and\s+/)) {
    const match = PART.exec(raw.trim());
    if (!match) return null;
    const key = TERMS[match[2].trim().toLowerCase()];
    if (!key || key in found) return null;
    found[key] = Number(match[1]);
  }

  if (found.views === undefined) return null;

  return {
    replies: found.replies ?? 0,
    reposts: found.reposts ?? 0,
    likes: found.likes ?? 0,
    bookmarks: found.bookmarks ?? 0,
    views: found.views,
  };
}
