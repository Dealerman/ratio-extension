// Todo lo que Ratio sabe sobre el DOM de X vive acá: si X vuelve a cambiar su interfaz, se toca
// solo este archivo (y los fixtures de los tests). Estructura observada el 2026-11-27:
//
//   div[data-href="/usuario/status/ID"]          ← fila (en el detalle: div[data-navigation-stop], sin href)
//     article                                    ← en un repost hay otro article alrededor
//       a > div[dir=auto]  ·  a > span "@usuario"  ·  a[href="/usuario/status/ID"] (fecha)
//       button[aria-haspopup=menu]               ← "…"
//       div[dir=auto][lang]                      ← texto
//       div[data-slot=embedded-tweet-frame]      ← cita, con su propio article
//       div[role=group][aria-label] > div[data-engagement-action=reply|retweet|like] …

export const ARTICLE = 'article';
const EMBEDDED = '[data-slot="embedded-tweet-frame"]';
// Contenedor con el margen interno del post; el del detalle no tiene data-href.
const ROW = '[data-href], [data-navigation-stop]';
const METRICS_GROUP = '[role="group"][aria-label]';
const ACTION_CELL = ':scope > [data-engagement-action]';
const TEXT = 'div[dir="auto"][lang]';
const STATUS_PATH = /^\/\w+\/status\/(\d+)$/;

export interface PostLink {
  id: string;
  href: string;
}

/** El elemento pertenece a este artículo y no a una cita ni a un artículo anidado. */
export function ownedBy(article: Element, el: Element): boolean {
  return el.closest(ARTICLE) === article && !el.closest(`${EMBEDDED} *`);
}

function owned(article: Element, selector: string): Element[] {
  return [...article.querySelectorAll(selector)].filter((el) => ownedBy(article, el));
}

/**
 * Barra de acciones del post. Solo la tienen los posts propiamente dichos: ni las citas ni el
 * encabezado de un repost. Otros grupos (el reproductor de video) no tienen celdas de acción.
 */
export function actionBar(article: Element): Element | null {
  return owned(article, METRICS_GROUP).find((g) => g.querySelector(ACTION_CELL)) ?? null;
}

export function likeCell(bar: Element): Element | null {
  return bar.querySelector(':scope > [data-engagement-action="like"]');
}

/** Elemento que ocupa todo el post: la fila o el contenedor del detalle; si no hay, el article. */
export function postBox(article: HTMLElement): HTMLElement {
  const row = article.closest<HTMLElement>(ROW);
  return row && !row.matches(EMBEDDED) ? row : article;
}

/** Enlace de la fecha (los promocionados no tienen). Se ignoran los enlaces dentro del texto. */
export function dateLink(article: Element): PostLink | null {
  for (const a of owned(article, 'a[href*="/status/"]')) {
    const href = a.getAttribute('href') ?? '';
    const match = STATUS_PATH.exec(href);
    if (match && !a.closest(TEXT)) return { id: match[1], href };
  }
  return null;
}

/** ID y ruta del post: de la fila; si no hay fila, del enlace de la fecha. */
export function postLink(article: HTMLElement): PostLink | null {
  const href = postBox(article).getAttribute('data-href') ?? '';
  const match = STATUS_PATH.exec(href);
  return match ? { id: match[1], href } : dateLink(article);
}

export function authorElement(article: Element): Element | null {
  return owned(article, 'a div[dir="auto"]').find((el) => !el.closest(TEXT)) ?? null;
}

export function authorHandle(article: Element): string {
  const spans = owned(article, 'a span').filter((el) => !el.closest(TEXT));
  return spans.map((s) => s.textContent?.trim() ?? '').find((t) => /^@\w+$/.test(t)) ?? '';
}

export function textElement(article: Element): Element | null {
  return owned(article, TEXT)[0] ?? null;
}

/** Botón "…" del encabezado. Se reconoce sin su texto, que cambia con el idioma. */
export function menuButton(article: Element): Element | null {
  return owned(article, 'button[aria-haspopup="menu"]').find((b) => !b.closest('[role="group"]')) ?? null;
}

/** Lista de tarjetas de la columna derecha, y la de suscripción si está. */
export function sidebarCards(doc: Document): { list: Element; cards: Element[]; subscription: Element | null } | null {
  const first = [...doc.querySelectorAll('aside section')].find((s) => !s.closest('main'));
  const list = first?.parentElement;
  if (!list) return null;
  const cards = [...list.children].filter((c) => c.matches('section'));
  const subscription = cards.find((c) => c.querySelector('a[href*="premium"]')) ?? null;
  return { list, cards, subscription };
}
