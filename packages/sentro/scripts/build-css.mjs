#!/usr/bin/env node

/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRegistry, emitLinariaSource} from '../dist/index.js';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const defaultInput = path.join(packageRoot, 'fixtures/default-tokens.json');
const argumentsList = process.argv.slice(2);
const hasInput = Boolean(argumentsList[0] && !argumentsList[0].startsWith('--'));
const inputPath = hasInput
    ? path.resolve(process.cwd(), argumentsList.shift())
    : defaultInput;
const registryOptions = {
    prefix: 'sentro',
    namespace: 'starter',
    context: 'theme',
};
let outputPath = hasInput
    ? path.resolve(process.cwd(), 'sentro.css')
    : path.join(packageRoot, 'dist/styles.css');

while (argumentsList.length > 0) {
    const flag = argumentsList.shift();
    const value = argumentsList.shift();
    if (value === undefined) {
        throw new Error(`Missing value for ${flag}`);
    }
    if (flag === '--out') {
        outputPath = path.resolve(process.cwd(), value);
    } else if (flag === '--prefix') {
        registryOptions.prefix = value;
    } else if (flag === '--namespace') {
        registryOptions.namespace = value;
    } else if (flag === '--context') {
        registryOptions.context = value;
    } else if (flag === '--separator') {
        registryOptions.separator = value;
    } else {
        throw new Error(`Unknown option: ${flag}`);
    }
}

const document = JSON.parse(readFileSync(inputPath, 'utf8'));
const registry = createRegistry(registryOptions);
registry.tokens.create(document);

const outputDirectory = path.dirname(outputPath);
const generatedDirectory = path.join(outputDirectory, `.sentro-linaria-${process.pid}`);
const extractionDirectory = path.join(generatedDirectory, 'output');
const sourcePath = path.join(generatedDirectory, 'styles.ts');
mkdirSync(outputDirectory, {recursive: true});
mkdirSync(extractionDirectory, {recursive: true});
writeFileSync(sourcePath, emitLinariaSource(registry));

try {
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
        process.exitCode = extraction.status ?? 1;
    } else {
        const extractedPath = path.join(extractionDirectory, 'styles.css');
        renameSync(extractedPath, outputPath);
    }
} finally {
    rmSync(generatedDirectory, {recursive: true, force: true});
}
