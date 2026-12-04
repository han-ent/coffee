import { describe, expect, it } from 'vitest';
import { doseGroupKorean, type DoseGroup } from '../catalog/vertuo';
import { NON_MEDICAL_DISCLAIMER } from '../domain';
import { en } from './en';
import { ko } from './ko';

const DOSE_GROUPS: DoseGroup[] = ['decaf', 'low', 'standard', 'high', 'half-caf'];

function leafPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.keys(value).flatMap((key) => {
    const next = prefix ? `${prefix}.${key}` : key;
    return leafPaths((value as Record<string, unknown>)[key], next);
  });
}

function emptyLeaves(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') return value.trim() === '' ? [prefix] : [];
  if (typeof value !== 'object' || value === null) return [`${prefix} (not a string)`];
  return Object.keys(value).flatMap((key) => {
    const next = prefix ? `${prefix}.${key}` : key;
    return emptyLeaves((value as Record<string, unknown>)[key], next);
  });
}

describe('i18n catalogs', () => {
  it('fails if any key is missing in en versus ko', () => {
    const koPaths = leafPaths(ko);
    const enPaths = new Set(leafPaths(en));
    const missingInEn = koPaths.filter((path) => !enPaths.has(path));
    const missingInKo = [...enPaths].filter((path) => !koPaths.includes(path));

    expect(missingInEn, `missing in en: ${missingInEn.join(', ')}`).toEqual([]);
    expect(missingInKo, `missing in ko: ${missingInKo.join(', ')}`).toEqual([]);
    expect(emptyLeaves(ko), 'empty Korean copy').toEqual([]);
    expect(emptyLeaves(en), 'empty English copy').toEqual([]);
  });

  it('keeps the Korean disclaimer and dose groups identical to the existing copy', () => {
    expect(ko.disclaimer).toBe(NON_MEDICAL_DISCLAIMER);
    for (const group of DOSE_GROUPS) {
      expect(ko.doseGroup[group]).toBe(doseGroupKorean(group));
    }
  });
});
