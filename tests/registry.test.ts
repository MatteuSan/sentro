/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  createRegistry,
  colorWithAlpha,
  SentroError,
  throwError,
  throwWarning,
  utilities,
  validators,
} from '../packages/sentro/src';

describe('registry', () => {
  it('keeps token, key, breakpoint, and naming state isolated', () => {
    const primitive = createRegistry({
      prefix: 'sdc',
      namespace: 'primitive',
      context: 'theme',
      separator: '.',
    });
    const semantic = createRegistry({
      prefix: 'app',
      namespace: 'semantic',
      separator: '_',
    });

    primitive.tokens.configure({
      color: {
        default: '#f00',
        light: '#f88',
      },
    });
    primitive.keys.create('button-fill', 'color.light');
    primitive.breakpoints.configure({ small: '320px' });
    semantic.tokens.create('color_accent', '#00f');

    expect(primitive.tokens.get('color.light')).toBe('var(--sdc-primitive-theme-color-light)');
    expect(semantic.tokens.get('color_accent')).toBe('var(--app-semantic-color-accent)');
    expect(primitive.keys.get('button-fill')).toBe('var(--sdc-primitive-button-fill)');
    expect(primitive.breakpoints.registryGet()).toEqual(['small']);
    expect(semantic.breakpoints.registryGet()).toEqual([]);
    expect(semantic.keys.check('button-fill')).toBe(false);
    expect(semantic.tokens.check('color.light')).toBe(false);
  });

  it('supports token fallback, raw lookup, and filtered registry enumeration', () => {
    const registry = createRegistry({ prefix: 'sdc' });
    registry.tokens.configure({
      color: {
        default: '#f00',
        light: '#f88',
      },
      spacing: {
        small: '4px',
      },
    });

    expect(registry.tokens.getRaw('color')).toBe('#f00');
    expect(registry.tokens.switch('color-light')).toBe('var(--sdc-color-light)');
    expect(registry.tokens.switch('missing', 'currentColor')).toBe('currentColor');
    expect(registry.tokens.switchRaw('color-light')).toBe('#f88');
    expect(registry.tokens.registryGet({ targets: ['color'] })).toEqual(['color', 'color-light']);
    expect(registry.tokens.registryGet({ exceptions: ['color'] })).toEqual(['color-light', 'spacing-small']);
  });

  it('returns primitive alpha-adjusted strings only for recognized color tokens', () => {
    const registry = createRegistry({
      prefix: 'sdc',
      namespace: 'primitive',
      context: 'theme',
      separator: '.',
    });
    registry.tokens.create('color.brand', '#f00');
    registry.tokens.create('color.brand-alias', `var(${registry.tokens.cssVariableName('color.brand')})`);
    registry.tokens.create('spacing.small', '4px');
    registry.tokens.create('spacing.alias', `var(${registry.tokens.cssVariableName('spacing.small')})`);
    registry.tokens.create('unrecognized-variable', 'var(--external-color)');
    registry.tokens.create('color.invalid', '4px', { type: 'color' });
    registry.tokens.create({
      palette: {
        $type: 'color',
        brand: { $value: { colorSpace: 'srgb', components: [0.1, 0.2, 0.3] } },
      },
    });

    const colorReference = registry.tokens.get('color.brand');
    const colorWithAlpha = registry.tokens.getWithAlpha('color.brand', 50);

    expect(typeof colorReference).toBe('string');
    expect(colorReference).toBe('var(--sdc-primitive-theme-color-brand)');
    expect(typeof colorWithAlpha).toBe('string');
    expect(colorWithAlpha).toBe('rgba(from var(--sdc-primitive-theme-color-brand) r g b / 50%)');
    expect(registry.tokens.getWithAlpha('color.brand-alias', 0.5)).toBe(
      'rgba(from var(--sdc-primitive-theme-color-brand-alias) r g b / 0.5)',
    );
    expect(registry.tokens.getWithAlpha('palette.brand', '25%')).toBe(
      'rgba(from var(--sdc-primitive-theme-palette-brand) r g b / 25%)',
    );
    expect(() => registry.tokens.getWithAlpha('spacing.small', 50)).toThrow(SentroError);
    expect(() => registry.tokens.getWithAlpha('spacing.alias', 50)).toThrow(SentroError);
    expect(() => registry.tokens.getWithAlpha('unrecognized-variable', 50)).toThrow(SentroError);
    expect(() => registry.tokens.getWithAlpha('color.invalid', 50)).toThrow(SentroError);
  });

  it('resolves key fallbacks and binds new keys', () => {
    const registry = createRegistry({ prefix: 'sdc' });
    registry.tokens.create('surface', '#fff');

    expect(registry.keys.create('card-bg', 'surface')).toBe('var(--sdc-card-bg, var(--sdc-surface))');
    expect(registry.keys.getRaw('card-bg')).toBe('#fff');
    expect(registry.keys.bind('card-ink', '#000')).toBe('--sdc-card-ink: #000;');
    expect(registry.keys.get('card-ink')).toBe('var(--sdc-card-ink)');

    const strict = createRegistry({ strictValues: true });
    strict.tokens.create('surface', '#fff');
    expect(strict.keys.create('card-bg', 'surface')).toBe('var(--card-bg, var(--surface))');
    expect(() => strict.keys.create('invalid', 'currentColor')).toThrow(SentroError);
    expect(strict.keys.check('invalid')).toBe(false);
  });

  it('validates missing tokens and supports disabled validation', () => {
    const registry = createRegistry();
    expect(() => registry.tokens.get('missing')).toThrow(SentroError);
    expect(registry.tokens.check('missing')).toBe(false);

    const lenient = createRegistry({ tokenValidation: false });
    expect(lenient.tokens.get('missing')).toBe('var(--missing)');
    expect(lenient.tokens.getRaw('missing')).toBeUndefined();
    expect(() => registry.keys.get('missing')).toThrow(SentroError);
    expect(createRegistry({ keyValidation: false }).keys.get('missing')).toBe('var(--missing)');
  });

  it('builds breakpoint queries and validates query options', () => {
    const registry = createRegistry();
    registry.breakpoints.configure({
      small: '320px',
      large: '960px',
      mobile: { default: '480px', tablet: '640px' },
    });

    expect(registry.breakpoints.create('small')).toBe('screen and (min-width: 320px)');
    expect(registry.breakpoints.create('large', { context: 'max' })).toBe('screen and (max-width: 959px)');
    expect(registry.breakpoints.get('small')).toBe('320px');
    expect(registry.breakpoints.get('mobile')).toBe('480px');
    expect(registry.breakpoints.get('mobile-tablet')).toBe('640px');
    expect(() => registry.breakpoints.create('missing')).toThrow(SentroError);
  });

  it('provides selector, validation, and utility equivalents', () => {
    const registry = createRegistry({
      prefix: 'sdc',
      namespace: 'primitive',
      context: 'theme',
      separator: '.',
    });
    registry.tokens.create('color.brand', '#f00');

    expect(registry.selectors.create('.card')).toBe('.sdc-card');
    expect(registry.selectors.create('&#active')).toBe('&#sdc-active');
    expect(() => registry.selectors.create('button')).toThrow(SentroError);
    expect(validators.isEmpty([])).toBe(true);
    expect(validators.isType('string', 'value')).toBe(true);
    expect(validators.hasItem(['a', 'b'], 'b')).toBe(true);
    expect(validators.hasProperty({ color: 'red' }, 'color')).toBe(true);
    expect(utilities.toRem(18)).toBe('1.125rem');
    expect(utilities.stringReplace('a.b.c', '.', '-')).toBe('a-b-c');
    expect(utilities.stringSplit('a.b.c', '.')).toEqual(['a', 'b', 'c']);
    expect(colorWithAlpha(registry.tokens.get('color.brand'), '35%')).toBe(
      'rgba(from var(--sdc-primitive-theme-color-brand) r g b / 35%)',
    );
    expect(utilities.colorWithAlpha('var(--sdc-primitive-theme-color-brand)', 0.5)).toBe(
      'rgba(from var(--sdc-primitive-theme-color-brand) r g b / 0.5)',
    );
    expect(utilities.toEm(16)).toBe('1em');
    expect(utilities.prefix('transform', 'scale(1)')).toEqual([
      { property: '-webkit-transform', value: 'scale(1)' },
      { property: '-ms-transform', value: 'scale(1)' },
      { property: 'transform', value: 'scale(1)' },
    ]);
    expect(utilities.lineClamp(2)).toEqual({
      display: '-webkit-box',
      WebkitBoxOrient: 'vertical',
      WebkitLineClamp: 2,
      overflow: 'hidden',
    });
    expect(() => throwError('bad input', 'registry')).toThrow('registry: bad input');
    expect(throwWarning('check this', 'registry')).toBe('WARN [registry]: check this');
  });
});
