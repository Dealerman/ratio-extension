import { describe, expect, it } from 'vitest';
import { parseMetricsLabel } from '../src/parser';
import { isWinPost, publicEngagementRate, publicInteractions } from '../src/ratio';
import { formatPercent } from '../src/format';

describe('parseMetricsLabel — inglés', () => {
  it('lee la etiqueta completa verificada', () => {
    expect(
      parseMetricsLabel('145 replies, 193 reposts, 1136 likes, 89 bookmarks, 188084 views'),
    ).toEqual({ replies: 145, reposts: 193, likes: 1136, bookmarks: 89, views: 188084 });
  });

  it('acepta singular', () => {
    expect(parseMetricsLabel('1 reply, 1 repost, 1 like, 1 bookmark, 1 view')).toEqual({
      replies: 1,
      reposts: 1,
      likes: 1,
      bookmarks: 1,
      views: 1,
    });
  });

  it('trata como cero las métricas omitidas si hay views', () => {
    expect(parseMetricsLabel('6 replies, 23 likes, 5979 views')).toEqual({
      replies: 6,
      reposts: 0,
      likes: 23,
      bookmarks: 0,
      views: 5979,
    });
  });
});

describe('parseMetricsLabel — español', () => {
  it('lee la etiqueta completa verificada', () => {
    expect(
      parseMetricsLabel(
        '52 respuestas, 15 reposts, 258 Me gusta, 176 elementos guardados, 39545 reproducciones',
      ),
    ).toEqual({ replies: 52, reposts: 15, likes: 258, bookmarks: 176, views: 39545 });
  });

  it('acepta singular', () => {
    expect(
      parseMetricsLabel('1 respuesta, 1 repost, 1 Me gusta, 1 elemento guardado, 1 reproducción'),
    ).toEqual({ replies: 1, reposts: 1, likes: 1, bookmarks: 1, views: 1 });
  });

  it('trata como cero las métricas omitidas si hay reproducciones', () => {
    expect(parseMetricsLabel('3 Me gusta, 800 reproducciones')).toEqual({
      replies: 0,
      reposts: 0,
      likes: 3,
      bookmarks: 0,
      views: 800,
    });
  });
});

describe('parseMetricsLabel — sin lectura confiable', () => {
  it.each([
    ['sin views', '6 replies, 23 likes'],
    ['sin reproducciones', '52 respuestas, 258 Me gusta'],
    ['vacía', ''],
    ['nula', null],
    ['término desconocido', '4 quotes, 10 likes, 900 views'],
    ['número abreviado', '1.1K likes, 900 views'],
    ['separador de miles', '1,136 likes, 188084 views'],
    ['métrica repetida', '3 likes, 4 likes, 900 views'],
    ['etiqueta de otro grupo', 'Timeline: Your Home Timeline'],
  ])('%s → null', (_case, label) => {
    expect(parseMetricsLabel(label)).toBeNull();
  });
});

describe('fórmula (likes + reposts + respuestas + guardados) / views × 100', () => {
  it('calcula con los cuatro contadores', () => {
    const m = { replies: 145, reposts: 193, likes: 1136, bookmarks: 89, views: 188084 };
    expect(publicInteractions(m)).toBe(1563);
    expect(publicEngagementRate(m)).toBeCloseTo((1563 / 188084) * 100, 10);
  });

  it('las métricas omitidas no suman', () => {
    const m = parseMetricsLabel('6 replies, 23 likes, 5979 views')!;
    expect(publicEngagementRate(m)).toBeCloseTo((29 / 5979) * 100, 10);
  });

  it('views en cero → sin resultado', () => {
    const m = parseMetricsLabel('2 likes, 0 views')!;
    expect(publicEngagementRate(m)).toBeNull();
  });
});

describe('formatPercent', () => {
  it('español usa coma decimal y espacio antes de %', () => {
    expect(formatPercent(0.831, 'es')).toBe('0,8 %');
    expect(formatPercent(12.345, 'es')).toBe('12,3 %');
  });

  it('inglés usa punto decimal', () => {
    expect(formatPercent(0.831, 'en')).toBe('0.8%');
  });

  it('valores muy chicos no se muestran como 0,0 %', () => {
    expect(formatPercent(0.01, 'es')).toBe('<0,1 %');
    expect(formatPercent(0, 'es')).toBe('0,0 %');
  });
});

describe('isWinPost — IP ≥ 4 % y al menos 1.000 views', () => {
  it.each([
    [5.3, 20000, true],
    [4, 1000, true],
    [3.96, 5000, true], // se muestra como 4,0 %
    [3.94, 5000, false], // se muestra como 3,9 %
    [0.7, 50000, false],
    [12, 999, false], // IP alta con pocas views: no califica
    [50, 100, false],
  ])('IP %s con %s views → %s', (rate, views, expected) => {
    expect(isWinPost(rate, views)).toBe(expected);
  });
});

describe('parseMetricsLabel — formato con conjunción final (2026-12-01)', () => {
  it('lee "Responders … guardados y … vistas"', () => {
    expect(
      parseMetricsLabel('43959 Responders, 76306 reposts, 635905 Me gusta, 32055 guardados y 38851309 vistas'),
    ).toEqual({ replies: 43959, reposts: 76306, likes: 635905, bookmarks: 32055, views: 38851309 });
  });
  it('lee la conjunción en inglés', () => {
    expect(parseMetricsLabel('5 replies, 2 likes and 100 views')).toEqual({
      replies: 5, reposts: 0, likes: 2, bookmarks: 0, views: 100,
    });
  });
});
