# Desarrollo

Stack: TypeScript, Vite + `@crxjs/vite-plugin`, Manifest V3, Vitest + jsdom. Sin backend.

## Módulos (`src/`)

| Módulo | Responsabilidad |
| :--- | :--- |
| `parser.ts` | `parseMetricsLabel()`: lee el `aria-label` de la barra de métricas (inglés y español, singular y plural, con o sin conjunción final) y devuelve `{replies, reposts, likes, bookmarks, views}` o `null` si no es interpretable. |
| `ratio.ts` | Fórmula (`publicEngagementRate`) y regla de Top Post (`isWinPost`, `WIN_THRESHOLD = 4`, `WIN_MIN_VIEWS = 1000`). |
| `format.ts` | Idioma de la interfaz y formato de números y porcentajes. |
| `badge.ts` | Indicador, tooltip, etiqueta de Top Post, estilos y tema (claro/dim/oscuro). |
| `panel.ts` | Bloque lateral: posts vistos, interruptor de atenuado, lista y navegación. |
| `x-dom.ts` | **Todos los selectores del DOM de X.** Si X cambia su interfaz, se toca solo este archivo (y los fixtures de los tests). |
| `content.ts` | Punto de entrada: recorre los posts, aplica lo anterior y observa cambios con un `MutationObserver` con debounce. |

## Cómo se lee la página

- Un post es un `article` cuya barra `[role="group"][aria-label]` tiene celdas `[data-engagement-action]`. Las citas (`[data-slot="embedded-tweet-frame"]`) y el encabezado de un repost no cuentan.
- Las métricas salen del `aria-label` (X omite las que valen cero; sin visualizaciones no se muestra nada).
- El indicador se recalcula cuando cambia el `aria-label` o X recicla el nodo para otro post; las mutaciones propias se ignoran para no entrar en bucle.
- La lista de X es virtualizada: ocultar posts no funciona, por eso el filtro **atenúa**.

## Si X cambia su interfaz

1. Abrí x.com y contá, desde la consola, `article`, las barras `[role="group"][aria-label]` y los atributos `data-*` que cambiaron.
2. Actualizá los selectores en `src/x-dom.ts` y los fixtures de `tests/content.test.ts`, que deben parecerse al DOM real.
3. `npm test`, `npm run build`, recargá la extensión en `chrome://extensions`.

## Permisos

La extensión no pide ninguno: solo inyecta un content script en `https://x.com/*`. Agregar un permiso cambia lo que declara la política de privacidad; actualizala antes de publicar.
