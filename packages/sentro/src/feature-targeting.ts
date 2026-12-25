/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {SentroError} from './errors';

export type FeatureQuery = string
    | { readonly kind: 'all' | 'any'; readonly queries: readonly FeatureQuery[] }
    | { readonly kind: 'without'; readonly query: FeatureQuery };

export interface FeatureTarget {
    readonly feature: string;
    readonly included: boolean;
}

export interface FeatureTargetingApi {
    all(...queries: readonly FeatureQuery[]): FeatureQuery;

    any(...queries: readonly FeatureQuery[]): FeatureQuery;

    without(query: FeatureQuery): FeatureQuery;

    createTarget(query: FeatureQuery, feature: string): FeatureTarget;

    targets<T>(target: FeatureTarget, content: T): T | undefined;
}

function invalidQuery(message: string): never {
    throw new SentroError({
        code: 'INVALID_ARGUMENT',
        message,
        source: 'featureTargeting',
    });
}

function isQueryRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseQuery(value: unknown, active = new Set<object>()): FeatureQuery {
    if (typeof value === 'string') {
        if (value.length === 0) {
            return invalidQuery('Feature names cannot be empty.');
        }
        return value;
    }
    if (!isQueryRecord(value)) {
        return invalidQuery('Feature queries must be feature names or query objects.');
    }
    if (active.has(value)) {
        return invalidQuery('Feature query objects cannot contain cycles.');
    }

    active.add(value);
    try {
        if (value.kind === 'all' || value.kind === 'any') {
            if (!Array.isArray(value.queries)) {
                return invalidQuery(`The ${value.kind} feature query must contain a queries array.`);
            }
            return {
                kind: value.kind,
                queries: value.queries.map((query) => parseQuery(query, active)),
            };
        }
        if (value.kind === 'without') {
            return {kind: 'without', query: parseQuery(value.query, active)};
        }
        return invalidQuery('Feature query objects must use the all, any, or without kind.');
    } finally {
        active.delete(value);
    }
}

function matches(query: FeatureQuery, feature: string): boolean {
    if (typeof query === 'string') {
        return query === feature;
    }

    switch (query.kind) {
        case 'all':
            return query.queries.every((child) => matches(child, feature));
        case 'any':
            return query.queries.some((child) => matches(child, feature));
        case 'without':
            return !matches(query.query, feature);
        default: {
            const exhaustive: never = query;
            return exhaustive;
        }
    }
}

function all(...queries: readonly FeatureQuery[]): FeatureQuery {
    return {kind: 'all', queries};
}

function any(...queries: readonly FeatureQuery[]): FeatureQuery {
    return {kind: 'any', queries};
}

function without(query: FeatureQuery): FeatureQuery {
    return {kind: 'without', query};
}

function createTarget(query: FeatureQuery, feature: string): FeatureTarget {
    if (typeof feature !== 'string' || feature.length === 0) {
        return invalidQuery('Target feature names cannot be empty.');
    }

    const parsedQuery = parseQuery(query);
    return Object.freeze({feature, included: matches(parsedQuery, feature)});
}

function targets<T>(target: FeatureTarget, content: T): T | undefined {
    return target.included ? content : undefined;
}

export const featureTargeting: FeatureTargetingApi = Object.freeze({
    all,
    any,
    without,
    createTarget,
    targets,
});
