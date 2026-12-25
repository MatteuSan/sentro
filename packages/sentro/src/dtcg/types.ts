/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {TokenCreationResult} from '../types';

export type DtcgTokenType =
    | 'color'
    | 'dimension'
    | 'fontFamily'
    | 'fontWeight'
    | 'duration'
    | 'cubicBezier'
    | 'number'
    | 'strokeStyle'
    | 'border'
    | 'transition'
    | 'shadow'
    | 'gradient'
    | 'typography';

export type DtcgImportResult = TokenCreationResult;
