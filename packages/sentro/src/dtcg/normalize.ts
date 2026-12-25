/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {DtcgImportError} from './errors';
import {DtcgTokenType} from './types';
import {TokenEntry, TokenGroupMetadata, TokenValue} from '../types';

type JsonRecord = Record<string, unknown>;

interface RawToken {
    readonly path: readonly string[];
    readonly sourcePath: string;
    readonly value: unknown;
    readonly type: DtcgTokenType | undefined;
    readonly description: string | undefined;
    readonly deprecated: boolean | string | undefined;
    readonly extensions: Readonly<Record<string, TokenValue>> | undefined;
    readonly groupMetadata: readonly TokenGroupMetadata[];
}

interface ResolvedToken {
    readonly source: RawToken;
    readonly type: DtcgTokenType;
    readonly value: TokenValue;
}

interface GroupReference {
    readonly path: readonly string[];
    readonly group: JsonRecord;
}

const groupProperties = ['$type', '$description', '$deprecated', '$extensions', '$extends'];
const tokenProperties = ['$value', '$type', '$description', '$deprecated', '$extensions'];

function fail(path: string, message: string): never {
    throw new DtcgImportError(path, message);
}

function isRecord(value: unknown): value is JsonRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwn(value: JsonRecord, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(value, key);
}

function defineOwn(target: JsonRecord, key: string, value: unknown): void {
    Object.defineProperty(target, key, {
        configurable: true,
        enumerable: true,
        value,
        writable: true,
    });
}

function recordAt(value: unknown, path: string): JsonRecord {
    if (!isRecord(value)) {
        return fail(path, 'Expected an object');
    }
    return value;
}

function cloneJson(value: unknown, path: string, active = new WeakSet<object>()): unknown {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) {
            return fail(path, 'JSON numbers must be finite');
        }
        return value;
    }
    if (Array.isArray(value)) {
        if (active.has(value)) {
            return fail(path, 'Circular values are not valid JSON');
        }
        active.add(value);
        const copy = value.map((item, index) => cloneJson(item, `${path}[${index}]`, active));
        active.delete(value);
        return copy;
    }
    if (isRecord(value)) {
        if (active.has(value)) {
            return fail(path, 'Circular values are not valid JSON');
        }
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null) {
            return fail(path, 'Expected plain JSON objects');
        }
        active.add(value);
        const copy: JsonRecord = {};
        for (const key of Object.keys(value)) {
            defineOwn(copy, key, cloneJson(value[key], `${path}.${key}`, active));
        }
        active.delete(value);
        return copy;
    }
    return fail(path, 'Value is not valid JSON');
}

function tokenValueAt(value: unknown, path: string): TokenValue {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) {
            return fail(path, 'JSON numbers must be finite');
        }
        return value;
    }
    if (Array.isArray(value)) {
        return value.map((item, index) => tokenValueAt(item, `${path}[${index}]`));
    }
    if (isRecord(value)) {
        const copy: Record<string, TokenValue> = {};
        for (const key of Object.keys(value)) {
            defineOwn(copy, key, tokenValueAt(value[key], `${path}.${key}`));
        }
        return copy;
    }
    return fail(path, 'Value is not valid JSON');
}

function pathKey(path: readonly string[]): string {
    return path.join('.');
}

function pointerKey(path: readonly string[]): string {
    return JSON.stringify(path);
}

function pointerSegments(reference: string, path: string): string[] {
    if (!reference.startsWith('#')) {
        return fail(path, `Only same-document JSON Pointer references are supported: ${reference}`);
    }
    let fragment: string;
    try {
        fragment = decodeURIComponent(reference.slice(1));
    } catch {
        return fail(path, `Invalid JSON Pointer escape in ${reference}`);
    }
    if (fragment === '') {
        return [];
    }
    if (!fragment.startsWith('/')) {
        return fail(path, `Invalid JSON Pointer: ${reference}`);
    }
    return fragment.slice(1).split('/').map((part) => {
        if (/~(?![01])/.test(part)) {
            return fail(path, `Invalid JSON Pointer escape in ${reference}`);
        }
        return part.replace(/~1/g, '/').replace(/~0/g, '~');
    });
}

function normalizedPointer(reference: string, path: string): string {
    return pointerKey(pointerSegments(reference, path));
}

function curlyReference(value: string): string | undefined {
    const match = /^\{([^{}]+)\}$/.exec(value);
    return match?.[1];
}

function validateName(name: string, path: string): void {
    if (name.length === 0 || name.startsWith('$') || /[.{}]/.test(name)) {
        fail(path, `Invalid DTCG name: ${name}`);
    }
}

function parseTokenType(value: unknown, path: string): DtcgTokenType {
    if (typeof value !== 'string') {
        return fail(path, 'Token type must be a string');
    }
    switch (value) {
        case 'color':
        case 'dimension':
        case 'fontFamily':
        case 'fontWeight':
        case 'duration':
        case 'cubicBezier':
        case 'number':
        case 'strokeStyle':
        case 'border':
        case 'transition':
        case 'shadow':
        case 'gradient':
        case 'typography':
            return value;
        default:
            return fail(path, `Unsupported DTCG token type: ${value}`);
    }
}

function parseDescription(value: unknown, path: string): string {
    if (typeof value !== 'string') {
        return fail(path, 'Description must be a string');
    }
    return value;
}

function parseDeprecation(value: unknown, path: string): boolean | string {
    if (typeof value !== 'boolean' && typeof value !== 'string') {
        return fail(path, 'Deprecation metadata must be a boolean or string');
    }
    return value;
}

function parseExtensions(value: unknown, path: string): Readonly<Record<string, TokenValue>> {
    const extensions = recordAt(value, path);
    const copy: Record<string, TokenValue> = {};
    for (const key of Object.keys(extensions)) {
        defineOwn(copy, key, tokenValueAt(extensions[key], `${path}.${key}`));
    }
    return copy;
}

function isTokenNode(value: JsonRecord): boolean {
    return hasOwn(value, '$value');
}

function mergeJsonRecords(base: JsonRecord, override: JsonRecord): JsonRecord {
    const merged: JsonRecord = {};
    for (const key of Object.keys(base)) {
        defineOwn(merged, key, base[key]);
    }
    for (const key of Object.keys(override)) {
        const baseValue = base[key];
        const overrideValue = override[key];
        if (isRecord(baseValue) && isRecord(overrideValue)) {
            defineOwn(merged, key, mergeJsonRecords(baseValue, overrideValue));
        } else {
            defineOwn(merged, key, overrideValue);
        }
    }
    return merged;
}

function mergeGroups(base: JsonRecord, override: JsonRecord): JsonRecord {
    const merged: JsonRecord = {};
    for (const key of Object.keys(base)) {
        defineOwn(merged, key, base[key]);
    }
    for (const key of Object.keys(override)) {
        const baseValue = base[key];
        const overrideValue = override[key];
        if (key === '$extensions' && isRecord(baseValue) && isRecord(overrideValue)) {
            defineOwn(merged, key, mergeJsonRecords(baseValue, overrideValue));
        } else if (
            !key.startsWith('$')
            && isRecord(baseValue)
            && isRecord(overrideValue)
            && !isTokenNode(baseValue)
            && !isTokenNode(overrideValue)
        ) {
            defineOwn(merged, key, mergeGroups(baseValue, overrideValue));
        } else {
            defineOwn(merged, key, overrideValue);
        }
    }
    return merged;
}

function collectGroups(
    group: JsonRecord,
    path: readonly string[],
    groups: Map<string, JsonRecord>,
    pointerGroups: Map<string, GroupReference>,
): void {
    const label = pathKey(path);
    groups.set(label, group);
    pointerGroups.set(pointerKey(path), {path, group});
    for (const key of Object.keys(group)) {
        const value = group[key];
        if (groupProperties.includes(key) || (path.length === 0 && key === '$schema') || key === '$root') {
            continue;
        }
        if (key.startsWith('$')) {
            fail(`${label || '$'}.${key}`, `Unsupported group property: ${key}`);
        }
        validateName(key, `${label || '$'}.${key}`);
        if (isRecord(value) && !isTokenNode(value)) {
            collectGroups(value, [...path, key], groups, pointerGroups);
        }
    }
}

function groupReference(
    reference: string,
    sourcePath: string,
    groups: Map<string, JsonRecord>,
    pointerGroups: Map<string, GroupReference>,
): GroupReference {
    const alias = curlyReference(reference);
    if (alias !== undefined) {
        const group = groups.get(alias);
        if (group === undefined) {
            return fail(sourcePath, `Unresolved group reference: ${reference}`);
        }
        return {path: alias.length === 0 ? [] : alias.split('.'), group};
    }
    if (reference.startsWith('#')) {
        const pointer = normalizedPointer(reference, sourcePath);
        const target = pointerGroups.get(pointer);
        if (target === undefined) {
            return fail(sourcePath, `JSON Pointer does not reference a group: ${reference}`);
        }
        return target;
    }
    return fail(sourcePath, `Invalid group reference: ${reference}`);
}

function expandGroup(
    path: readonly string[],
    groups: Map<string, JsonRecord>,
    pointerGroups: Map<string, GroupReference>,
    active: ReadonlySet<string>,
): JsonRecord {
    const key = pathKey(path);
    const raw = groups.get(key);
    if (raw === undefined) {
        return fail(key || '$', 'Group could not be resolved');
    }
    if (active.has(key)) {
        return fail(`${key || '$'}.$extends`, `Group extension cycle detected for ${key || '$'}`);
    }
    const nextActive = new Set(active);
    nextActive.add(key);
    let inherited: JsonRecord = {};
    const extension = raw.$extends;
    if (extension !== undefined) {
        if (typeof extension !== 'string') {
            return fail(`${key || '$'}.$extends`, 'Group extension must be a reference string');
        }
        const target = groupReference(extension, `${key || '$'}.$extends`, groups, pointerGroups);
        inherited = expandGroup(target.path, groups, pointerGroups, nextActive);
    }

    const local: JsonRecord = {};
    for (const property of Object.keys(raw)) {
        const value = raw[property];
        if (property === '$extends') {
            continue;
        }
        if (property === '$schema' && path.length === 0) {
            if (typeof value !== 'string') {
                fail('$.$schema', 'The document schema identifier must be a string');
            }
            defineOwn(local, property, value);
            continue;
        }
        if (['$type', '$description', '$deprecated', '$extensions'].includes(property)) {
            defineOwn(local, property, cloneJson(value, `${key || '$'}.${property}`));
            continue;
        }
        if (property === '$root') {
            defineOwn(local, property, cloneJson(value, `${key || '$'}.$root`));
            continue;
        }
        if (property.startsWith('$')) {
            fail(`${key || '$'}.${property}`, `Unsupported group property: ${property}`);
        }
        if (isRecord(value) && !isTokenNode(value)) {
            defineOwn(local, property, expandGroup([...path, property], groups, pointerGroups, nextActive));
        } else {
            defineOwn(local, property, cloneJson(value, `${key || '$'}.${property}`));
        }
    }
    return mergeGroups(inherited, local);
}

function pathLabel(path: readonly string[]): string {
    return path.length === 0 ? '$' : `$.${path.join('.')}`;
}

function groupMetadataAt(
    group: JsonRecord,
    path: readonly string[],
): TokenGroupMetadata | undefined {
    const metadataPath = pathKey(path) || '$';
    const type = group.$type === undefined ? undefined : parseTokenType(group.$type, `${pathLabel(path)}.$type`);
    const description = group.$description === undefined
        ? undefined
        : parseDescription(group.$description, `${pathLabel(path)}.$description`);
    const deprecated = group.$deprecated === undefined
        ? undefined
        : parseDeprecation(group.$deprecated, `${pathLabel(path)}.$deprecated`);
    const extensions = group.$extensions === undefined
        ? undefined
        : parseExtensions(group.$extensions, `${pathLabel(path)}.$extensions`);
    if (type === undefined && description === undefined && deprecated === undefined && extensions === undefined) {
        return undefined;
    }
    return {
        path: metadataPath,
        ...(type === undefined ? {} : {type}),
        ...(description === undefined ? {} : {description}),
        ...(deprecated === undefined ? {} : {deprecated}),
        ...(extensions === undefined ? {} : {extensions}),
    };
}

function collectTokens(
    group: JsonRecord,
    path: readonly string[],
    inheritedType: DtcgTokenType | undefined,
    inheritedDeprecated: boolean | string | undefined,
    ancestors: readonly TokenGroupMetadata[],
    tokens: RawToken[],
): void {
    const groupType = group.$type === undefined
        ? inheritedType
        : parseTokenType(group.$type, `${pathLabel(path)}.$type`);
    const groupDeprecated = group.$deprecated === undefined
        ? inheritedDeprecated
        : parseDeprecation(group.$deprecated, `${pathLabel(path)}.$deprecated`);
    const metadata = groupMetadataAt(group, path);
    const nextAncestors = metadata === undefined ? ancestors : [...ancestors, metadata];

    for (const key of Object.keys(group)) {
        if (['$type', '$description', '$deprecated', '$extensions', '$extends'].includes(key)) {
            continue;
        }
        if (path.length === 0 && key === '$schema') {
            continue;
        }
        if (key === '$root') {
            const rootToken = recordAt(group[key], `${pathLabel(path)}.$root`);
            if (!isTokenNode(rootToken)) {
                fail(`${pathLabel(path)}.$root`, 'A group root must be a token');
            }
            collectToken(rootToken, [...path, '$root'], groupType, groupDeprecated, nextAncestors, tokens);
            continue;
        }
        if (key.startsWith('$')) {
            fail(`${pathLabel(path)}.${key}`, `Unsupported group property: ${key}`);
        }
        validateName(key, `${pathLabel(path)}.${key}`);
        const child = recordAt(group[key], `${pathLabel(path)}.${key}`);
        if (isTokenNode(child)) {
            collectToken(child, [...path, key], groupType, groupDeprecated, nextAncestors, tokens);
        } else {
            collectTokens(child, [...path, key], groupType, groupDeprecated, nextAncestors, tokens);
        }
    }
}

function collectToken(
    token: JsonRecord,
    path: readonly string[],
    inheritedType: DtcgTokenType | undefined,
    inheritedDeprecated: boolean | string | undefined,
    groupMetadata: readonly TokenGroupMetadata[],
    tokens: RawToken[],
): void {
    const sourcePath = `${pathLabel(path)}.$value`;
    for (const key of Object.keys(token)) {
        if (!tokenProperties.includes(key)) {
            fail(`${pathLabel(path)}.${key}`, `Unsupported token property: ${key}`);
        }
    }
    if (!hasOwn(token, '$value')) {
        fail(sourcePath, 'Token is missing $value');
    }
    const type = token.$type === undefined
        ? inheritedType
        : parseTokenType(token.$type, `${pathLabel(path)}.$type`);
    const description = token.$description === undefined
        ? undefined
        : parseDescription(token.$description, `${pathLabel(path)}.$description`);
    const deprecated = token.$deprecated === undefined
        ? inheritedDeprecated
        : parseDeprecation(token.$deprecated, `${pathLabel(path)}.$deprecated`);
    const extensions = token.$extensions === undefined
        ? undefined
        : parseExtensions(token.$extensions, `${pathLabel(path)}.$extensions`);
    tokens.push({path, sourcePath, value: token.$value, type, description, deprecated, extensions, groupMetadata});
}

function expectObject(value: unknown, path: string): JsonRecord {
    if (!isRecord(value)) {
        return fail(path, 'Expected an object value');
    }
    return value;
}

function expectArray(value: unknown, path: string): readonly TokenValue[] {
    if (!Array.isArray(value)) {
        return fail(path, 'Expected an array value');
    }
    return value.map((item, index) => tokenValueAt(item, `${path}[${index}]`));
}

function expectNumber(value: unknown, path: string): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fail(path, 'Expected a finite number');
    }
    return value;
}

function expectString(value: unknown, path: string): string {
    if (typeof value !== 'string') {
        return fail(path, 'Expected a string');
    }
    return value;
}

function assertFields(
    record: JsonRecord,
    path: string,
    required: readonly string[],
    optional: readonly string[] = [],
): void {
    for (const key of required) {
        if (!hasOwn(record, key)) {
            fail(path, `Missing required property ${key}`);
        }
    }
    const allowed = [...required, ...optional];
    for (const key of Object.keys(record)) {
        if (!allowed.includes(key)) {
            fail(`${path}.${key}`, `Unsupported value property: ${key}`);
        }
    }
}

function validateDimension(value: TokenValue, path: string): void {
    const dimension = expectObject(value, path);
    assertFields(dimension, path, ['value', 'unit']);
    expectNumber(dimension.value, `${path}.value`);
    const unit = expectString(dimension.unit, `${path}.unit`);
    if (unit !== 'px' && unit !== 'rem') {
        fail(`${path}.unit`, `Unsupported dimension unit: ${unit}`);
    }
}

function validateDuration(value: TokenValue, path: string): void {
    const duration = expectObject(value, path);
    assertFields(duration, path, ['value', 'unit']);
    if (expectNumber(duration.value, `${path}.value`) < 0) {
        fail(`${path}.value`, 'Duration cannot be negative');
    }
    const unit = expectString(duration.unit, `${path}.unit`);
    if (unit !== 'ms' && unit !== 's') {
        fail(`${path}.unit`, `Unsupported duration unit: ${unit}`);
    }
}

function validateColor(value: TokenValue, path: string): void {
    const color = expectObject(value, path);
    assertFields(color, path, ['colorSpace', 'components'], ['alpha', 'hex']);
    const colorSpace = expectString(color.colorSpace, `${path}.colorSpace`);
    if (!isOneOf(colorSpace, [
        'srgb', 'srgb-linear', 'hsl', 'hwb', 'lab', 'lch', 'oklab', 'oklch',
        'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec2020', 'xyz-d65', 'xyz-d50',
    ])) {
        fail(`${path}.colorSpace`, `Unsupported color space: ${colorSpace}`);
    }
    const components = expectArray(color.components, `${path}.components`);
    if (components.length !== 3) {
        fail(`${path}.components`, 'A color must have exactly three components');
    }
    components.forEach((component, index) => {
        validateColorComponent(colorSpace, expectNumber(component, `${path}.components[${index}]`), index, `${path}.components[${index}]`);
    });
    if (hasOwn(color, 'alpha')) {
        const alpha = expectNumber(color.alpha, `${path}.alpha`);
        if (alpha < 0 || alpha > 1) {
            fail(`${path}.alpha`, 'Color alpha must be between 0 and 1');
        }
    }
    if (hasOwn(color, 'hex')) {
        const hex = expectString(color.hex, `${path}.hex`);
        if (!/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(hex)) {
            fail(`${path}.hex`, 'Color hex must use a supported #RGB, #RGBA, #RRGGBB, or #RRGGBBAA form');
        }
    }
}

function validateColorComponent(colorSpace: string, value: number, index: number, path: string): void {
    let minimum: number | undefined;
    let maximum: number | undefined;
    let exclusiveMaximum = false;
    if (['srgb', 'srgb-linear', 'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec2020', 'xyz-d65', 'xyz-d50'].includes(colorSpace)) {
        minimum = 0;
        maximum = 1;
    } else if (colorSpace === 'hsl' || colorSpace === 'hwb') {
        minimum = 0;
        maximum = index === 0 ? 360 : 100;
        exclusiveMaximum = index === 0;
    } else if (colorSpace === 'lab') {
        if (index === 0) {
            minimum = 0;
            maximum = 100;
        }
    } else if (colorSpace === 'lch') {
        if (index === 0) {
            minimum = 0;
            maximum = 100;
        } else if (index === 1) {
            minimum = 0;
        } else {
            minimum = 0;
            maximum = 360;
            exclusiveMaximum = true;
        }
    } else if (colorSpace === 'oklab' || colorSpace === 'oklch') {
        if (index === 0) {
            minimum = 0;
            maximum = 1;
        } else if (colorSpace === 'oklch' && index === 1) {
            minimum = 0;
        } else if (colorSpace === 'oklch') {
            minimum = 0;
            maximum = 360;
            exclusiveMaximum = true;
        }
    }
    if (minimum !== undefined && value < minimum) {
        fail(path, `Color component must be at least ${minimum}`);
    }
    if (maximum !== undefined && (exclusiveMaximum ? value >= maximum : value > maximum)) {
        fail(path, `Color component must be less than ${maximum}`);
    }
}

function isOneOf(value: string, choices: readonly string[]): boolean {
    return choices.some((choice) => choice === value);
}

function validateFontWeight(value: TokenValue, path: string): void {
    if (typeof value === 'number') {
        if (!Number.isFinite(value) || value < 1 || value > 1000) {
            fail(path, 'Font weight must be between 1 and 1000');
        }
        return;
    }
    if (typeof value !== 'string' || !isOneOf(value, [
        'thin', 'hairline', 'extra-light', 'ultra-light', 'light', 'normal', 'regular', 'book',
        'medium', 'semi-bold', 'demi-bold', 'bold', 'extra-bold', 'ultra-bold', 'black', 'heavy',
        'extra-black', 'ultra-black',
    ])) {
        fail(path, 'Invalid font weight');
    }
}

function validateCubicBezier(value: TokenValue, path: string): void {
    const points = expectArray(value, path);
    if (points.length !== 4) {
        fail(path, 'A cubicBezier value must contain four numbers');
    }
    const x1 = expectNumber(points[0], `${path}[0]`);
    expectNumber(points[1], `${path}[1]`);
    const x2 = expectNumber(points[2], `${path}[2]`);
    expectNumber(points[3], `${path}[3]`);
    if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) {
        fail(path, 'Cubic Bezier x coordinates must be between 0 and 1');
    }
}

function validateStrokeStyle(value: TokenValue, path: string): void {
    if (typeof value === 'string') {
        if (!isOneOf(value, ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'outset', 'inset'])) {
            fail(path, `Invalid stroke style: ${value}`);
        }
        return;
    }
    const stroke = expectObject(value, path);
    assertFields(stroke, path, ['dashArray', 'lineCap']);
    const dashArray = expectArray(tokenValueAt(stroke.dashArray, `${path}.dashArray`), `${path}.dashArray`);
    dashArray.forEach((dimension, index) => validateDimension(dimension, `${path}.dashArray[${index}]`));
    const lineCap = expectString(stroke.lineCap, `${path}.lineCap`);
    if (!isOneOf(lineCap, ['round', 'butt', 'square'])) {
        fail(`${path}.lineCap`, `Invalid stroke line cap: ${lineCap}`);
    }
}

function validateShadow(value: TokenValue, path: string): void {
    const shadow = expectObject(value, path);
    assertFields(shadow, path, ['color', 'offsetX', 'offsetY', 'blur', 'spread'], ['inset']);
    validateColor(tokenValueAt(shadow.color, `${path}.color`), `${path}.color`);
    for (const property of ['offsetX', 'offsetY', 'blur', 'spread']) {
        validateDimension(tokenValueAt(shadow[property], `${path}.${property}`), `${path}.${property}`);
    }
    if (hasOwn(shadow, 'inset') && typeof shadow.inset !== 'boolean') {
        fail(`${path}.inset`, 'Shadow inset must be a boolean');
    }
}

function validateComposite(
    type: 'border' | 'transition' | 'shadow' | 'gradient' | 'typography',
    value: TokenValue,
    path: string,
): void {
    if (type === 'border') {
        const border = expectObject(value, path);
        assertFields(border, path, ['color', 'width', 'style']);
        validateColor(tokenValueAt(border.color, `${path}.color`), `${path}.color`);
        validateDimension(tokenValueAt(border.width, `${path}.width`), `${path}.width`);
        validateStrokeStyle(tokenValueAt(border.style, `${path}.style`), `${path}.style`);
        return;
    }
    if (type === 'transition') {
        const transition = expectObject(value, path);
        assertFields(transition, path, ['duration', 'delay', 'timingFunction']);
        validateDuration(tokenValueAt(transition.duration, `${path}.duration`), `${path}.duration`);
        validateDuration(tokenValueAt(transition.delay, `${path}.delay`), `${path}.delay`);
        validateCubicBezier(tokenValueAt(transition.timingFunction, `${path}.timingFunction`), `${path}.timingFunction`);
        return;
    }
    if (type === 'shadow') {
        if (Array.isArray(value)) {
            if (value.length === 0) {
                fail(path, 'A shadow array cannot be empty');
            }
            value.forEach((item, index) => validateShadow(item, `${path}[${index}]`));
            return;
        }
        validateShadow(value, path);
        return;
    }
    if (type === 'gradient') {
        const stops = expectArray(value, path);
        if (stops.length === 0) {
            fail(path, 'A gradient must contain at least one stop');
        }
        stops.forEach((stop, index) => {
            const stopPath = `${path}[${index}]`;
            const stopRecord = expectObject(stop, stopPath);
            assertFields(stopRecord, stopPath, ['color', 'position']);
            validateColor(tokenValueAt(stopRecord.color, `${stopPath}.color`), `${stopPath}.color`);
            const position = expectNumber(stopRecord.position, `${stopPath}.position`);
            if (position < 0 || position > 1) {
                fail(`${stopPath}.position`, 'Gradient positions must be between 0 and 1');
            }
        });
        return;
    }
    const typography = expectObject(value, path);
    assertFields(typography, path, ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight']);
    validateFontFamily(tokenValueAt(typography.fontFamily, `${path}.fontFamily`), `${path}.fontFamily`);
    validateDimension(tokenValueAt(typography.fontSize, `${path}.fontSize`), `${path}.fontSize`);
    validateFontWeight(tokenValueAt(typography.fontWeight, `${path}.fontWeight`), `${path}.fontWeight`);
    validateDimension(tokenValueAt(typography.letterSpacing, `${path}.letterSpacing`), `${path}.letterSpacing`);
    expectNumber(typography.lineHeight, `${path}.lineHeight`);
}

function validateFontFamily(value: TokenValue, path: string): void {
    if (typeof value === 'string') {
        return;
    }
    const families = expectArray(value, path);
    if (families.length === 0) {
        fail(path, 'A fontFamily array cannot be empty');
    }
    families.forEach((family, index) => expectString(family, `${path}[${index}]`));
}

function validateTokenValue(type: DtcgTokenType, value: TokenValue, path: string): void {
    switch (type) {
        case 'color':
            validateColor(value, path);
            return;
        case 'dimension':
            validateDimension(value, path);
            return;
        case 'fontFamily':
            validateFontFamily(value, path);
            return;
        case 'fontWeight':
            validateFontWeight(value, path);
            return;
        case 'duration':
            validateDuration(value, path);
            return;
        case 'cubicBezier':
            validateCubicBezier(value, path);
            return;
        case 'number':
            expectNumber(value, path);
            return;
        case 'strokeStyle':
            validateStrokeStyle(value, path);
            return;
        case 'border':
        case 'transition':
        case 'shadow':
        case 'gradient':
        case 'typography':
            validateComposite(type, value, path);
            return;
        default: {
            const exhaustive: never = type;
            return exhaustive;
        }
    }
}

function lookupPointer(root: unknown, segments: readonly string[], reference: string, path: string): unknown {
    let current = root;
    for (const segment of segments) {
        if (Array.isArray(current)) {
            if (!/^(0|[1-9]\d*)$/.test(segment)) {
                return fail(path, `Invalid array index in JSON Pointer: ${reference}`);
            }
            const index = Number(segment);
            if (index >= current.length) {
                return fail(path, `Unresolved JSON Pointer: ${reference}`);
            }
            current = current[index];
        } else if (isRecord(current) && hasOwn(current, segment)) {
            current = current[segment];
        } else {
            return fail(path, `Unresolved JSON Pointer: ${reference}`);
        }
    }
    return current;
}

function mergeReferencedObject(target: TokenValue, siblings: JsonRecord, path: string): TokenValue {
    if (Object.keys(siblings).length === 0) {
        return target;
    }
    if (!isRecord(target)) {
        return fail(path, 'JSON Pointer siblings can only override an object value');
    }
    const merged: Record<string, TokenValue> = {};
    for (const key of Object.keys(target)) {
        defineOwn(merged, key, tokenValueAt(target[key], `${path}.${key}`));
    }
    for (const key of Object.keys(siblings)) {
        defineOwn(merged, key, tokenValueAt(siblings[key], `${path}.${key}`));
    }
    return merged;
}

function hasCurlySyntax(value: string): boolean {
    return value.includes('{') || value.includes('}');
}

export function normalizeDtcgDocument(separator: string, document: unknown): readonly TokenEntry[] {
    const cloned = cloneJson(document, '$');
    const root = recordAt(cloned, '$');
    const groups = new Map<string, JsonRecord>();
    const pointerGroups = new Map<string, GroupReference>();
    collectGroups(root, [], groups, pointerGroups);
    const expandedRoot = expandGroup([], groups, pointerGroups, new Set());

    const rawTokens: RawToken[] = [];
    collectTokens(expandedRoot, [], undefined, undefined, [], rawTokens);
    const tokensByPath = new Map<string, RawToken>();
    const tokensByValuePointer = new Map<string, RawToken>();
    for (const token of rawTokens) {
        const key = pathKey(token.path);
        if (tokensByPath.has(key)) {
            fail(token.sourcePath, `Duplicate token path: ${key}`);
        }
        tokensByPath.set(key, token);
        tokensByValuePointer.set(pointerKey([...token.path, '$value']), token);
    }

    const resolved = new Map<string, ResolvedToken>();

    function resolveToken(token: RawToken, active: readonly string[]): ResolvedToken {
        const key = pathKey(token.path);
        const cached = resolved.get(key);
        if (cached !== undefined) {
            return cached;
        }
        if (active.includes(key)) {
            return fail(token.sourcePath, `Token reference cycle detected for ${key}`);
        }
        const nextActive = [...active, key];
        let target: ResolvedToken | undefined;
        const alias = typeof token.value === 'string' ? curlyReference(token.value) : undefined;
        if (alias !== undefined) {
            const targetToken = tokensByPath.get(alias);
            if (targetToken === undefined) {
                fail(token.sourcePath, `Unresolved token reference: {${alias}}`);
            }
            target = resolveToken(targetToken, nextActive);
        } else if (isRecord(token.value) && typeof token.value.$ref === 'string') {
            const pointer = normalizedPointer(token.value.$ref, token.sourcePath);
            const targetToken = tokensByValuePointer.get(pointer);
            if (targetToken !== undefined) {
                target = resolveToken(targetToken, nextActive);
            }
        }

        const directReference = isRecord(token.value) && typeof token.value.$ref === 'string'
            && Object.keys(token.value).length === 1;
        const value = alias !== undefined || (target !== undefined && directReference)
            ? target?.value ?? null
            : resolveValue(token.value, token.sourcePath, [], nextActive);
        const type = token.type ?? target?.type;
        if (type === undefined) {
            fail(`${pathLabel(token.path)}.$type`, 'Token type is missing and cannot be inferred from a reference');
        }
        if (target !== undefined && token.type !== undefined && token.type !== target.type) {
            fail(`${pathLabel(token.path)}.$type`, `Alias type ${token.type} does not match referenced type ${target.type}`);
        }
        validateTokenValue(type, value, token.sourcePath);
        const result = {source: token, type, value};
        resolved.set(key, result);
        return result;
    }

    function resolveValue(
        value: unknown,
        path: string,
        activeReferences: readonly string[],
        activeTokens: readonly string[],
    ): TokenValue {
        if (typeof value === 'string') {
            const alias = curlyReference(value);
            if (alias !== undefined) {
                const target = tokensByPath.get(alias);
                if (target === undefined) {
                    return fail(path, `Unresolved token reference: {${alias}}`);
                }
                return resolveToken(target, activeTokens).value;
            }
            if (hasCurlySyntax(value)) {
                return fail(path, `Malformed token reference: ${value}`);
            }
            return value;
        }
        if (Array.isArray(value)) {
            return value.map((item, index) => resolveValue(item, `${path}[${index}]`, activeReferences, activeTokens));
        }
        if (isRecord(value)) {
            if (hasOwn(value, '$ref')) {
                const reference = expectString(value.$ref, `${path}.$ref`);
                const segments = pointerSegments(reference, `${path}.$ref`);
                const pointer = pointerKey(segments);
                if (activeReferences.includes(pointer)) {
                    return fail(path, `JSON Pointer reference cycle detected: ${reference}`);
                }
                const pointerToken = tokensByValuePointer.get(pointer);
                let resolvedTarget: TokenValue;
                if (pointerToken === undefined) {
                    const pointerValue = lookupPointer(expandedRoot, segments, reference, path);
                    resolvedTarget = resolveValue(pointerValue, path, [...activeReferences, pointer], activeTokens);
                } else {
                    resolvedTarget = resolveToken(pointerToken, activeTokens).value;
                }
                const siblings: JsonRecord = {};
                for (const key of Object.keys(value)) {
                    if (key !== '$ref') {
                        defineOwn(siblings, key, resolveValue(value[key], `${path}.${key}`, [...activeReferences, pointer], activeTokens));
                    }
                }
                return mergeReferencedObject(resolvedTarget, siblings, path);
            }
            const result: Record<string, TokenValue> = {};
            for (const key of Object.keys(value)) {
                defineOwn(result, key, resolveValue(value[key], `${path}.${key}`, activeReferences, activeTokens));
            }
            return result;
        }
        return tokenValueAt(value, path);
    }

    const normalized: TokenEntry[] = [];
    const registryNames = new Set<string>();
    for (const token of rawTokens) {
        const tokenResult = resolveToken(token, []);
        const name = token.path.join(separator);
        if (registryNames.has(name)) {
            fail(token.sourcePath, `Multiple DTCG paths map to registry token ${name}`);
        }
        registryNames.add(name);
        normalized.push({
            name,
            value: tokenResult.value,
            type: tokenResult.type,
            ...(token.description === undefined ? {} : {description: token.description}),
            ...(token.deprecated === undefined ? {} : {deprecated: token.deprecated}),
            ...(token.extensions === undefined ? {} : {extensions: token.extensions}),
            ...(token.groupMetadata.length === 0 ? {} : {groupMetadata: token.groupMetadata}),
        });
    }

    return normalized;
}
