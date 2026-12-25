import { TokenValue } from './types';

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