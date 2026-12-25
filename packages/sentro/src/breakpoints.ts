/*
 * Copyright (c) MatteuSan and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { SentroError } from './errors';
import { filterRegistryKeys } from './registry-utils';
import {
  BreakpointContext,
  BreakpointGroup,
  BreakpointOptions,
  BreakpointProperty,
  BreakpointValue,
  RegistryConfiguration,
  RegistryFilter,
} from './types';

export interface BreakpointApi {
  configure(group: BreakpointGroup): void;
  check(name: string): boolean;
  get(name: string): BreakpointValue | undefined;
  create(name: string, options?: BreakpointOptions): string;
  registryGet(filter?: RegistryFilter): string[];
}

function subtractOne(value: BreakpointValue): BreakpointValue {
  if (typeof value === 'number') {
    return value - 1;
  }
  const match = /^(-?\d+(?:\.\d+)?)([a-z%]+)$/i.exec(value);
  if (match === null) {
    throw new SentroError({
      code: 'INVALID_BREAKPOINT',
      message: `Cannot create a max breakpoint from ${value}; use a numeric CSS dimension.`,
      source: 'breakpoints.create',
    });
  }
  const dimension = match[1];
  const unit = match[2];
  if (dimension === undefined || unit === undefined) {
    throw new SentroError({
      code: 'INVALID_BREAKPOINT',
      message: `Cannot create a max breakpoint from ${value}.`,
      source: 'breakpoints.create',
    });
  }
  return `${Number(dimension) - 1}${unit}`;
}

export function createBreakpoints(
  configuration: RegistryConfiguration,
  breakpointValues: Map<string, BreakpointValue>,
): BreakpointApi {
  function assertRegistered(name: string): void {
    if (!breakpointValues.has(name) && configuration.breakpointValidation) {
      const available = configuration.verbose
        ? ` Registered breakpoints: ${[...breakpointValues.keys()].join(', ')}`
        : '';
      throw new SentroError({
        code: 'INVALID_BREAKPOINT',
        message: `Invalid breakpoint: ${name}.${available}`,
        source: 'breakpoints.get',
      });
    }
  }

  function registerGroup(parent: string, group: BreakpointGroup): void {
    for (const key of Object.keys(group)) {
      const value = group[key];
      if (key === 'default') {
        if (typeof value === 'object') {
          registerGroup(parent, value);
        } else {
          breakpointValues.set(parent || key, value);
        }
        continue;
      }
      const name = parent ? `${parent}${configuration.separator}${key}` : key;
      if (typeof value === 'object') {
        registerGroup(name, value);
      } else {
        breakpointValues.set(name, value);
      }
    }
  }

  function get(name: string): BreakpointValue | undefined {
    assertRegistered(name);
    return breakpointValues.get(name);
  }

  function create(name: string, options: BreakpointOptions = {}): string {
    const context: BreakpointContext = options.context ?? 'min';
    const property: BreakpointProperty = options.property ?? 'width';
    const value = get(name);
    if (value === undefined) {
      throw new SentroError({
        code: 'INVALID_BREAKPOINT',
        message: `Invalid breakpoint: ${name}.`,
        source: 'breakpoints.create',
      });
    }
    const queryValue = context === 'max' ? subtractOne(value) : value;
    return `screen and (${context}-${property}: ${queryValue})`;
  }

  return {
    configure(group: BreakpointGroup): void {
      registerGroup('', group);
    },
    check(name: string): boolean {
      return breakpointValues.has(name);
    },
    get,
    create,
    registryGet(filter?: RegistryFilter): string[] {
      return filterRegistryKeys([...breakpointValues.keys()], filter);
    },
  };
}