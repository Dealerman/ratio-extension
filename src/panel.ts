// Bloque lateral "Posts Ganadores": contador de la sesión, lista de ganadores y toggle que atenúa
// en el timeline los posts que no ganan. Todo en memoria: se reinicia al recargar la página.
import { ensureStyles } from './badge';
import { formatCount, formatPercent, type Lang } from './format';
import { isWinPost, WIN_MIN_VIEWS, WIN_THRESHOLD } from './ratio';
import { sidebarCards } from './x-dom';

export const PANEL_CLASS = 'ratio-panel';
export const FILTER_ATTR = 'data-ratio-filter';
const STYLE_ID = 'ratio-panel-style';
const MAX_ITEMS = 20;

export interface SeenPost {
  id: string;
  name: string;
  handle: string;
  text: string;
  url: string;
  rate: number;
  views: number;
  /** Página y altura (px desde el inicio del documento) donde se vio: sirve para volver a él. */
  path: string;
  y: number;
}

const seen = new Map<string, SeenPost>();
let filterOn = false;
let lastRender = '';

/** Registra o actualiza un post leído en esta sesión (las métricas cambian en vivo). */
export function registerPost(post: SeenPost): void {
  seen.set(post.id, post);
}

export function winners(): SeenPost[] {
  return [...seen.values()].filter((p) => isWinPost(p.rate, p.views)).sort((a, b) => b.rate - a.rate);
}

export function isFilterOn(): boolean {
  return filterOn;
}

/** Solo para tests: vuelve al estado inicial de la sesión. */
export function resetPanelState(): void {
  seen.clear();
  filterOn = false;
  lastRender = '';
}

const COPY = {
  es: {
    title: 'Posts Ganadores',
    toggle: 'Solo ganadores',
    summary: (w: number, n: number, t: string, v: string) =>
      `IP ≥ ${t} y ${v}+ reproducciones · ${w} de ${n} posts vistos`,
    empty: 'Todavía no hay Posts Ganadores en esta sesión.',
    dimmed: 'Los demás posts se atenúan en el timeline.',
    noText: '(sin texto)',
  },
  en: {
    title: 'Top Posts',
    toggle: 'Top Posts only',
    summary: (w: number, n: number, t: string, v: string) =>
      `Public ER ≥ ${t} and ${v}+ views · ${w} of ${n} posts seen`,
    empty: 'No Top Posts in this session yet.',
    dimmed: 'Other posts are dimmed in the timeline.',
    noText: '(no text)',
  },
} as const;

const CSS = `
.${PANEL_CLASS}{box-sizing:border-box;flex:none;padding:12px 16px;border:1px solid var(--ratio-line);border-radius:16px;
color:var(--ratio-fg);font-family:TwitterChirp,-apple-system,system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
-webkit-font-smoothing:antialiased;font-size:15px;line-height:20px}
.${PANEL_CLASS} .rp-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.${PANEL_CLASS} .rp-title{font-size:20px;line-height:24px;font-weight:800}
.${PANEL_CLASS} .rp-summary,.${PANEL_CLASS} .rp-hint,.${PANEL_CLASS} .rp-empty{color:var(--ratio-muted);font-size:13px;line-height:16px;margin-top:4px}
.${PANEL_CLASS} .rp-switch{position:relative;flex:none;width:40px;height:24px;border:0;border-radius:9999px;padding:0;cursor:pointer;
background:var(--ratio-line);transition:background-color .2s}
.${PANEL_CLASS} .rp-switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;
box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .2s}
.${PANEL_CLASS} .rp-switch[aria-checked=true]{background:var(--ratio-win)}
.${PANEL_CLASS} .rp-switch[aria-checked=true]::after{transform:translateX(16px)}
.${PANEL_CLASS} .rp-switch:focus-visible{outline:2px solid var(--ratio-win);outline-offset:2px}
.${PANEL_CLASS} .rp-toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px;font-weight:700}
.${PANEL_CLASS} .rp-list{list-style:none;margin:8px -16px 0;padding:0;max-height:320px;overflow-y:auto}
.${PANEL_CLASS} .rp-item{display:flex;gap:12px;align-items:center;padding:8px 16px;cursor:pointer;transition:background-color .2s}
.${PANEL_CLASS} .rp-item:hover,.${PANEL_CLASS} .rp-item:focus-visible{background:var(--ratio-hover);outline:none}
.${PANEL_CLASS} .rp-body{min-width:0;flex:1}
.${PANEL_CLASS} .rp-author{font-size:13px;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.${PANEL_CLASS} .rp-author b{font-weight:700}
.${PANEL_CLASS} .rp-author span{color:var(--ratio-muted)}
.${PANEL_CLASS} .rp-text{font-size:13px;line-height:16px;color:var(--ratio-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.${PANEL_CLASS} .rp-rate{flex:none;font-size:13px;font-weight:700;color:var(--ratio-win);font-variant-numeric:tabular-nums}
html[${FILTER_ATTR}] [data-ratio-post]:not([data-ratio-win]){opacity:.25;transition:opacity .2s}
[data-ratio-flash]{animation:ratio-flash 1.2s ease-out}
@keyframes ratio-flash{0%{box-shadow:inset 0 0 0 2px var(--ratio-win)}100%{box-shadow:inset 3px 0 0 var(--ratio-win)}}
`;

function ensurePanelStyles(doc: Document): void {
  ensureStyles(doc);
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  (doc.head ?? doc.documentElement).append(style);
}

/** Punto de inserción: después de la tarjeta de suscripción, o antes de la primera tarjeta. */
function findSlot(doc: Document): { list: Element; before: Element | null } | null {
  const sidebar = sidebarCards(doc);
  if (!sidebar) return null;
  const { list, cards, subscription } = sidebar;
  if (!subscription) return { list, before: cards[0] };
  let next = subscription.nextElementSibling;
  if (next?.classList.contains(PANEL_CLASS)) next = next.nextElementSibling;
  return { list, before: next };
}

function node<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

const FIND_TIMEOUT_MS = 2500;
const FIND_STEP_MS = 100;

function findArticle(doc: Document, id: string): HTMLElement | null {
  return doc.querySelector<HTMLElement>(`[data-ratio-id="${id}"]`);
}

function focusArticle(article: HTMLElement): void {
  article.scrollIntoView({ block: 'center', behavior: 'smooth' });
  article.removeAttribute('data-ratio-flash');
  void article.offsetWidth; // reinicia la animación
  article.setAttribute('data-ratio-flash', '');
}

/**
 * Lleva al post: si sigue en el DOM, scroll directo. Si X lo descargó (lista virtualizada) y estamos
 * en la página donde se vio, salta a esa altura y espera a que X lo vuelva a renderizar. Si no
 * aparece, o se vio en otra página, lo abre en otra pestaña: un enlace común recargaría X y
 * perdería la lista de la sesión.
 */
function goToPost(doc: Document, post: SeenPost): void {
  const view = doc.defaultView;
  const openApart = () => view?.open(post.url, '_blank', 'noopener');
  const article = findArticle(doc, post.id);
  if (article) return focusArticle(article);
  if (!view || view.location.pathname !== post.path) return void openApart();

  view.scrollTo({ top: Math.max(0, post.y - view.innerHeight / 3), behavior: 'auto' });
  let waited = 0;
  const timer = view.setInterval(() => {
    const found = findArticle(doc, post.id);
    // Con la pestaña oculta, X no renderiza y Chrome frena los temporizadores: ese tiempo no cuenta,
    // así no se abre una pestaña de más cuando el post igual va a aparecer.
    if (doc.visibilityState !== 'hidden') waited += FIND_STEP_MS;
    if (found || waited >= FIND_TIMEOUT_MS) {
      view.clearInterval(timer);
      if (found) focusArticle(found);
      else openApart();
    }
  }, FIND_STEP_MS);
}

function render(doc: Document, panel: HTMLElement, lang: Lang, onToggle: () => void): void {
  const c = COPY[lang];
  const list = winners();

  const head = node(doc, 'div', 'rp-head');
  head.append(node(doc, 'div', 'rp-title', c.title));

  const toggleRow = node(doc, 'div', 'rp-toggle-row');
  const toggleId = 'ratio-filter-label';
  const label = node(doc, 'span', '', c.toggle);
  label.id = toggleId;
  const sw = node(doc, 'button', 'rp-switch');
  sw.type = 'button';
  sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-checked', String(filterOn));
  sw.setAttribute('aria-labelledby', toggleId);
  sw.addEventListener('click', () => {
    filterOn = !filterOn;
    onToggle();
  });
  toggleRow.append(label, sw);

  const children: HTMLElement[] = [
    head,
    node(doc, 'div', 'rp-summary', c.summary(
        list.length,
        seen.size,
        formatPercent(WIN_THRESHOLD, lang),
        formatCount(WIN_MIN_VIEWS, lang),
      )),
    toggleRow,
  ];

  if (filterOn) {
    children.push(node(doc, 'div', 'rp-hint', c.dimmed));
    if (list.length === 0) {
      children.push(node(doc, 'div', 'rp-empty', c.empty));
    } else {
      const ul = node(doc, 'ul', 'rp-list');
      for (const post of list.slice(0, MAX_ITEMS)) {
        const li = node(doc, 'li', 'rp-item');
        li.tabIndex = 0;
        li.setAttribute('role', 'link');
        const body = node(doc, 'div', 'rp-body');
        const author = node(doc, 'div', 'rp-author');
        author.append(node(doc, 'b', '', post.name), ' ', node(doc, 'span', '', post.handle));
        body.append(author, node(doc, 'div', 'rp-text', post.text || c.noText));
        li.append(body, node(doc, 'span', 'rp-rate', formatPercent(post.rate, lang)));
        li.addEventListener('click', () => goToPost(doc, post));
        li.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            goToPost(doc, post);
          }
        });
        ul.append(li);
      }
      children.push(ul);
    }
  }
  panel.replaceChildren(...children);
}

/** En el detalle de un post no se atenúa: el post principal y sus respuestas se leen completos. */
function syncFilter(doc: Document): void {
  const path = doc.defaultView?.location.pathname ?? '';
  const apply = filterOn && !path.includes('/status/');
  if (doc.documentElement.hasAttribute(FILTER_ATTR) !== apply) {
    doc.documentElement.toggleAttribute(FILTER_ATTR, apply);
  }
}

/** Crea, ubica y actualiza el bloque. Idempotente; solo redibuja si cambió el contenido. */
export function updatePanel(doc: Document, lang: Lang): void {
  syncFilter(doc);
  const slot = findSlot(doc);
  let panel = doc.querySelector<HTMLElement>(`.${PANEL_CLASS}`);
  if (!slot) {
    panel?.remove();
    lastRender = '';
    return;
  }
  ensurePanelStyles(doc);
  if (!panel) {
    panel = node(doc, 'div', PANEL_CLASS);
    panel.setAttribute('role', 'region');
    lastRender = '';
  }
  if (panel.parentElement !== slot.list || panel.nextElementSibling !== slot.before) {
    slot.list.insertBefore(panel, slot.before);
  }

  const state = JSON.stringify([
    lang,
    filterOn,
    seen.size,
    winners().slice(0, MAX_ITEMS).map((p) => [p.id, p.rate.toFixed(1), p.text, p.name]),
  ]);
  if (state === lastRender) return;
  lastRender = state;
  panel.setAttribute('aria-label', COPY[lang].title);
  render(doc, panel, lang, () => {
    lastRender = '';
    updatePanel(doc, lang);
  });
}
