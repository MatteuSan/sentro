/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createRegistry, DtcgImportError } from '../packages/sentro/src';
import cycleFixture from './fixtures/dtcg-cycle.json';
import extendsCycleFixture from './fixtures/dtcg-extends-cycle.json';
import invalidFixture from './fixtures/dtcg-invalid.json';
import validFixture from './fixtures/dtcg-valid.json';

describe('DTCG importer', () => {
  it('imports all Format Module token types, metadata, inherited groups, and references', () => {
    const registry = createRegistry({ separator: '-' });
    const result = registry.tokens.create(validFixture);

    expect(result.tokenNames).toContain('palette-brand-$root');
    expect(registry.tokens.getRaw('palette-brand-strong')).toEqual({
      colorSpace: 'srgb',
      components: [0.1, 0.3, 0.8],
      alpha: 1,
      hex: '#1a4dcc',
    });
    expect(registry.tokens.getRaw('palette-brand-translucent')).toEqual({
      colorSpace: 'srgb',
      components: [0.1, 0.3, 0.8],
      alpha: 0.5,
      hex: '#1a4dcc',
    });
    expect(registry.tokens.getRaw('spaceExtended-small')).toEqual({ value: 6, unit: 'px' });
    expect(registry.tokens.getRaw('spaceExtended-nested-medium')).toEqual({ value: 8, unit: 'px' });
    expect(registry.tokens.getRaw('spaceExtended-nested-large')).toEqual({ value: 12, unit: 'px' });
    expect(registry.tokens.getRaw('spacePointerExtended-small')).toEqual({ value: 4, unit: 'px' });
    expect(registry.tokens.getRaw('scale-redComponent')).toBe(0.1);
    expect(registry.tokens.getRaw('scale-percentAlias')).toBe(2.5);
    expect(registry.tokens.getRaw('scale-slashAlias')).toBe(3.5);
    expect(registry.tokens.getRaw('stroke-solid')).toBe('solid');
    expect(registry.tokens.getRaw('border-hairline')).toEqual({
      color: {
        colorSpace: 'srgb',
        components: [0.1, 0.3, 0.8],
        alpha: 1,
        hex: '#1a4dcc',
      },
      width: { value: 4, unit: 'px' },
      style: 'solid',
    });
    expect(registry.tokens.getRaw('typography-heading')).toEqual({
      fontFamily: ['Inter', 'sans-serif'],
      fontSize: { value: 32, unit: 'px' },
      fontWeight: 500,
      letterSpacing: { value: 0, unit: 'px' },
      lineHeight: 1.2,
    });
    const shadowLayers = registry.tokens.getRaw('shadow-panel');
    expect(Array.isArray(shadowLayers)).toBe(true);
    if (Array.isArray(shadowLayers)) {
      expect(shadowLayers).toHaveLength(2);
      expect(shadowLayers[0]).toEqual({
        color: {
          colorSpace: 'srgb',
          components: [0.1, 0.3, 0.8],
          alpha: 1,
          hex: '#1a4dcc',
        },
        offsetX: { value: 0, unit: 'px' },
        offsetY: { value: 2, unit: 'px' },
        blur: { value: 8, unit: 'px' },
        spread: { value: 0, unit: 'px' },
      });
    }

    const rootToken = registry.tokens.entries().find((entry) => entry.name === 'palette-brand-$root');
    expect(rootToken?.type).toBe('color');
    expect(rootToken?.description).toBe('Base brand color.');
    expect(rootToken?.deprecated).toBe('Use palette.brand.strong instead.');
    expect(rootToken?.extensions).toEqual({
      'com.example.design': { figmaVariable: 'brand/base' },
    });
    expect(rootToken?.groupMetadata?.[0]?.extensions).toEqual({
      'com.example.design': { source: 'palette' },
    });
    expect(rootToken?.groupMetadata?.[0]?.description).toBe('Color values from the design system.');
  });

  it('creates ordinary nested JavaScript token objects', () => {
    const registry = createRegistry({ separator: '-' });
    const result = registry.tokens.create({
      color: { default: '#f00', accent: '#0f0' },
      spacing: { small: 4 },
    });

    expect(result.tokenNames).toEqual(['color', 'color-accent', 'spacing-small']);
    expect(registry.tokens.getRaw('color')).toBe('#f00');
    expect(registry.tokens.getRaw('color-accent')).toBe('#0f0');
    expect(registry.tokens.getRaw('spacing-small')).toBe(4);
  });

  it('rejects malformed, unresolved, and cyclic inputs without partial registry writes', () => {
    const registry = createRegistry();
    registry.tokens.create('preexisting', 'kept');

    expect(() => registry.tokens.create(invalidFixture)).toThrow(DtcgImportError);
    expect(() => registry.tokens.create({
      colors: {
        $type: 'color',
        outOfRange: {
          $value: { colorSpace: 'srgb', components: [1.1, 0, 0] },
        },
      },
    })).toThrow(/at least 0|less than 1/);
    expect(() => registry.tokens.create({
      colors: {
        $type: 'color',
        missing: { $value: '{colors.unknown}' },
      },
    })).toThrow(/colors\.unknown/);
    expect(() => registry.tokens.create({
      values: {
        $type: 'number',
        missing: { $value: { $ref: '#/not-found' } },
      },
    })).toThrow(/JSON Pointer/);
    expect(() => registry.tokens.create(cycleFixture)).toThrow(/cycle/i);
    expect(() => registry.tokens.create(extendsCycleFixture)).toThrow(/cycle/i);
    expect(registry.tokens.registryGet()).toEqual(['preexisting']);
  });
});