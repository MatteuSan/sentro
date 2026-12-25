/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {Registry} from './registry';
import {TokenEntry, TokenValue} from './types';
import {serializeCssValue} from './value';

type TokenObject = Readonly<Record<string, TokenValue>>;

function isTokenObject(value: TokenValue): value is TokenObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cssString(value: string): string {
    if (/^[-_a-zA-Z][-_a-zA-Z0-9]*$/.test(value)) {
        return value;
    }
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function dimension(value: TokenValue): string | undefined {
    if (!isTokenObject(value) || typeof value.value !== 'number' || typeof value.unit !== 'string') {
        return undefined;
    }
    return `${value.value}${value.unit}`;
}

function color(value: TokenValue): string {
    if (!isTokenObject(value) || typeof value.colorSpace !== 'string' || !Array.isArray(value.components)) {
        return serializeCssValue(value);
    }
    const components = value.components.map(serializeCssValue).join(' ');
    const alpha = value.alpha;
    if (value.colorSpace === 'srgb' && typeof value.hex === 'string' && (alpha === undefined || alpha === 1)) {
        return value.hex;
    }
    const opacity = typeof alpha === 'number' && alpha !== 1 ? ` / ${alpha}` : '';
    return `color(${value.colorSpace} ${components}${opacity})`;
}

function fontFamily(value: TokenValue): string {
    if (typeof value === 'string') {
        return cssString(value);
    }
    if (Array.isArray(value)) {
        return value.map((family) => cssString(serializeCssValue(family))).join(', ');
    }
    return serializeCssValue(value);
}

function cubicBezier(value: TokenValue): string {
    if (!Array.isArray(value)) {
        return serializeCssValue(value);
    }
    return `cubic-bezier(${value.map(serializeCssValue).join(', ')})`;
}

function strokeStyle(value: TokenValue): string {
    if (typeof value === 'string' || !isTokenObject(value)) {
        return serializeCssValue(value);
    }
    const dashArray = value.dashArray;
    const lineCap = value.lineCap;
    if (!Array.isArray(dashArray) || typeof lineCap !== 'string') {
        return serializeCssValue(value);
    }
    return `${dashArray.map((item) => dimension(item) ?? serializeCssValue(item)).join(' ')} ${lineCap}`;
}

function shadow(value: TokenValue): string {
    if (Array.isArray(value)) {
        return value.map(shadow).join(', ');
    }
    if (!isTokenObject(value)) {
        return serializeCssValue(value);
    }
    const dimensions = ['offsetX', 'offsetY', 'blur', 'spread']
        .map((property) => {
            const item = value[property];
            return item === undefined ? '' : dimension(item) ?? serializeCssValue(item);
        });
    const inset = value.inset === true ? 'inset ' : '';
    return `${inset}${dimensions.join(' ')} ${color(value.color ?? null)}`;
}

function tokenCssValue(entry: TokenEntry): string {
    switch (entry.type) {
        case 'color':
            return color(entry.value);
        case 'dimension':
            return dimension(entry.value) ?? serializeCssValue(entry.value);
        case 'fontFamily':
            return fontFamily(entry.value);
        case 'duration':
            return dimension(entry.value) ?? serializeCssValue(entry.value);
        case 'cubicBezier':
            return cubicBezier(entry.value);
        case 'strokeStyle':
            return strokeStyle(entry.value);
        case 'border':
            if (isTokenObject(entry.value)) {
                return [
                    dimension(entry.value.width) ?? serializeCssValue(entry.value.width ?? null),
                    strokeStyle(entry.value.style ?? null),
                    color(entry.value.color ?? null),
                ].join(' ');
            }
            return serializeCssValue(entry.value);
        case 'transition':
            if (isTokenObject(entry.value)) {
                return [
                    dimension(entry.value.duration) ?? serializeCssValue(entry.value.duration ?? null),
                    cubicBezier(entry.value.timingFunction ?? null),
                    dimension(entry.value.delay) ?? serializeCssValue(entry.value.delay ?? null),
                ].join(' ');
            }
            return serializeCssValue(entry.value);
        case 'shadow':
            return shadow(entry.value);
        case 'gradient':
            if (Array.isArray(entry.value)) {
                const stops = entry.value.map((stop) => {
                    if (!isTokenObject(stop)) {
                        return serializeCssValue(stop);
                    }
                    const position = stop.position;
                    const percentage = typeof position === 'number' ? `${position * 100}%` : serializeCssValue(position ?? null);
                    return `${color(stop.color ?? null)} ${percentage}`;
                });
                return `linear-gradient(${stops.join(', ')})`;
            }
            return serializeCssValue(entry.value);
        case 'typography':
            if (isTokenObject(entry.value)) {
                const weight = entry.value.fontWeight ?? null;
                const size = dimension(entry.value.fontSize ?? null) ?? serializeCssValue(entry.value.fontSize ?? null);
                const height = entry.value.lineHeight === undefined ? '' : `/${serializeCssValue(entry.value.lineHeight)}`;
                const family = fontFamily(entry.value.fontFamily ?? null);
                return `${serializeCssValue(weight)} ${size}${height} ${family}`;
            }
            return serializeCssValue(entry.value);
        default:
            return serializeCssValue(entry.value);
    }
}

function escapeTemplateLiteral(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/`/g, '\\`')
        .replace(/\$\{/g, '\\${');
}

export function emitLinariaSource(registry: Registry): string {
    const declarations: string[] = [];
    for (const entry of registry.tokens.entries()) {
        declarations.push(`      ${registry.tokens.cssVariableName(entry.name)}: ${tokenCssValue(entry)};`);
        if (entry.type === 'typography' && isTokenObject(entry.value) && entry.value.letterSpacing !== undefined) {
            const propertyName = `${entry.name}${registry.configuration.separator}letter-spacing`;
            const letterSpacing = entry.value.letterSpacing;
            declarations.push(
                `      ${registry.tokens.cssVariableName(propertyName)}: ${dimension(letterSpacing) ?? serializeCssValue(letterSpacing)};`,
            );
        }
    }
    const body = declarations.length === 0
        ? '      /* Sentro token registry has no configured tokens. */'
        : declarations.join('\n');
    const css = `:global() {\n    :root {\n${body}\n    }\n  }`;
    return [
        "import { css } from '@linaria/core';",
        '',
        `export const sentroTokens = css\`\n  ${escapeTemplateLiteral(css)}\n\`;`,
        '',
    ].join('\n');
}
