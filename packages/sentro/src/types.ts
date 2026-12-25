/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export interface TokenObject {
    readonly [key: string]: TokenValue;
}

export type TokenValue =
    | string
    | number
    | boolean
    | null
    | readonly TokenValue[]
    | TokenObject;

export interface TokenMetadata {
    readonly type?: string;
    readonly description?: string;
    readonly deprecated?: boolean | string;
    readonly extensions?: Readonly<Record<string, TokenValue>>;
    readonly groupMetadata?: readonly TokenGroupMetadata[];
}

export interface TokenGroupMetadata {
    readonly path: string;
    readonly type?: string;
    readonly description?: string;
    readonly deprecated?: boolean | string;
    readonly extensions?: Readonly<Record<string, TokenValue>>;
}

export interface TokenEntry extends TokenMetadata {
    readonly name: string;
    readonly value: TokenValue;
}

export interface TokenCreationResult {
    readonly tokenNames: readonly string[];
}

export type TokenGroup = TokenObject;
export type BreakpointValue = string | number;

export interface BreakpointGroup {
    readonly [key: string]: BreakpointValue | BreakpointGroup;
}

export interface RegistryOptions {
    readonly prefix?: string;
    readonly namespace?: string;
    readonly context?: string;
    readonly separator?: string;
    readonly tokenValidation?: boolean;
    readonly keyValidation?: boolean;
    readonly breakpointValidation?: boolean;
    readonly strictValues?: boolean;
    readonly verbose?: boolean;
}

export interface RegistryConfiguration {
    readonly prefix: string;
    readonly namespace: string;
    readonly context: string;
    readonly separator: string;
    readonly tokenValidation: boolean;
    readonly keyValidation: boolean;
    readonly breakpointValidation: boolean;
    readonly strictValues: boolean;
    readonly verbose: boolean;
}

export interface RegistryFilter {
    readonly targets?: readonly string[];
    readonly exceptions?: readonly string[];
}

export type BreakpointContext = 'min' | 'max';
export type BreakpointProperty = 'width' | 'height';

export interface BreakpointOptions {
    readonly context?: BreakpointContext;
    readonly property?: BreakpointProperty;
}
