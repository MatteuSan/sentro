/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { featureTargeting, SentroError } from '../packages/sentro/src';
import type { FeatureQuery } from '../packages/sentro/src';

describe('feature targeting', () => {
  it('matches feature queries and composes nested predicates', () => {
    const query = featureTargeting.all(
      featureTargeting.any('structure', 'color'),
      featureTargeting.without('animation'),
    );

    expect(featureTargeting.createTarget(query, 'structure').included).toBe(true);
    expect(featureTargeting.createTarget(query, 'color').included).toBe(true);
    expect(featureTargeting.createTarget(query, 'animation').included).toBe(false);
    expect(featureTargeting.createTarget(query, 'typography').included).toBe(false);
  });

  it('treats empty all and any queries as true and false', () => {
    expect(featureTargeting.createTarget(featureTargeting.all(), 'structure').included).toBe(true);
    expect(featureTargeting.createTarget(featureTargeting.any(), 'structure').included).toBe(false);
  });

  it('returns style content only for matching targets', () => {
    const target = featureTargeting.createTarget('color', 'color');
    const styles = { color: 'var(--text-color)' };

    expect(featureTargeting.targets(target, styles)).toBe(styles);
    expect(featureTargeting.targets(featureTargeting.createTarget('color', 'structure'), styles)).toBeUndefined();
  });

  it('rejects empty feature names and cyclic queries', () => {
    const cyclicQuery: { readonly kind: 'any'; readonly queries: FeatureQuery[] } = {
      kind: 'any',
      queries: [],
    };
    cyclicQuery.queries.push(cyclicQuery);

    expect(() => featureTargeting.createTarget('', 'color')).toThrow(SentroError);
    expect(() => featureTargeting.createTarget('color', '')).toThrow(SentroError);
    expect(() => featureTargeting.createTarget(cyclicQuery, 'color')).toThrow(SentroError);
  });
});