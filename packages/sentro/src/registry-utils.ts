import { RegistryFilter } from './types';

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