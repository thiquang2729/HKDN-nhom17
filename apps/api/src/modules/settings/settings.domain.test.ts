import { describe, expect, it } from 'vitest';
import {
  buildFloorDtos,
  computeMissingFloorNumbers,
  defaultFloorName,
  validateFloorDeletion,
  validateFloorSortOrderChange,
} from './settings.domain.js';

describe('settings.domain', () => {
  it('computes missing active room floors sorted ascending', () => {
    const missing = computeMissingFloorNumbers(
      [1],
      [
        { floor: 1, operationalStatus: 'available' },
        { floor: 3, operationalStatus: 'available' },
        { floor: 2, operationalStatus: 'maintenance' },
        { floor: 4, operationalStatus: 'inactive' },
      ],
    );
    expect(missing).toEqual([2, 3]);
  });

  it('generates Vietnamese default floor names including ground and basement', () => {
    expect(defaultFloorName(0)).toBe('Tầng trệt');
    expect(defaultFloorName(-1)).toBe('Tầng hầm 1');
    expect(defaultFloorName(3)).toBe('Tầng 3');
  });

  it('builds floor DTOs with active room counts sorted by sortOrder', () => {
    const now = new Date('2026-11-25T00:00:00Z');
    const result = buildFloorDtos(
      [
        { id: 'f2', name: 'Tầng 2', sortOrder: 2, createdAt: now, updatedAt: now },
        { id: 'f1', name: 'Tầng 1', sortOrder: 1, createdAt: now, updatedAt: now },
      ],
      [
        { floor: 1, operationalStatus: 'available' },
        { floor: 1, operationalStatus: 'maintenance' },
        { floor: 1, operationalStatus: 'inactive' },
        { floor: 2, operationalStatus: 'available' },
      ],
    );
    expect(result.map((f) => [f.name, f.roomCount])).toEqual([
      ['Tầng 1', 2],
      ['Tầng 2', 1],
    ]);
  });

  it('blocks deleting or renumbering floors that still have active rooms', () => {
    expect(validateFloorDeletion(0)).toBeNull();
    expect(validateFloorDeletion(2)).toContain('2 phòng');

    expect(validateFloorSortOrderChange(1, 1, 3)).toBeNull();
    expect(validateFloorSortOrderChange(1, 2, 0)).toBeNull();
    expect(validateFloorSortOrderChange(1, 2, 3)).toContain('3 phòng');
  });
});
