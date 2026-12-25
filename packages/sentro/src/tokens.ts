/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { SentroError } from './errors';
import { customPropertyName } from './names';
import { filterRegistryKeys } from './registry-utils';
import { normalizeDtcgDocument } from './dtcg/normalize';
import {
  RegistryConfiguration,
  RegistryFilter,
  TokenEntry,
  TokenCreationResult,
  TokenGroupMetadata,
  TokenGroup,
  TokenMetadata,
  TokenValue,
} from './types';
import { cloneTokenValue, isTokenGroup } from './value';

export interface TokenApi {
  create(name: string, value: TokenValue, metadata?: TokenMetadata): string;
  create(group: TokenGroup): TokenCreationResult;
  configure(group: TokenGroup): void;
  get(name: string): string;
  getRaw(name: string): TokenValue | undefined;
  check(name: string): boolean;
  switch(query: TokenValue, fallback?: TokenValue): TokenValue;
  switchRaw(query: TokenValue, fallback?: TokenValue): TokenValue;
  registryGet(filter?: RegistryFilter): string[];
  entries(): TokenEntry[];
  cssVariableName(name: string): string;
}

type StoredToken = TokenEntry;

const dtcgProperties = new Set([
  '$schema',
  '$type',
  '$value',
  '$description',
  '$deprecated',
  '$extensions',
  '$extends',
  '$root',
]);

function containsDtcgProperties(value: TokenValue): boolean {
  if (Array.isArray(value)) {
    return value.some(containsDtcgProperties);
  }
  if (value === null || typeof value !== 'object') {
    return false;
  }
  if (!isTokenGroup(value)) {
    return false;
  }
  return Object.keys(value).some((key) => (
    dtcgProperties.has(key) || containsDtcgProperties(value[key])
  ));
}

function cloneMetadata(metadata?: TokenMetadata): TokenMetadata {
  if (metadata === undefined) {
    return {};
  }
  const extensions: Record<string, TokenValue> = {};
  if (metadata.extensions !== undefined) {
    for (const key of Object.keys(metadata.extensions)) {
      extensions[key] = cloneTokenValue(metadata.extensions[key]);
    }
  }
  const groupMetadata: TokenGroupMetadata[] = (metadata.groupMetadata ?? []).map((group) => {
    const groupExtensions: Record<string, TokenValue> = {};
    if (group.extensions !== undefined) {
      for (const key of Object.keys(group.extensions)) {
        groupExtensions[key] = cloneTokenValue(group.extensions[key]);
      }
    }
    return {
      path: group.path,
      ...(group.type === undefined ? {} : { type: group.type }),
      ...(group.description === undefined ? {} : { description: group.description }),
      ...(group.deprecated === undefined ? {} : { deprecated: group.deprecated }),
      ...(group.extensions === undefined ? {} : { extensions: groupExtensions }),
    };
  });
  return {
    ...(metadata.type === undefined ? {} : { type: metadata.type }),
    ...(metadata.description === undefined ? {} : { description: metadata.description }),
    ...(metadata.deprecated === undefined ? {} : { deprecated: metadata.deprecated }),
    ...(metadata.extensions === undefined ? {} : { extensions }),
    ...(metadata.groupMetadata === undefined ? {} : { groupMetadata }),
  };
}

function copyEntry(entry: StoredToken): TokenEntry {
  return {
    name: entry.name,
    value: cloneTokenValue(entry.value),
    ...cloneMetadata(entry),
  };
}

export function createTokens(
  configuration: RegistryConfiguration,
  tokenValues: Map<string, StoredToken>,
): TokenApi {
  function assertName(name: string): void {
    if (name.length === 0) {
      throw new SentroError({ code: 'INVALID_TOKEN', message: 'Token names cannot be empty.' });
    }
  }

  function assertRegistered(name: string): void {
    if (!tokenValues.has(name) && configuration.tokenValidation) {
      const available = configuration.verbose ? ` Registered tokens: ${[...tokenValues.keys()].join(', ')}` : '';
      throw new SentroError({
        code: 'INVALID_TOKEN',
        message: `Invalid token: ${name}.${available}`,
        source: 'tokens.get',
      });
    }
  }

  function create(name: string, value: TokenValue, metadata?: TokenMetadata): string;
  function create(group: TokenGroup): TokenCreationResult;
  function create(
    nameOrGroup: string | TokenGroup,
    value?: TokenValue,
    metadata?: TokenMetadata,
  ): string | TokenCreationResult {
    if (typeof nameOrGroup === 'string') {
      assertName(nameOrGroup);
      if (value === undefined) {
        throw new SentroError({ code: 'INVALID_TOKEN', message: 'Token values cannot be undefined.' });
      }
      tokenValues.set(nameOrGroup, {
        name: nameOrGroup,
        value: cloneTokenValue(value),
        ...cloneMetadata(metadata),
      });
      return `var(${customPropertyName({ configuration, key: nameOrGroup, includeContext: true })})`;
    }

    if (containsDtcgProperties(nameOrGroup)) {
      const entries = normalizeDtcgDocument(configuration.separator, nameOrGroup);
      const storedEntries = entries.map((entry) => ({
        name: entry.name,
        value: cloneTokenValue(entry.value),
        ...cloneMetadata(entry),
      }));
      for (const entry of storedEntries) {
        tokenValues.set(entry.name, entry);
      }
      return Object.freeze({ tokenNames: Object.freeze(storedEntries.map(({ name }) => name)) });
    }

    const tokenNames = registerGroup('', nameOrGroup);
    return Object.freeze({ tokenNames: Object.freeze(tokenNames) });
  }

  function registerGroup(parent: string, group: TokenGroup): string[] {
    const tokenNames: string[] = [];
    for (const key of Object.keys(group)) {
      const value = group[key];
      if (key === 'default') {
        if (isTokenGroup(value)) {
          tokenNames.push(...registerGroup(parent, value));
        } else {
          const name = parent || key;
          create(name, value);
          tokenNames.push(name);
        }
        continue;
      }
      const name = parent ? `${parent}${configuration.separator}${key}` : key;
      if (isTokenGroup(value)) {
        tokenNames.push(...registerGroup(name, value));
      } else {
        create(name, value);
        tokenNames.push(name);
      }
    }
    return tokenNames;
  }

  function check(name: string): boolean {
    return tokenValues.has(name);
  }

  function get(name: string): string {
    assertRegistered(name);
    return `var(${customPropertyName({ configuration, key: name, includeContext: true })})`;
  }

  function getRaw(name: string): TokenValue | undefined {
    assertRegistered(name);
    const token = tokenValues.get(name);
    return token === undefined ? undefined : cloneTokenValue(token.value);
  }

  function switchValue(query: TokenValue, fallback: TokenValue | undefined, raw: boolean): TokenValue {
    if (typeof query === 'string' && check(query)) {
      if (raw) {
        const value = getRaw(query);
        return value === undefined ? null : value;
      }
      return get(query);
    }
    return fallback === undefined ? cloneTokenValue(query) : cloneTokenValue(fallback);
  }

  return {
    create,
    configure(group: TokenGroup): void {
      registerGroup('', group);
    },
    get,
    getRaw,
    check,
    switch(query: TokenValue, fallback?: TokenValue): TokenValue {
      return switchValue(query, fallback, false);
    },
    switchRaw(query: TokenValue, fallback?: TokenValue): TokenValue {
      return switchValue(query, fallback, true);
    },
    registryGet(filter?: RegistryFilter): string[] {
      return filterRegistryKeys([...tokenValues.keys()], filter);
    },
    entries(): TokenEntry[] {
      return [...tokenValues.values()].map(copyEntry);
    },
    cssVariableName(name: string): string {
      return customPropertyName({ configuration, key: name, includeContext: true });
    },
  };
}