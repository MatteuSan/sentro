/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {SentroError} from '../errors';

export class DtcgImportError extends SentroError {
    readonly path: string;

    constructor(path: string, message: string) {
        super({
            code: 'INVALID_DTCG',
            message: `${message} at ${path}.`,
            source: 'tokens.create',
        });
        this.name = 'DtcgImportError';
        this.path = path;
    }
}
