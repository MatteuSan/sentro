/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { SentroError } from './errors';
import { customPropertyName } from './names';
import { filterRegistryKeys } from './registry-utils';
import { colorWithAlpha } from './utilities';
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
  getWithAlpha(name: string, alpha: string | number): string;
  getRaw(name: string): TokenValue | undefined;
  check(name: string): boolean;
  switch(query: TokenValue, fallback?: TokenValue): TokenValue;
  switchRaw(query: TokenValue, fallback?: TokenValue): TokenValue;
  registryGet(filter?: RegistryFilter): string[];
  entries(): TokenEntry[];
  cssVariableName(name: string): string;
}

type StoredToken = TokenEntry;

const cssColorKeywords = new Set((
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown '
  + 'burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan '
  + 'darkgoldenrod darkgray darkgrey darkgreen darkkhaki darkmagenta darkolivegreen darkorange darkorchid '
  + 'darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet '
  + 'deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro '
  + 'ghostwhite gold goldenrod gray grey green greenyellow honeydew hotpink indianred indigo ivory khaki '
  + 'lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow '
  + 'lightgray lightgrey lightgreen lightpink lightsalmon lightseagreen lightskyblue lightslategray '
  + 'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine '
  + 'mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise '
  + 'mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab '
  + 'orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru '
  + 'pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen '
  + 'seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle '
  + 'tomato turquoise violet wheat white whitesmoke yellow yellowgreen transparent currentcolor accentcolor '
  + 'accentcolortext activetext buttonborder buttonface buttontext canvas canvastext field fieldtext graytext '
  + 'highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext'
).trim().split(/\s+/));
const dtcgColorSpaces = new Set([
  'srgb', 'srgb-linear', 'hsl', 'hwb', 'lab', 'lch', 'oklab', 'oklch',
  'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec2020', 'xyz-d65', 'xyz-d50',
]);

function isCssColorValue(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(normalized)
    || cssColorKeywords.has(normalized)
    || /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\([\s\S]+\)$/i.test(normalized);
}

function isDtcgColorValue(value: TokenValue): boolean {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || !isTokenGroup(value)) {
    return false;
  }
  const colorSpace = value['colorSpace'];
  const components = value['components'];
  return typeof colorSpace === 'string'
    && dtcgColorSpaces.has(colorSpace)
    && Array.isArray(components)
    && components.length === 3
    && components.every((component) => typeof component === 'number');
}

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

  function isColorToken(name: string, resolving = new Set<string>()): boolean {
    const token = tokenValues.get(name);
    if (token === undefined || resolving.has(name)) {
      return false;
    }
    if (isDtcgColorValue(token.value)) {
      return true;
    }
    if (typeof token.value !== 'string') {
      return false;
    }
    if (isCssColorValue(token.value)) {
      return true;
    }
    const variableName = /^var\(\s*(--[^,\s)]+)(?:\s*,[\s\S]*)?\s*\)$/i.exec(token.value.trim())?.[1];
    if (variableName === undefined) {
      return false;
    }
    const targets = [...tokenValues.values()].filter((entry) => (
      customPropertyName({ configuration, key: entry.name, includeContext: true }) === variableName
    ));
    if (targets.length !== 1) {
      return false;
    }
    const nextResolving = new Set(resolving);
    nextResolving.add(name);
    return isColorToken(targets[0].name, nextResolving);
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

  function getWithAlpha(name: string, alpha: string | number): string {
    const color = get(name);
    if (!isColorToken(name)) {
      throw new SentroError({
        code: 'INVALID_ARGUMENT',
        message: 'Alpha can only be applied to a color token or a Sentro variable that references one.',
        source: 'tokens.getWithAlpha',
      });
    }
    const alphaValue = typeof alpha === 'number' && alpha > 1 ? `${alpha}%` : alpha;
    return colorWithAlpha(color, alphaValue);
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
    getWithAlpha,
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