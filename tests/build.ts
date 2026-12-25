/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createRegistry, emitLinariaSource } from '../packages/sentro/src';

const testsDirectory = path.resolve('tests');
const outputDirectory = path.join(testsDirectory, `.sentro-linaria-${process.pid}-`);
const generatedDirectory = mkdtempSync(outputDirectory);
const outputPath = path.join(testsDirectory, 'build.css');

try {
  const extractionDirectory = path.join(generatedDirectory, 'output');
  const sourcePath = path.join(generatedDirectory, 'styles.ts');
  const registry = createRegistry({
    prefix: 'sdc',
    namespace: 'primitive',
    context: 'theme',
  });

  registry.tokens.create('color-red', '#f00', { type: 'color' });
  registry.tokens.create('color-blue', 'hsl(240, 100%, 50%)', { type: 'color' });
  registry.tokens.create('color-blue-light', {
    colorSpace: 'oklch',
    components: [0.856, 0.049, 219.654],
  }, { type: 'color' });
  registry.tokens.create('space-small', { value: 4, unit: 'px' }, { type: 'dimension' });
  registry.tokens.create('typography-heading', {
    fontFamily: 'Inter',
    fontSize: { value: 16, unit: 'px' },
    fontWeight: 400,
    letterSpacing: { value: 1, unit: 'px' },
    lineHeight: 1.2,
  }, { type: 'typography' });

  mkdirSync(extractionDirectory, { recursive: true });
  writeFileSync(sourcePath, emitLinariaSource(registry));

  const extraction = spawnSync('wyw-in-js', [
    '--source-root', '.',
    '--out-dir', extractionDirectory,
    'styles.ts',
  ], {
    cwd: generatedDirectory,
    stdio: 'inherit',
  });

  if (extraction.error) {
    throw extraction.error;
  }
  if (extraction.status !== 0) {
    throw new Error(`Linaria CSS extraction failed with exit code ${extraction.status ?? 1}.`);
  }

  renameSync(path.join(extractionDirectory, 'styles.css'), outputPath);
} finally {
  rmSync(generatedDirectory, { recursive: true, force: true });
}
