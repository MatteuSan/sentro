/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {RegistryConfiguration} from './types';

export interface CustomPropertyNameOptions {
    readonly configuration: RegistryConfiguration;
    readonly key: string;
    readonly includeContext: boolean;
}

function escapeIdentifier(value: string): string {
    return [...value].map((character) => {
        const codePoint = character.codePointAt(0);
        if (codePoint === undefined) {
            return '';
        }
        if (/[-_a-zA-Z0-9]/.test(character) || codePoint > 0x7f) {
            return character;
        }
        return `\\${codePoint.toString(16)} `;
    }).join('');
}

export function customPropertyName(options: CustomPropertyNameOptions): string {
    const {configuration, key, includeContext} = options;
    const normalizedKey = configuration.separator === '-'
        ? key
        : key.split(configuration.separator).join('-');
    const segments = [configuration.prefix, configuration.namespace];
    if (includeContext) {
        segments.push(configuration.context);
    }
    segments.push(normalizedKey);
    const name = segments.filter((segment) => segment.length > 0).join('-');
    return `--${escapeIdentifier(name)}`;
}
