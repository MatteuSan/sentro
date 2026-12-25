/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {SentroError} from './errors';

export interface CssDeclaration {
    readonly property: string;
    readonly value: string | number;
}

const propertyPrefixes: Readonly<Record<string, readonly string[]>> = {
    transition: ['webkit'],
    'box-shadow': ['webkit', 'ms'],
    'background-clip': ['webkit'],
    'box-reflect': ['webkit'],
    filter: ['webkit'],
    'word-break': ['ms'],
    'object-fit': ['o'],
    transform: ['webkit', 'ms'],
    appearance: ['webkit', 'moz'],
    'user-select': ['webkit', 'moz', 'ms'],
};

export function toRem(pixels: number): string {
    return `${pixels / 16}rem`;
}

export function toEm(pixels: number): string {
    return `${pixels / 16}em`;
}

export const pxToRem = toRem;

export function colorWithAlpha(color: string, alpha: string | number): string {
    return `rgba(from ${color} r g b / ${alpha})`;
}

export function stringReplace(value: string, search: string, replacement = ''): string {
    if (search.length === 0) {
        return value;
    }
    return value.split(search).join(replacement);
}

export function stringSplit(value: string, separator: string): string[] {
    if (separator.length === 0) {
        return [value];
    }
    return value.split(separator);
}

export function lineClamp(lines: number): Readonly<Record<string, string | number>> {
    if (!Number.isInteger(lines) || lines < 1) {
        throw new SentroError({
            code: 'INVALID_ARGUMENT',
            message: 'Line clamp must be a positive integer.',
            source: 'utilities.lineClamp',
        });
    }
    return {
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: lines,
        overflow: 'hidden',
    };
}

export function prefix(property: string, value: string | number): CssDeclaration[] {
    const prefixes = propertyPrefixes[property] ?? [];
    const declarations = prefixes.map((vendor) => ({
        property: `-${vendor}-${property}`,
        value,
    }));
    declarations.push({property, value});
    return declarations;
}
