/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {SentroError} from './errors';
import {customPropertyName} from './names';
import {filterRegistryKeys} from './registry-utils';
import {RegistryConfiguration, RegistryFilter, TokenValue} from './types';
import {cloneTokenValue, serializeCssValue} from './value';
import {TokenApi} from './tokens';

export interface KeyBindOptions {
    readonly important?: boolean;
}

export interface KeyApi {
    create(name: string, value: TokenValue): string;

    get(name: string): string;

    getRaw(name: string): TokenValue | undefined;

    check(name: string): boolean;

    bind(name: string, value: TokenValue, options?: KeyBindOptions): string;

    registryGet(filter?: RegistryFilter): string[];

    cssVariableName(name: string): string;
}

export function createKeys(
    configuration: RegistryConfiguration,
    keyValues: Map<string, TokenValue>,
    tokens: TokenApi,
): KeyApi {
    function assertRegistered(name: string): void {
        if (!keyValues.has(name) && configuration.keyValidation) {
            const available = configuration.verbose ? ` Registered keys: ${[...keyValues.keys()].join(', ')}` : '';
            throw new SentroError({
                code: 'INVALID_KEY',
                message: `Invalid key: ${name}.${available}`,
                source: 'keys.get',
            });
        }
    }

    function resolveValue(value: TokenValue): TokenValue {
        if (configuration.strictValues) {
            if (typeof value !== 'string') {
                throw new SentroError({
                    code: 'INVALID_ARGUMENT',
                    message: 'Strict key values must name a registered token.',
                    source: 'keys.create',
                });
            }
            return tokens.get(value);
        }
        return tokens.switch(value);
    }

    function create(name: string, value: TokenValue): string {
        if (name.length === 0) {
            throw new SentroError({code: 'INVALID_KEY', message: 'Key names cannot be empty.'});
        }
        const resolvedValue = resolveValue(value);
        keyValues.set(name, cloneTokenValue(value));
        const fallback = serializeCssValue(resolvedValue);
        return `var(${customPropertyName({configuration, key: name, includeContext: false})}, ${fallback})`;
    }

    function check(name: string): boolean {
        return keyValues.has(name);
    }

    function get(name: string): string {
        assertRegistered(name);
        return `var(${customPropertyName({configuration, key: name, includeContext: false})})`;
    }

    function getRaw(name: string): TokenValue | undefined {
        assertRegistered(name);
        const value = keyValues.get(name);
        return value === undefined ? undefined : tokens.switchRaw(value);
    }

    function bind(name: string, value: TokenValue, options: KeyBindOptions = {}): string {
        if (name.length === 0) {
            throw new SentroError({code: 'INVALID_KEY', message: 'Key names cannot be empty.'});
        }
        const resolvedValue = resolveValue(value);
        if (!check(name)) {
            keyValues.set(name, cloneTokenValue(value));
        }
        const suffix = options.important ? ' !important' : '';
        return `${customPropertyName({
            configuration,
            key: name,
            includeContext: false
        })}: ${serializeCssValue(resolvedValue)}${suffix};`;
    }

    return {
        create,
        get,
        getRaw,
        check,
        bind,
        registryGet(filter?: RegistryFilter): string[] {
            return filterRegistryKeys([...keyValues.keys()], filter);
        },
        cssVariableName(name: string): string {
            return customPropertyName({configuration, key: name, includeContext: false});
        },
    };
}
