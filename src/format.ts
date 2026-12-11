export type Lang = 'es' | 'en';

/** Idioma de la interfaz de X según el atributo lang del documento. */
export function detectLang(doc: Document = document): Lang {
  return doc.documentElement.lang.toLowerCase().startsWith('es') ? 'es' : 'en';
}

const LOCALE: Record<Lang, string> = { es: 'es-ES', en: 'en-US' };

export function formatCount(n: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang]).format(n);
}

/** Porcentaje con un decimal: "1,8 %" / "1.8%". Por debajo de 0,1 muestra "<0,1 %" en lugar de "0,0 %". */
export function formatPercent(value: number, lang: Lang): string {
  const nf = new Intl.NumberFormat(LOCALE[lang], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const text = value > 0 && value < 0.05 ? `<${nf.format(0.1)}` : nf.format(value);
  return lang === 'es' ? `${text} %` : `${text}%`;
}
