// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scan, start } from '../src/content';
import { resetPanelState } from '../src/panel';

// Fixtures anonimizados con la estructura de X observada el 2026-11-27 (rediseño sin data-testid):
// fila div[data-href] > article, nombre en a > div[dir=auto], fecha sin <time>, texto en
// div[dir=auto][lang], cita en [data-slot=embedded-tweet-frame] y barra con data-engagement-action.
function post({
  id = '1000000000000000001',
  label = '145 replies, 193 reposts, 1136 likes, 89 bookmarks, 188084 views',
  promoted = false,
  quote = false,
  like = true,
  header = false,
  video = false,
  repost = false,
  focal = false,
} = {}): string {
  const href = `/usuario/status/${id}`;
  const date = promoted
    ? '<span><span>Anuncio</span></span>'
    : `<span><a data-base-ui-tooltip-trigger="" href="${href}">28 sept.</a></span>`;
  const name = `<div><a href="/usuario"><div dir="auto">Nombre ${id.slice(-1)}</div></a><span><a href="/usuario"><span>@usuario</span></a></span> ${focal ? '' : date}</div>`;
  const actions =
    '<div class="actions"><span><button data-slot="xds-button" aria-label="Explain this post"></button></span><button data-slot="xds-menu-trigger" aria-haspopup="menu" aria-label="More"></button></div>';
  const head = header ? `<div class="head">${name}${actions}</div>` : `<div>${name}</div>`;
  const text = `<div dir="auto" lang="es"><span>Texto del post ${id.slice(-1)}</span></div>`;
  const quoted = quote
    ? `<div role="link" tabindex="0" data-href="/otro/status/2000000000000000002" data-slot="embedded-tweet-frame"><article><a href="/otro"><div dir="auto">Citado</div></a><a href="/otro/status/2000000000000000002">1 h</a><div dir="auto" lang="es"><span>Texto citado</span></div></article></div>`
    : '';
  const player = video ? '<div role="group" aria-label="Seek slider"><button aria-haspopup="menu"></button></div>' : '';
  const stamp = focal ? `<div>${date}<a href="${href}/analytics">533K Views</a></div>` : '';
  const bar = `<div><div role="group" aria-label="${label}">${cells(like)}</div></div>`;
  let article = `<article>${head}${text}${player}${quoted}${stamp}${bar}</article>`;
  if (repost) article = `<article><div><a href="/otra_persona">Otra persona reposted</a></div>${article}</article>`;
  if (focal) return `<div class="focal" tabindex="0" data-navigation-stop="">${article}</div>`;
  return `<div role="link" tabindex="0" data-navigation-stop="" data-href="${href}"><a aria-hidden="true" href="${href}"></a>${article}</div>`;
}

// Celdas de la barra de acciones. Sin celda de like → caso de respaldo.
function cells(like: boolean): string {
  const cell = (action: string, inner = '<button></button>') =>
    `<div data-engagement-action="${action}">${inner}</div>`;
  return [
    cell('reply', '<a href="/compose/post"></a>'),
    cell('retweet', '<button data-slot="xds-menu-trigger" aria-haspopup="menu"></button>'),
    like ? cell('like', '<button aria-pressed="false"></button>') : '',
    '<div><a aria-label="View count" href="/usuario/status/1/analytics"></a></div>',
    '<div><button aria-label="Bookmark"></button></div>',
  ].join('');
}

function tip(badge: HTMLElement): string {
  return badge.querySelector('.ratio-pill')!.getAttribute('aria-label')!;
}

function badges(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.ratio-badge')];
}

beforeEach(() => {
  document.documentElement.lang = 'es';
  document.documentElement.removeAttribute('data-ratio-filter');
  document.body.innerHTML = '';
  history.replaceState(null, '', '/home');
  resetPanelState();
});

// Columna derecha como en X: buscador, tarjetas <section> (suscripción, noticias, tendencias) y footer.
function sidebar({ premium = true } = {}): string {
  return `<aside><div><div class="cards"><div class="search"></div>${
    premium ? '<section class="premium"><h2>Unlock the new X Subscription</h2><a href="/i/premium_sign_up">Get started</a></section>' : ''
  }<section class="news">Today’s News</section><section>Trending now</section><nav aria-label="Footer">Terms</nav></div></div></aside>`;
}

const row = () => document.querySelector<HTMLElement>('[data-href], .focal')!;

describe('scan', () => {
  it('agrega "IP x,x %" con tooltip según la spec', () => {
    document.body.innerHTML = post();
    scan();
    const [badge] = badges();
    expect(badges()).toHaveLength(1);
    expect(badge.textContent).toBe('IP 0,8 %');
    expect(badge.parentElement?.getAttribute('role')).toBe('group');
    expect(tip(badge)).toContain('Tasa de interacción pública (IP): 0,8 %');
    expect(tip(badge)).toContain(
      '(likes + reposts + respuestas + guardados) / reproducciones × 100',
    );
    expect(tip(badge)).toContain('Interacciones: 1563');
    expect(tip(badge)).toContain('Reproducciones: 188.084');
    expect(tip(badge)).toContain('No es el engagement total de X');
    expect(tip(badge)).not.toContain('promocionado');
  });

  it('usa "Public ER" en inglés', () => {
    document.documentElement.lang = 'en';
    document.body.innerHTML = post();
    scan();
    expect(badges()[0].textContent).toBe('Public ER 0.8%');
    expect(tip(badges()[0])).toContain('Public engagement rate (Public ER)');
  });

  it('no duplica al escanear varias veces', () => {
    document.body.innerHTML = post() + post({ id: '1000000000000000003' });
    scan();
    scan();
    scan();
    expect(badges()).toHaveLength(2);
  });

  it('recalcula cuando cambia la etiqueta', () => {
    document.body.innerHTML = post({ label: '10 likes, 1000 views' });
    scan();
    expect(badges()[0].textContent).toBe('IP 1,0 %');
    document.querySelector('[role="group"]')!.setAttribute('aria-label', '25 likes, 1000 views');
    scan();
    expect(badges()).toHaveLength(1);
    expect(badges()[0].textContent).toBe('IP 2,5 %');
  });

  it('recalcula si el nodo se recicla para otro post', () => {
    document.body.innerHTML = post({ id: '1', label: '10 likes, 1000 views' });
    scan();
    document.querySelector('[data-href]')!.setAttribute('data-href', '/otro/status/2');
    document.querySelector('[role="group"]')!.setAttribute('aria-label', '50 likes, 1000 views');
    scan();
    expect(badges()).toHaveLength(1);
    expect(badges()[0].textContent).toBe('IP 5,0 %');
  });

  it('sin views no muestra indicador y retira el anterior', () => {
    document.body.innerHTML = post({ label: '6 replies, 23 likes' });
    scan();
    expect(badges()).toHaveLength(0);

    document.body.innerHTML = post({ label: '6 replies, 23 likes, 5979 views' });
    scan();
    expect(badges()).toHaveLength(1);
    document.querySelector('[role="group"]')!.setAttribute('aria-label', '6 replies, 23 likes');
    scan();
    expect(badges()).toHaveLength(0);
  });

  it('views en cero no muestra indicador', () => {
    document.body.innerHTML = post({ label: '2 likes, 0 views' });
    scan();
    expect(badges()).toHaveLength(0);
  });

  it('post promocionado muestra indicador con la aclaración', () => {
    document.body.innerHTML = post({
      promoted: true,
      label: '52 respuestas, 15 reposts, 258 Me gusta, 176 elementos guardados, 39545 reproducciones',
    });
    scan();
    expect(badges()).toHaveLength(1);
    expect(badges()[0].textContent).toBe('IP 1,3 %');
    expect(tip(badges()[0])).toContain(
      'Post promocionado: las reproducciones incluyen alcance pago.',
    );
  });

  it('un post con cita usa solo la barra del principal', () => {
    document.body.innerHTML = post({ quote: true, label: '10 likes, 1000 views' });
    scan();
    expect(badges()).toHaveLength(1);
    expect(tip(badges()[0])).not.toContain('promocionado');
  });

  it('se ubica como celda a la derecha del like, sin sacar views', () => {
    document.body.innerHTML = post();
    scan();
    scan();
    const [badge] = badges();
    expect(badges()).toHaveLength(1);
    expect(badge.parentElement?.getAttribute('role')).toBe('group');
    expect(badge.previousElementSibling?.getAttribute('data-engagement-action')).toBe('like');
    expect(badge.nextElementSibling?.querySelector('[aria-label="View count"]')).not.toBeNull();
    expect(badge.classList.contains('ratio-inline')).toBe(true);
    expect(badge.querySelector('svg')).not.toBeNull();
  });

  it('sin celda de like, va debajo de la barra', () => {
    document.body.innerHTML = post({ like: false });
    scan();
    scan();
    expect(badges()).toHaveLength(1);
    expect(badges()[0].previousElementSibling?.getAttribute('role')).toBe('group');
  });

  it('recalcula en la celda sin duplicar al cambiar la etiqueta', () => {
    document.body.innerHTML = post({ label: '10 likes, 1000 views' });
    scan();
    document.querySelector('[role="group"]')!.setAttribute('aria-label', '40 likes, 1000 views');
    scan();
    expect(badges()).toHaveLength(1);
    expect(badges()[0].textContent).toBe('IP 4,0 %');
  });

  it('ignora el grupo del reproductor de video y usa la barra de acciones', () => {
    document.body.innerHTML = post({ video: true, header: true, label: '50 likes, 1000 views' });
    scan();
    expect(badges()).toHaveLength(1);
    expect(badges()[0].textContent).toBe('IP 5,0 %');
    expect(document.querySelector('.ratio-win-label')!.nextElementSibling?.className).toBe('actions');
  });

  it('un repost (article anidado) muestra un solo indicador y resalta la fila', () => {
    document.body.innerHTML = post({ repost: true, header: true, label: '50 likes, 1000 views' });
    scan();
    scan();
    expect(badges()).toHaveLength(1);
    expect(document.querySelectorAll('.ratio-win-label')).toHaveLength(1);
    expect(row().hasAttribute('data-ratio-win')).toBe(true);
    expect(row().getAttribute('data-ratio-id')).toBe('1000000000000000001');
  });

  it('post principal del detalle (sin fila): toma el ID del enlace de la fecha', () => {
    document.body.innerHTML = post({ focal: true, label: '50 likes, 1000 views' });
    scan();
    expect(badges()).toHaveLength(1);
    expect(row().getAttribute('data-ratio-id')).toBe('1000000000000000001');
    expect(row().hasAttribute('data-ratio-win')).toBe(true);
    expect(tip(badges()[0])).not.toContain('promocionado');
  });

  it('retira las marcas de una fila que deja de ser un post', () => {
    document.body.innerHTML = post({ label: '50 likes, 1000 views' });
    scan();
    document.querySelector('[role="group"]')!.remove();
    scan();
    expect(row().hasAttribute('data-ratio-win')).toBe(false);
    expect(row().hasAttribute('data-ratio-post')).toBe(false);
    expect(row().hasAttribute('data-ratio-id')).toBe(false);
  });

  it('Post Ganador: resalta el post y pone la etiqueta a la izquierda del "…"', () => {
    document.body.innerHTML = post({ header: true, label: '40 likes, 1000 views' });
    scan();
    scan();
    const labels = document.querySelectorAll('.ratio-win-label');
    expect(row().hasAttribute('data-ratio-win')).toBe(true);
    expect(labels).toHaveLength(1);
    expect(labels[0].textContent).toBe('Post Ganador');
    expect(labels[0].nextElementSibling?.querySelector('[aria-label="More"]')).not.toBeNull();
    expect(document.querySelector('.ratio-pill')!.hasAttribute('data-win')).toBe(true);
    expect(tip(badges()[0])).toContain(
      'Post Ganador: IP ≥ 4,0 % con al menos 1000 reproducciones (umbral propio de Ratio',
    );
  });

  it('Top Post en inglés', () => {
    document.documentElement.lang = 'en';
    document.body.innerHTML = post({ header: true, label: '50 likes, 1000 views' });
    scan();
    expect(document.querySelector('.ratio-win-label')!.textContent).toBe('Top Post');
  });

  it('por debajo de 4 % no resalta, y quita el resaltado si baja', () => {
    document.body.innerHTML = post({ header: true, label: '39 likes, 1000 views' });
    scan();
    expect(row().hasAttribute('data-ratio-win')).toBe(false);
    expect(document.querySelector('.ratio-win-label')).toBeNull();

    document.querySelector('[role="group"]')!.setAttribute('aria-label', '45 likes, 1000 views');
    scan();
    expect(document.querySelector('.ratio-win-label')).not.toBeNull();
    document.querySelector('[role="group"]')!.setAttribute('aria-label', '45 likes, 2000 views');
    scan();
    expect(row().hasAttribute('data-ratio-win')).toBe(false);
    expect(document.querySelector('.ratio-win-label')).toBeNull();
    expect(document.querySelector('.ratio-pill')!.hasAttribute('data-win')).toBe(false);
  });

  it('IP alta con menos de 1.000 views no es Post Ganador', () => {
    document.body.innerHTML = post({ header: true, label: '30 likes, 300 views' }); // 10 %
    scan();
    expect(badges()[0].textContent).toBe('IP 10,0 %');
    expect(row().hasAttribute('data-ratio-win')).toBe(false);
    expect(document.querySelector('.ratio-win-label')).toBeNull();
    expect(document.querySelector('.ratio-pill')!.hasAttribute('data-win')).toBe(false);
  });

  it('pasa a Post Ganador cuando llega a 1.000 views con IP ≥ 4 %', () => {
    document.body.innerHTML = post({ header: true, label: '45 likes, 900 views' });
    scan();
    expect(document.querySelector('.ratio-win-label')).toBeNull();
    document.querySelector('[role="group"]')!.setAttribute('aria-label', '50 likes, 1000 views');
    scan();
    expect(document.querySelector('.ratio-win-label')!.textContent).toBe('Post Ganador');
  });

  it('sin encabezado reconocible, la etiqueta flota arriba a la derecha', () => {
    document.body.innerHTML = post({ label: '60 likes, 1000 views' });
    scan();
    scan();
    const labels = document.querySelectorAll('.ratio-win-label');
    expect(labels).toHaveLength(1);
    expect(labels[0].classList.contains('ratio-float')).toBe(true);
    expect(labels[0].parentElement?.tagName).toBe('ARTICLE');
  });

  it('muestra el tooltip visual al pasar el mouse y lo oculta al salir', () => {
    document.body.innerHTML = post();
    scan();
    const pill = document.querySelector<HTMLElement>('.ratio-pill')!;
    pill.dispatchEvent(new MouseEvent('mouseenter'));
    const tooltip = document.querySelector<HTMLElement>('.ratio-tip')!;
    expect(tooltip.hasAttribute('data-open')).toBe(true);
    expect(tooltip.getAttribute('role')).toBe('tooltip');
    expect(tooltip.textContent).toContain('Tasa de interacción pública (IP)');
    expect(tooltip.textContent).toContain('0,8 %');
    expect(tooltip.textContent).toContain('Guardados89');
    pill.dispatchEvent(new MouseEvent('mouseleave'));
    expect(tooltip.hasAttribute('data-open')).toBe(false);
  });

  it('usa la fuente de X, no la del navegador', () => {
    document.body.innerHTML = post();
    scan();
    expect(document.getElementById('ratio-style')!.textContent).toContain('TwitterChirp');
  });

  it('el clic en el indicador no abre el post', () => {
    document.body.innerHTML = post();
    scan();
    const opened = vi.fn();
    document.querySelector('article')!.addEventListener('click', opened);
    document.querySelector<HTMLElement>('.ratio-pill')!.click();
    expect(opened).not.toHaveBeenCalled();
  });

  it('retira indicadores huérfanos', () => {
    document.body.innerHTML = post();
    scan();
    document.querySelector('[role="group"]')!.remove();
    scan();
    expect(badges()).toHaveLength(0);
  });
});

describe('start (observer con debounce)', () => {
  let observer: MutationObserver;

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    observer.disconnect();
    vi.useRealTimers();
  });

  it('actualiza tras un cambio de etiqueta y no entra en bucle', async () => {
    document.body.innerHTML = post({ label: '10 likes, 1000 views' });
    observer = start();
    expect(badges()[0].textContent).toBe('IP 1,0 %');

    document.querySelector('[role="group"]')!.setAttribute('aria-label', '30 likes, 1000 views');
    await Promise.resolve();
    vi.advanceTimersByTime(200);
    expect(badges()[0].textContent).toBe('IP 3,0 %');

    // Las mutaciones del propio indicador no programan otro escaneo.
    await Promise.resolve();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('procesa posts agregados por scroll', async () => {
    observer = start();
    document.body.insertAdjacentHTML('beforeend', post());
    await Promise.resolve();
    vi.advanceTimersByTime(200);
    expect(badges()).toHaveLength(1);
  });
});

describe('bloque Posts Ganadores', () => {
  const winner = () => post({ id: '1000000000000000007', header: true, label: '60 likes, 1000 views' });
  const loser = () => post({ id: '1000000000000000008', header: true, label: '10 likes, 1000 views' });

  it('se ubica entre la suscripción y Today’s News, una sola vez, con el contador', () => {
    document.body.innerHTML = sidebar() + winner() + loser();
    scan();
    scan();
    const panels = document.querySelectorAll('.ratio-panel');
    expect(panels).toHaveLength(1);
    expect(panels[0].previousElementSibling?.classList.contains('premium')).toBe(true);
    expect(panels[0].nextElementSibling?.classList.contains('news')).toBe(true);
    expect(panels[0].textContent).toContain('Posts Ganadores');
    expect(panels[0].textContent).toContain('IP ≥ 4,0 % y 1000+ reproducciones · 1 de 2 posts vistos');
    expect(panels[0].querySelector('.rp-list')).toBeNull();
  });

  it('el toggle atenúa los demás posts y muestra la lista de ganadores', () => {
    document.body.innerHTML = sidebar() + winner() + loser();
    scan();
    const sw = document.querySelector<HTMLButtonElement>('.rp-switch')!;
    expect(sw.getAttribute('aria-checked')).toBe('false');
    sw.click();
    expect(document.documentElement.hasAttribute('data-ratio-filter')).toBe(true);
    expect(document.querySelector('.rp-switch')!.getAttribute('aria-checked')).toBe('true');
    const items = document.querySelectorAll('.rp-item');
    expect(items).toHaveLength(1);
    expect(items[0].textContent).toContain('Nombre 7');
    expect(items[0].textContent).toContain('@usuario');
    expect(items[0].textContent).toContain('Texto del post 7');
    expect(items[0].textContent).toContain('6,0 %');

    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    expect(document.documentElement.hasAttribute('data-ratio-filter')).toBe(false);
    expect(document.querySelector('.rp-list')).toBeNull();
  });

  it('tocar un ganador lleva al post si sigue cargado', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    document.body.innerHTML = sidebar() + winner();
    scan();
    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    document.querySelector<HTMLElement>('.rp-item')!.click();
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(row().hasAttribute('data-ratio-flash')).toBe(true);
  });

  it('si X lo descargó, vuelve a la altura donde se vio y lo centra cuando reaparece', () => {
    vi.useFakeTimers();
    const scrollTo = vi.fn();
    const scrollIntoView = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    Element.prototype.scrollIntoView = scrollIntoView;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    document.body.innerHTML = sidebar() + winner();
    scan();
    const saved = row().outerHTML;
    row().remove(); // X lo descarga al scrollear
    scan();
    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    document.querySelector<HTMLElement>('.rp-item')!.click();
    expect(scrollTo).toHaveBeenCalledOnce();

    document.body.insertAdjacentHTML('beforeend', saved); // X lo vuelve a renderizar
    vi.advanceTimersByTime(200);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(row().hasAttribute('data-ratio-flash')).toBe(true);
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
    vi.useRealTimers();
  });

  it('si no reaparece, lo abre en otra pestaña', () => {
    vi.useFakeTimers();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    document.body.innerHTML = sidebar() + winner();
    scan();
    row().remove();
    scan();
    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    document.querySelector<HTMLElement>('.rp-item')!.click();
    vi.advanceTimersByTime(3000);
    expect(open).toHaveBeenCalledWith('https://x.com/usuario/status/1000000000000000007', '_blank', 'noopener');
    open.mockRestore();
    vi.useRealTimers();
  });

  it('con la pestaña oculta no vence el plazo: no abre una pestaña de más', () => {
    vi.useFakeTimers();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.body.innerHTML = sidebar() + winner();
    scan();
    const saved = row().outerHTML;
    row().remove();
    scan();
    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    document.querySelector<HTMLElement>('.rp-item')!.click();
    vi.advanceTimersByTime(10_000); // oculta: el plazo no corre
    expect(open).not.toHaveBeenCalled();

    visibility.mockReturnValue('visible');
    document.body.insertAdjacentHTML('beforeend', saved); // al volver, X lo renderiza
    vi.advanceTimersByTime(200);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
    visibility.mockRestore();
    open.mockRestore();
    vi.useRealTimers();
  });

  it('si se vio en otra página, lo abre en otra pestaña sin scrollear', () => {
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    document.body.innerHTML = sidebar() + winner();
    scan();
    row().remove();
    history.pushState(null, '', '/otro_perfil');
    scan();
    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    document.querySelector<HTMLElement>('.rp-item')!.click();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledOnce();
    open.mockRestore();
  });

  it('en el detalle de un post no atenúa', () => {
    document.body.innerHTML = sidebar() + winner() + loser();
    scan();
    document.querySelector<HTMLButtonElement>('.rp-switch')!.click();
    expect(document.documentElement.hasAttribute('data-ratio-filter')).toBe(true);
    history.pushState(null, '', '/usuario/status/1000000000000000007');
    scan();
    expect(document.documentElement.hasAttribute('data-ratio-filter')).toBe(false);
  });

  it('sin tarjeta de suscripción, va antes de la primera tarjeta', () => {
    document.body.innerHTML = sidebar({ premium: false }) + winner();
    scan();
    expect(document.querySelector('.ratio-panel')!.nextElementSibling?.classList.contains('news')).toBe(true);
  });

  it('sin columna lateral no hay bloque', () => {
    document.body.innerHTML = winner();
    scan();
    expect(document.querySelector('.ratio-panel')).toBeNull();
  });
});
