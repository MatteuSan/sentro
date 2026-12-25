/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {SentroError} from './errors';
import {createBreakpoints, BreakpointApi} from './breakpoints';
import {createKeys, KeyApi} from './keys';
import {createSelectors, SelectorApi} from './selectors';
import {createTokens, TokenApi} from './tokens';
import {RegistryConfiguration, RegistryOptions, TokenEntry, TokenValue} from './types';

export interface Registry {
    readonly configuration: RegistryConfiguration;
    readonly tokens: TokenApi;
    readonly keys: KeyApi;
    readonly breakpoints: BreakpointApi;
    readonly selectors: SelectorApi;
}

export function createRegistry(options: RegistryOptions = {}): Registry {
    const separator = options.separator ?? '-';
    if (separator.length === 0) {
        throw new SentroError({
            code: 'INVALID_CONFIGURATION',
            message: 'The registry separator cannot be empty.',
            source: 'createRegistry',
        });
    }

    const configuration: RegistryConfiguration = Object.freeze({
        prefix: options.prefix ?? '',
        namespace: options.namespace ?? '',
        context: options.context ?? '',
        separator,
        tokenValidation: options.tokenValidation ?? true,
        keyValidation: options.keyValidation ?? true,
        breakpointValidation: options.breakpointValidation ?? true,
        strictValues: options.strictValues ?? false,
        verbose: options.verbose ?? false,
    });
    const tokenValues = new Map<string, TokenEntry>();
    const keyValues = new Map<string, TokenValue>();
    const breakpointValues = new Map<string, string | number>();
    const tokens = createTokens(configuration, tokenValues);
    const registry: Registry = {
        configuration,
        tokens,
        keys: createKeys(configuration, keyValues, tokens),
        breakpoints: createBreakpoints(configuration, breakpointValues),
        selectors: createSelectors(configuration.prefix),
    };
    return Object.freeze(registry);
}
