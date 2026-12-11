import { parseMetricsLabel, type Metrics } from './parser';
import { isWinPost, publicEngagementRate } from './ratio';
import { detectLang, type Lang } from './format';
import { registerPost, updatePanel } from './panel';
import {
  BADGE_CLASS,
  OWN_SELECTOR,
  WIN_LABEL_CLASS,
  createBadge,
  createWinLabel,
  hideOrphanTooltip,
  hideTooltip,
  renderBadge,
  renderWinLabel,
  syncTheme,
} from './badge';
import {
  ARTICLE,
  actionBar,
  authorElement,
  authorHandle,
  dateLink,
  likeCell,
  menuButton,
  ownedBy,
  postBox,
  postLink,
  textElement,
} from './x-dom';

const AD_MARKERS = new Set(['Ad', 'Anuncio', 'Promoted', 'Promocionado']);
const DEBOUNCE_MS = 150;
const POST_ATTRS = ['data-ratio-post', 'data-ratio-win', 'data-ratio-id', 'data-ratio-flash'];

interface Post {
  group: Element;
  label: string;
  metrics: Metrics;
  id: string | null;
  promoted: boolean;
}

/** Autor y comienzo del texto, para la lista de Posts Ganadores. */
function registerSeen(article: HTMLElement, rate: number, views: number): void {
  const link = postLink(article);
  if (!link) return;
  const box = postBox(article);
  const view = article.ownerDocument.defaultView;
  const handle = authorHandle(article);
  const text = (textElement(article)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  registerPost({
    id: link.id,
    name: authorElement(article)?.textContent?.trim() || handle,
    handle,
    text: text.length > 90 ? `${text.slice(0, 90)}…` : text,
    url: new URL(link.href, 'https://x.com').href,
    rate,
    views,
    path: view?.location.pathname ?? '',
    y: box.getBoundingClientRect().top + (view?.scrollY ?? 0),
  });
  if (box.dataset.ratioId !== link.id) box.dataset.ratioId = link.id;
}

function hasAdMarker(article: Element): boolean {
  for (const el of article.querySelectorAll('span, div')) {
    if (el.childElementCount === 0 && AD_MARKERS.has(el.textContent?.trim() ?? '')) return true;
  }
  return false;
}

export function readPost(article: HTMLElement): Post | null {
  const group = actionBar(article);
  const label = group?.getAttribute('aria-label') ?? '';
  const metrics = parseMetricsLabel(label);
  if (!group || !metrics) return null;

  const id = postLink(article)?.id ?? null;
  return { group, label, metrics, id, promoted: !dateLink(article) && hasAdMarker(article) };
}

/** Botón "…" del encabezado y su contenedor directo en la fila del nombre. */
function headerSlot(article: Element): Element | null {
  const menu = menuButton(article);
  const name = authorElement(article);
  if (!menu || !name) return null;
  let slot: Element = menu;
  while (slot.parentElement && !slot.parentElement.contains(name)) slot = slot.parentElement;
  return slot.parentElement ? slot : null;
}

/** Resaltado verde y etiqueta "Post Ganador" / "Top Post". Idempotente. */
function applyWin(article: HTMLElement, win: boolean, lang: Lang): void {
  const box = postBox(article);
  const labels = [...article.querySelectorAll<HTMLElement>(`.${WIN_LABEL_CLASS}`)].filter((l) =>
    ownedBy(article, l),
  );
  if (!win) {
    labels.forEach((l) => l.remove());
    box.removeAttribute('data-ratio-win');
    return;
  }
  if (!box.hasAttribute('data-ratio-win')) box.setAttribute('data-ratio-win', '');

  // A la izquierda del "…"; si no se reconoce el encabezado, flotando arriba a la derecha.
  const slot = headerSlot(article);
  const prev = slot?.previousElementSibling;
  let label =
    slot && prev instanceof HTMLElement && prev.classList.contains(WIN_LABEL_CLASS)
      ? prev
      : !slot
        ? (labels.find((l) => l.parentElement === article) ?? null)
        : null;
  labels.filter((l) => l !== label).forEach((l) => l.remove());
  if (!label) {
    label = createWinLabel(article.ownerDocument, lang, !slot);
    if (slot) slot.before(label);
    else article.append(label);
  }
  renderWinLabel(label, lang);
}

function processPost(article: HTMLElement, lang: Lang): void {
  const box = postBox(article);
  if (!box.hasAttribute('data-ratio-post')) box.setAttribute('data-ratio-post', '');
  const post = readPost(article);
  const rate = post ? publicEngagementRate(post.metrics) : null;
  const badges = [...article.querySelectorAll<HTMLElement>(`.${BADGE_CLASS}`)].filter((b) =>
    ownedBy(article, b),
  );

  if (!post || rate === null) {
    badges.forEach((b) => b.remove());
    applyWin(article, false, lang);
    box.removeAttribute('data-ratio-id');
    return;
  }
  const win = isWinPost(rate, post.metrics.views);
  applyWin(article, win, lang);
  registerSeen(article, rate, post.metrics.views);

  // Posición preferida: celda propia a la derecha del like. Sin celda de like, debajo de la barra.
  const anchor = likeCell(post.group) ?? post.group;
  const next = anchor.nextElementSibling;
  let badge = next instanceof HTMLElement && next.classList.contains(BADGE_CLASS) ? next : null;
  badges.filter((b) => b !== badge).forEach((b) => b.remove());
  if (!badge) {
    badge = createBadge(article.ownerDocument, anchor !== post.group);
    anchor.after(badge);
  }

  // Clave = ID del post + lectura actual: recalcula si cambia cualquiera, incluso con nodos reciclados.
  const key = [post.id ?? '', post.label, lang, post.promoted].join('|');
  if (badge.dataset.ratioKey !== key) {
    renderBadge(badge, { metrics: post.metrics, rate, promoted: post.promoted, win, lang });
    badge.dataset.ratioKey = key;
  }
}

/** Agrega, actualiza o retira indicadores en todos los posts visibles. Idempotente. */
export function scan(doc: Document = document): void {
  const lang = detectLang(doc);
  syncTheme(doc);
  const posts = [...doc.querySelectorAll<HTMLElement>(ARTICLE)].filter((a) => actionBar(a));
  posts.forEach((article) => processPost(article, lang));

  // X recicla nodos: se retiran las marcas de los que dejaron de ser un post.
  const boxes = new Set(posts.map(postBox));
  doc.querySelectorAll<HTMLElement>('[data-ratio-post]').forEach((el) => {
    if (!boxes.has(el)) POST_ATTRS.forEach((attr) => el.removeAttribute(attr));
  });

  // Indicadores huérfanos: su barra de métricas desapareció o el nodo se recicló fuera de un post.
  doc.querySelectorAll(`.${BADGE_CLASS}`).forEach((badge) => {
    const article = badge.closest<HTMLElement>(ARTICLE);
    const bar = article && actionBar(article);
    const inBar = bar && badge.parentElement === bar;
    const belowBar = bar && badge.previousElementSibling === bar;
    if (!(inBar || belowBar)) badge.remove();
  });
  doc.querySelectorAll(`.${WIN_LABEL_CLASS}`).forEach((l) => {
    if (!l.closest('[data-ratio-win]')) l.remove();
  });
  hideOrphanTooltip();
  updatePanel(doc, lang);
}

function isOwnNode(node: Node): boolean {
  return node instanceof Element && node.matches(OWN_SELECTOR);
}

/** Mutaciones causadas por el propio indicador: se ignoran para no entrar en bucle. */
function isOwnMutation(record: MutationRecord): boolean {
  const target = record.target instanceof Element ? record.target : record.target.parentElement;
  if (target?.closest(OWN_SELECTOR)) return true;
  if (record.type !== 'childList') return false;
  const nodes = [...record.addedNodes, ...record.removedNodes];
  return nodes.length > 0 && nodes.every(isOwnNode);
}

export function start(doc: Document = document): MutationObserver {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new MutationObserver((records) => {
    if (records.every(isOwnMutation)) return;
    clearTimeout(timer);
    timer = setTimeout(() => scan(doc), DEBOUNCE_MS);
  });
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-label', 'data-href'],
  });
  // El tooltip usa position:fixed; al desplazarse quedaría flotando fuera de lugar.
  doc.defaultView?.addEventListener('scroll', hideTooltip, { passive: true, capture: true });
  scan(doc);
  return observer;
}

if (import.meta.env.MODE !== 'test') start();
