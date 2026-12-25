import { SentroError } from '../errors';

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