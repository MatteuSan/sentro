/*
 * Copyright (c) 2026 MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {RegistryFilter} from './types';

export function filterRegistryKeys(keys: readonly string[], filter?: RegistryFilter): string[] {
    const targets = filter?.targets ?? [];
    if (targets.length > 0) {
        return keys.filter((key) => targets.some((target) => key.startsWith(target)));
    }
    const exceptions = filter?.exceptions ?? [];
    if (exceptions.length > 0) {
        return keys.filter((key) => !exceptions.includes(key));
    }
    return [...keys];
}
