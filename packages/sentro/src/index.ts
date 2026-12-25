/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as utilityFunctions from './utilities';
import * as validationFunctions from './validation';

export {createRegistry} from './registry';
export type {Registry} from './registry';
export {featureTargeting} from './feature-targeting';
export type {FeatureQuery, FeatureTarget, FeatureTargetingApi} from './feature-targeting';
export {DtcgImportError} from './dtcg';
export type {DtcgImportResult, DtcgTokenType} from './dtcg';
export {emitLinariaSource} from './linaria';
export {SentroError, throwError, throwWarning} from './errors';
export type {SentroErrorCode, SentroErrorOptions} from './errors';
export {isEmpty, isType, hasItem, hasProperty} from './validation';
export {toRem, toEm, pxToRem, colorWithAlpha, stringReplace, stringSplit, lineClamp, prefix} from './utilities';
export type {CssDeclaration} from './utilities';
export type {
    BreakpointContext,
    BreakpointGroup,
    BreakpointOptions,
    BreakpointProperty,
    BreakpointValue,
    RegistryConfiguration,
    RegistryFilter,
    RegistryOptions,
    TokenEntry,
    TokenCreationResult,
    TokenGroupMetadata,
    TokenGroup,
    TokenMetadata,
    TokenValue,
} from './types';

export const utilities = utilityFunctions;
export const validators = validationFunctions;
