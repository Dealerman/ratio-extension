# Ratio — tasa de interacción pública para X

Extensión de Chrome que muestra, junto a las métricas de cada post de X (Twitter), su **tasa de interacción pública** y resalta los posts que mejor rinden, para que los uses como referencia al escribir los tuyos.

![Ratio en el timeline de X](docs/images/timeline.png)

- **Sin permisos** más allá de leer `https://x.com/*`. No envía datos a ningún servidor, no usa cookies ni analítica. Todo se calcula en tu navegador. Ver [PRIVACY.md](PRIVACY.md).
- **Sin backend ni API de X:** lee las métricas que X ya muestra en la página.
- Interfaz en **español** e **inglés**, según el idioma de X. Temas claro, dim y oscuro.

> *English:* Ratio is a Chrome extension that shows the public engagement rate next to each X post and highlights the top performers. No permissions beyond x.com, no servers, everything runs locally. Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/ratio/eoaklfipnimfkfpfehlegoeogkgfabae) or build it yourself (clone, `npm install`, `npm run build`, then "Load unpacked" the `dist/` folder); the UI follows X's language (English/Spanish).

---

## Instalación

### Opción A — Chrome Web Store (recomendado)

Instalala desde la [ficha de Ratio en la Chrome Web Store](https://chromewebstore.google.com/detail/ratio/eoaklfipnimfkfpfehlegoeogkgfabae) con **Agregar a Chrome**. Se actualiza sola.

### Opción B — Compilarla desde el código

Requisitos: [Node.js](https://nodejs.org) 24 o superior.

1. Descargá el código: botón verde **Code → Download ZIP** en GitHub (y descomprimilo), o cloná el repositorio:

   ```bash
   git clone https://github.com/Dealerman/ratio-extension.git
   cd ratio-extension
   ```

2. Compilá la extensión:

   ```bash
   npm install
   npm run build
   ```

   Se genera la carpeta `dist/`. Guardala en un lugar que no vayas a borrar: Chrome la lee cada vez que abre.
3. Abrí `chrome://extensions` y activá **Modo de desarrollador** (arriba a la derecha).
4. Tocá **Cargar descomprimida** y elegí la carpeta `dist/`.
5. Abrí [x.com](https://x.com) y recargá la pestaña.

Tip: fijá la extensión desde el ícono de piezas de Chrome para verla siempre.

**Para actualizar:** `git pull` (o descargá el ZIP nuevo), `npm install`, `npm run build` y tocá el botón de recarga de Ratio en `chrome://extensions`.

---

## Qué hace

### 1. Indicador de tasa de interacción pública (IP)

En la barra de acciones de cada post, a la derecha del like, aparece el valor con un ícono de %:

```
💬 39   🔁 6   ♡ 321   % 3,6 %   📊 10 mil   🔖  ↥
```

```
IP = (likes + reposts + respuestas + guardados) / visualizaciones × 100
```

- Los datos salen del `aria-label` de la barra de métricas, que X expone con **conteos exactos**, no del texto abreviado ("1.1K").
- Si el post no tiene visualizaciones o la etiqueta no se puede leer con confianza, **no se muestra indicador** (desconocido, nunca cero).
- Al pasar el mouse, un tooltip muestra la fórmula y el desglose, con la aclaración de que **no es el engagement total de X** (que incluye clics y otras interacciones no públicas).
- En posts promocionados se aclara que las visualizaciones incluyen alcance pago.

### 2. Top Post

Un post califica si su IP (redondeada a un decimal) es **≥ 4 %** y tiene **al menos 1.000 visualizaciones**. Se resalta en verde con la etiqueta «Top Post» («Post Ganador» en español). Es un umbral propio de Ratio, **no una medida de calidad de X**. Con pocas visualizaciones la tasa es muy variable, por eso el mínimo.

### 3. Bloque lateral «Top Posts»

En la columna derecha de X: cuántos posts calificaron entre los vistos, un interruptor que **atenúa** los que no califican y la lista de los mejores ordenada por IP. Al hacer clic en uno, Ratio te lleva hasta ese post.

![Bloque Top Posts](docs/images/top-posts.png)

La lista vive en memoria: se reinicia al recargar X.

---

## Límites conocidos

- **X puede cambiar su página** en cualquier momento. Ratio depende de atributos que X no garantiza (ya pasó en un rediseño); si algo deja de verse, abrí un [issue](../../issues) indicando el idioma y el tema de X.
- La IP **no** es el engagement total oficial de X ni predice distribución o ventas.
- Sin la columna derecha (ventanas angostas) no hay bloque lateral.
- Solo funciona en `x.com`, en Chrome y navegadores basados en Chromium con soporte de extensiones MV3.

## Desarrollo

```bash
npm install
npm test           # Vitest + jsdom
npm run build      # tsc --noEmit + vite build → dist/
npm run package    # tests + build + release/ratio-<versión>.zip
```

Estructura, módulos y cómo adaptar los selectores si X cambia: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Privacidad y licencia

- [Política de privacidad](PRIVACY.md).
- Licencia [MIT](LICENSE). Ratio es un proyecto independiente, no afiliado a X Corp.
