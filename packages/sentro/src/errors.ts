/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export type SentroErrorCode =
  | 'INVALID_TOKEN'
  | 'INVALID_KEY'
  | 'INVALID_BREAKPOINT'
  | 'INVALID_SELECTOR'
  | 'INVALID_DTCG'
  | 'INVALID_CONFIGURATION'
  | 'INVALID_ARGUMENT'
  | 'USER_ERROR';

export interface SentroErrorOptions {
  readonly code: SentroErrorCode;
  readonly message: string;
  readonly source?: string;
}

export class SentroError extends Error {
  readonly code: SentroErrorCode;
  readonly source: string | undefined;

  constructor(options: SentroErrorOptions) {
    super(options.source ? `${options.source}: ${options.message}` : options.message);
    this.name = 'SentroError';
    this.code = options.code;
    this.source = options.source;
  }
}

export function throwError(message: string, source?: string): never {
  throw new SentroError({ code: 'USER_ERROR', message, source });
}

export function throwWarning(message: string, source?: string): string {
  const label = source ? `WARN [${source}]:` : 'WARN:';
  return `${label} ${message}`;
}