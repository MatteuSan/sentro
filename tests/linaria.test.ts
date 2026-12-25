/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createRegistry, emitLinariaSource } from '../packages/sentro/src';

describe('Linaria source emitter', () => {
  it('emits scoped CSS variables through Linaria global styles', () => {
    const registry = createRegistry({ prefix: 'sdc', context: 'theme' });
    registry.tokens.create('colors-primary', '#1a4dcc', { type: 'color' });
    registry.tokens.create('space-small', { value: 4, unit: 'px' }, { type: 'dimension' });
    registry.tokens.create('typography-heading', {
      fontFamily: 'Inter',
      fontSize: { value: 16, unit: 'px' },
      fontWeight: 400,
      letterSpacing: { value: 1, unit: 'px' },
      lineHeight: 1.2,
    }, { type: 'typography' });

    const source = emitLinariaSource(registry);

    expect(source).toContain("import { css } from '@linaria/core';");
    expect(source).toContain(':global()');
    expect(source).toContain('--sdc-theme-colors-primary: #1a4dcc;');
    expect(source).toContain('--sdc-theme-space-small: 4px;');
    expect(source).toContain('--sdc-theme-typography-heading: 400 16px/1.2 Inter;');
    expect(source).toContain('--sdc-theme-typography-heading-letter-spacing: 1px;');
  });

  it('escapes DTCG root-token names in CSS custom properties', () => {
    const registry = createRegistry();
    registry.tokens.create('palette-brand-$root', '#1a4dcc');

    expect(emitLinariaSource(registry)).toContain('--palette-brand-\\\\24 root: #1a4dcc;');
  });
});
