/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {SentroError} from './errors';

export interface SelectorApi {
    create(selector: string): string;
}

export function createSelectors(prefix: string): SelectorApi {
    function prefixPart(): string {
        return prefix.length > 0 ? `${prefix}-` : '';
    }

    function create(selector: string): string {
        const part = prefixPart();
        if (selector.startsWith('&.')) {
            return `&.${part}${selector.slice(2)}`;
        }
        if (selector.startsWith('&#')) {
            return `&#${part}${selector.slice(2)}`;
        }
        if (selector.startsWith('.')) {
            return `.${part}${selector.slice(1)}`;
        }
        if (selector.startsWith('#')) {
            return `#${part}${selector.slice(1)}`;
        }
        throw new SentroError({
            code: 'INVALID_SELECTOR',
            message: 'Selectors must begin with a class selector (.) or an id selector (#).',
            source: 'selectors.create',
        });
    }

    return {create};
}
