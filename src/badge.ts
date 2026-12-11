import type { Metrics } from './parser';
import { publicInteractions, WIN_MIN_VIEWS, WIN_THRESHOLD } from './ratio';
import { formatCount, formatPercent, type Lang } from './format';

export const BADGE_CLASS = 'ratio-badge';
/** Nodos creados por Ratio: sus mutaciones no deben disparar otro escaneo. */
export const WIN_LABEL_CLASS = 'ratio-win-label';
export const OWN_SELECTOR =
  '.ratio-badge, .ratio-tip, #ratio-style, .ratio-win-label, .ratio-panel, #ratio-panel-style';
const PILL_CLASS = 'ratio-pill';
const TIP_CLASS = 'ratio-tip';
const STYLE_ID = 'ratio-style';

export interface BadgeData {
  metrics: Metrics;
  rate: number;
  promoted: boolean;
  win: boolean;
  lang: Lang;
}

const COPY = {
  es: {
    short: 'IP',
    name: 'Tasa de interacción pública',
    formula: '(likes + reposts + respuestas + guardados) / reproducciones × 100',
    likes: 'Me gusta',
    reposts: 'Reposts',
    replies: 'Respuestas',
    bookmarks: 'Guardados',
    total: 'Interacciones',
    views: 'Reproducciones',
    note: 'No es el engagement total de X: ese incluye clics y otras interacciones que no son públicas.',
    promoted: 'Post promocionado: las reproducciones incluyen alcance pago.',
    win: 'Post Ganador',
    winNote: (t: string, v: string) =>
      `Post Ganador: IP ≥ ${t} con al menos ${v} reproducciones (umbral propio de Ratio, no una medida de calidad de X).`,
  },
  en: {
    short: 'Public ER',
    name: 'Public engagement rate',
    formula: '(likes + reposts + replies + bookmarks) / views × 100',
    likes: 'Likes',
    reposts: 'Reposts',
    replies: 'Replies',
    bookmarks: 'Bookmarks',
    total: 'Interactions',
    views: 'Views',
    note: "Not X's total engagement: that also counts clicks and other non-public interactions.",
    promoted: 'Promoted post: views include paid reach.',
    win: 'Top Post',
    winNote: (t: string, v: string) =>
      `Top Post: Public ER ≥ ${t} with at least ${v} views (Ratio's own threshold, not an X quality measure).`,
  },
} as const;

interface TooltipContent {
  title: string;
  value: string;
  formula: string;
  rows: [string, string][];
  total: [string, string];
  views: [string, string];
  notes: string[];
}

function winNoteFor(lang: Lang): string {
  return COPY[lang].winNote(formatPercent(WIN_THRESHOLD, lang), formatCount(WIN_MIN_VIEWS, lang));
}

export function tooltipContent({ metrics: m, rate, promoted, win, lang }: BadgeData): TooltipContent {
  const c = COPY[lang];
  const n = (v: number) => formatCount(v, lang);
  return {
    title: `${c.name} (${c.short})`,
    value: formatPercent(rate, lang),
    formula: c.formula,
    rows: [
      [c.likes, n(m.likes)],
      [c.reposts, n(m.reposts)],
      [c.replies, n(m.replies)],
      [c.bookmarks, n(m.bookmarks)],
    ],
    total: [c.total, n(publicInteractions(m))],
    views: [c.views, n(m.views)],
    notes: [
      ...(win ? [winNoteFor(lang)] : []),
      ...(promoted ? [c.promoted] : []),
      c.note,
    ],
  };
}

/** Versión en texto plano del tooltip, para lectores de pantalla. */
export function badgeTooltip(data: BadgeData): string {
  const t = tooltipContent(data);
  return [
    `${t.title}: ${t.value}`,
    t.formula,
    ...[...t.rows, t.total, t.views].map(([k, v]) => `${k}: ${v}`),
    ...t.notes,
  ].join('\n');
}

// --- Estilos ---------------------------------------------------------------

// Paletas de X: claro, dim y oscuro. Se elige según el fondo real de la página.
type Theme = 'light' | 'dim' | 'dark';

export function detectTheme(doc: Document = document): Theme {
  const bg = doc.body ? getComputedStyle(doc.body).backgroundColor : '';
  const [r = 255, g = 255, b = 255] = (bg.match(/\d+/g) ?? []).map(Number);
  if (r === 21 && g === 32 && b === 43) return 'dim';
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 128 ? 'light' : 'dark';
}

const CSS = `
:root{--ratio-win:#00875a;--ratio-win-tint:rgba(0,186,124,.08);--ratio-fg:#0f1419;--ratio-muted:#536471;--ratio-bg:#fff;--ratio-line:#eff3f4;--ratio-hover:rgba(83,100,113,.1);
--ratio-shadow:rgba(101,119,134,.2) 0 0 15px,rgba(101,119,134,.15) 0 0 3px 1px}
:root[data-ratio-theme=dim]{--ratio-win:#00ba7c;--ratio-win-tint:rgba(0,186,124,.1);--ratio-fg:#f7f9f9;--ratio-muted:#8b98a5;--ratio-bg:#15202b;--ratio-line:#38444d;--ratio-hover:rgba(139,152,165,.1);
--ratio-shadow:rgba(136,153,166,.2) 0 0 15px,rgba(136,153,166,.15) 0 0 3px 1px}
:root[data-ratio-theme=dark]{--ratio-win:#00ba7c;--ratio-win-tint:rgba(0,186,124,.1);--ratio-fg:#e7e9ea;--ratio-muted:#71767b;--ratio-bg:#000;--ratio-line:#2f3336;--ratio-hover:rgba(113,118,123,.1);
--ratio-shadow:rgba(255,255,255,.2) 0 0 15px,rgba(255,255,255,.15) 0 0 3px 1px}
.${BADGE_CLASS},.${TIP_CLASS}{font-family:TwitterChirp,-apple-system,system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.${BADGE_CLASS}{display:flex;justify-content:flex-end;margin-top:2px}
.${BADGE_CLASS}.ratio-inline{flex:1 1 0%;justify-content:flex-start;align-items:center;margin-top:0;min-width:0}
.${PILL_CLASS}{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;padding:2px 8px;border-radius:9999px;font-size:13px;line-height:16px;
color:var(--ratio-muted);cursor:default;transition:background-color .2s,color .2s;outline:none}
.${PILL_CLASS}:hover,.${PILL_CLASS}:focus-visible{background:var(--ratio-hover);color:var(--ratio-fg)}
.${PILL_CLASS} b{font-weight:600}
.ratio-inline .${PILL_CLASS}{margin-left:-8px}
/* En la barra no entra "Public ER": ícono + valor, como los contadores de X. El nombre va en el tooltip. */
.ratio-inline .ratio-label{display:none}
.${PILL_CLASS} svg{width:18.75px;height:18.75px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round}
[data-ratio-win]{position:relative;background-color:var(--ratio-win-tint);box-shadow:inset 3px 0 0 var(--ratio-win)}
.${PILL_CLASS}[data-win]{color:var(--ratio-win)}
.${WIN_LABEL_CLASS}{margin-left:auto;margin-right:8px;align-self:center;padding:2px 8px;border-radius:9999px;white-space:nowrap;
font-family:TwitterChirp,-apple-system,system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:16px;font-weight:700;
color:var(--ratio-win);background:var(--ratio-win-tint);box-shadow:inset 0 0 0 1px var(--ratio-win)}
.${WIN_LABEL_CLASS}.ratio-float{position:absolute;top:12px;right:48px;margin:0}
.${TIP_CLASS}{position:fixed;z-index:2147483647;width:304px;box-sizing:border-box;padding:12px 16px;border-radius:16px;
background:var(--ratio-bg);color:var(--ratio-fg);box-shadow:var(--ratio-shadow);font-size:13px;line-height:18px;pointer-events:none;
opacity:0;transform:translateY(2px);transition:opacity .12s,transform .12s}
.${TIP_CLASS}[data-open]{opacity:1;transform:none}
.${TIP_CLASS} .rt-head{font-size:15px;line-height:20px;font-weight:700}
.${TIP_CLASS} .rt-value{font-size:28px;line-height:32px;font-weight:800;margin-top:2px}
.${TIP_CLASS} .rt-muted{color:var(--ratio-muted)}
.${TIP_CLASS} .rt-formula{margin:4px 0 10px}
.${TIP_CLASS} .rt-row{display:flex;justify-content:space-between;gap:12px}
.${TIP_CLASS} .rt-row span:last-child{color:var(--ratio-fg)}
.${TIP_CLASS} .rt-sep{border-top:1px solid var(--ratio-line);margin-top:6px;padding-top:6px}
.${TIP_CLASS} .rt-strong{font-weight:700}
.${TIP_CLASS} .rt-note{margin-top:10px;font-size:12px;line-height:16px}
.${TIP_CLASS} .rt-note + .rt-note{margin-top:4px}
`;

export function ensureStyles(doc: Document): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  (doc.head ?? doc.documentElement).append(style);
}

/** Sincroniza el tema de X con las variables del indicador. Se llama en cada escaneo. */
export function syncTheme(doc: Document = document): void {
  const theme = detectTheme(doc);
  if (doc.documentElement.dataset.ratioTheme !== theme) doc.documentElement.dataset.ratioTheme = theme;
}

// --- Tooltip ---------------------------------------------------------------

const dataByPill = new WeakMap<HTMLElement, BadgeData>();
let tip: HTMLElement | null = null;
let tipOwner: HTMLElement | null = null;

function el(doc: Document, className: string, text?: string): HTMLElement {
  const e = doc.createElement('div');
  e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function row(doc: Document, [k, v]: [string, string], extra = ''): HTMLElement {
  const r = el(doc, `rt-row ${extra}`.trim());
  const key = doc.createElement('span');
  key.className = 'rt-muted';
  key.textContent = k;
  const val = doc.createElement('span');
  val.textContent = v;
  r.append(key, val);
  return r;
}

function fillTooltip(doc: Document, node: HTMLElement, data: BadgeData): void {
  const t = tooltipContent(data);
  node.replaceChildren(
    el(doc, 'rt-head', t.title),
    el(doc, 'rt-value', t.value),
    el(doc, 'rt-muted rt-formula', t.formula),
    ...t.rows.map((r) => row(doc, r)),
    row(doc, t.total, 'rt-sep rt-strong'),
    row(doc, t.views, 'rt-strong'),
    ...t.notes.map((n) => el(doc, 'rt-muted rt-note', n)),
  );
}

function positionTooltip(node: HTMLElement, anchor: HTMLElement): void {
  const view = anchor.ownerDocument.defaultView;
  const vw = view?.innerWidth ?? 1024;
  const a = anchor.getBoundingClientRect();
  const { width, height } = node.getBoundingClientRect();
  const gap = 8;
  const left = Math.min(Math.max(8, a.right - width), vw - width - 8);
  const above = a.top - height - gap;
  node.style.left = `${left}px`;
  node.style.top = `${above >= 8 ? above : a.bottom + gap}px`;
}

function showTooltip(pill: HTMLElement): void {
  const data = dataByPill.get(pill);
  if (!data) return;
  const doc = pill.ownerDocument;
  if (!tip || !tip.isConnected) {
    tip = el(doc, TIP_CLASS);
    tip.id = 'ratio-tip';
    tip.setAttribute('role', 'tooltip');
    doc.body.append(tip);
  }
  tipOwner = pill;
  fillTooltip(doc, tip, data);
  positionTooltip(tip, pill);
  tip.setAttribute('data-open', '');
}

export function hideTooltip(): void {
  tip?.removeAttribute('data-open');
  tipOwner = null;
}

/** El tooltip se cierra si su indicador desaparece (nodo reciclado o post fuera de la vista). */
export function hideOrphanTooltip(): void {
  if (tipOwner && !tipOwner.isConnected) hideTooltip();
}

// --- Indicador -------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Ícono de porcentaje, con el trazo de los íconos de X y distinto del de views. */
function percentIcon(doc: Document): SVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of [
    ['circle', { cx: '7', cy: '7', r: '2.5' }],
    ['circle', { cx: '17', cy: '17', r: '2.5' }],
    ['path', { d: 'M18.5 5.5l-13 13' }],
  ] as const) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.append(node);
  }
  return svg;
}

/** inline = celda de la barra de acciones, junto al like; si no, fila propia debajo de la barra. */
export function createBadge(doc: Document = document, inline = false): HTMLElement {
  ensureStyles(doc);
  const wrap = el(doc, inline ? `${BADGE_CLASS} ratio-inline` : BADGE_CLASS);
  const pill = doc.createElement('span');
  pill.className = PILL_CLASS;
  pill.tabIndex = 0;
  pill.setAttribute('aria-describedby', 'ratio-tip');
  pill.addEventListener('mouseenter', () => showTooltip(pill));
  pill.addEventListener('focus', () => showTooltip(pill));
  pill.addEventListener('mouseleave', hideTooltip);
  pill.addEventListener('blur', hideTooltip);
  // Evita que el clic abra el post: el artículo entero es un enlace.
  pill.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  wrap.append(pill);
  return wrap;
}

export function renderBadge(wrap: HTMLElement, data: BadgeData): void {
  const pill = wrap.querySelector<HTMLElement>(`.${PILL_CLASS}`);
  if (!pill) return;
  const doc = wrap.ownerDocument;
  const label = doc.createElement('span');
  label.className = 'ratio-label';
  label.textContent = COPY[data.lang].short;
  const value = doc.createElement('b');
  value.textContent = formatPercent(data.rate, data.lang);
  pill.replaceChildren(percentIcon(doc), label, ' ', value);
  pill.toggleAttribute('data-win', data.win);
  pill.setAttribute('aria-label', badgeTooltip(data));
  dataByPill.set(pill, data);
  if (tipOwner === pill && tip) fillTooltip(doc, tip, data);
}

// --- Etiqueta de Post Ganador ---------------------------------------------

/** float = sin fila de encabezado reconocible: se posiciona arriba a la derecha del artículo. */
export function createWinLabel(doc: Document, lang: Lang, float = false): HTMLElement {
  ensureStyles(doc);
  const label = doc.createElement('span');
  label.className = float ? `${WIN_LABEL_CLASS} ratio-float` : WIN_LABEL_CLASS;
  renderWinLabel(label, lang);
  return label;
}

export function renderWinLabel(label: HTMLElement, lang: Lang): void {
  const c = COPY[lang];
  if (label.textContent !== c.win) label.textContent = c.win;
  const note = winNoteFor(lang);
  if (label.getAttribute('aria-label') !== note) label.setAttribute('aria-label', note);
}
