/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {TokenValue} from './types';

export function isTokenGroup(value: TokenValue): value is Readonly<Record<string, TokenValue>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function cloneTokenValue(value: TokenValue): TokenValue {
    if (Array.isArray(value)) {
        return value.map(cloneTokenValue);
    }
    if (isTokenGroup(value)) {
        const copy: Record<string, TokenValue> = {};
        for (const key of Object.keys(value)) {
            copy[key] = cloneTokenValue(value[key]);
        }
        return copy;
    }
    return value;
}

export function serializeCssValue(value: TokenValue): string {
    if (typeof value === 'string') {
        return value;
    }
    if (value === null) {
        return 'null';
    }
    if (Array.isArray(value)) {
        return value.map(serializeCssValue).join(' ');
    }
    if (typeof value === 'object') {
        return JSON.stringify(value) ?? '';
    }
    return String(value);
}
