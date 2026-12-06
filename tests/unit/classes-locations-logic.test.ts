import { describe, expect, it } from 'vitest';

import {
  CLASS_STATUSES,
  canDelete,
  canTransition,
  endBeforeStart,
  isLocalDate,
  isReadOnly,
  needsConfirmation,
  nextStatuses,
  normalizeClassCode,
  parseCapacity,
  parseClassFilter,
  statusesFor,
} from '@/features/classes/logic';
import { isHttpsUrl, normalizeLocationName } from '@/features/locations/logic';

describe('class lifecycle (OD-34)', () => {
  it('allows exactly the decided transitions', () => {
    const allowed = CLASS_STATUSES.flatMap((from) =>
      CLASS_STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}>${to}`),
    );
    expect(allowed.sort()).toEqual(
      [
        'closed>archived',
        'draft>closed',
        'draft>open',
        'in_progress>closed',
        'in_progress>open',
        'open>closed',
        'open>in_progress',
      ].sort(),
    );
  });
  it('archived has no next status and is read-only', () => {
    expect(nextStatuses('archived')).toEqual([]);
    expect(isReadOnly('archived')).toBe(true);
    expect(isReadOnly('closed')).toBe(false);
  });
  it('only draft classes can be deleted', () => {
    expect(CLASS_STATUSES.filter(canDelete)).toEqual(['draft']);
  });
  it('close and archive need confirmation', () => {
    expect(needsConfirmation('closed')).toBe(true);
    expect(needsConfirmation('archived')).toBe(true);
    expect(needsConfirmation('open')).toBe(false);
  });
});

describe('class filters', () => {
  it('defaults to current classes', () => {
    expect(parseClassFilter(undefined)).toBe('current');
    expect(parseClassFilter('nonsense')).toBe('current');
    expect(parseClassFilter('archived')).toBe('archived');
  });
  it('maps filters to statuses', () => {
    expect(statusesFor('current')).toEqual(['draft', 'open', 'in_progress']);
    expect(statusesFor('all')).toHaveLength(5);
  });
});

describe('class fields', () => {
  it('normalizes codes', () => {
    expect(normalizeClassCode('  n5 2027_01 ')).toBe('N5-2027-01');
  });
  it('parses capacity: empty = unlimited, 1–100 (AC3.2)', () => {
    expect(parseCapacity('')).toBeNull();
    expect(parseCapacity(' 10 ')).toBe(10);
    expect(parseCapacity('1')).toBe(1);
    expect(parseCapacity('100')).toBe(100);
    expect(parseCapacity('0')).toBe('invalid');
    expect(parseCapacity('101')).toBe('invalid');
    expect(parseCapacity('5.5')).toBe('invalid');
    expect(parseCapacity('-3')).toBe('invalid');
  });
  it('checks date order and format', () => {
    expect(endBeforeStart('2027-01-10', '2027-01-09')).toBe(true);
    expect(endBeforeStart('2027-01-10', '2027-01-10')).toBe(false);
    expect(endBeforeStart(null, '2027-01-09')).toBe(false);
    expect(isLocalDate('2027-02-29')).toBe(false);
    expect(isLocalDate('2028-02-29')).toBe(true);
  });
});

describe('locations', () => {
  it('normalizes names', () => {
    expect(normalizeLocationName('  Phòng   học  東京 ')).toBe('Phòng học 東京');
  });
  it('accepts only https map links', () => {
    expect(isHttpsUrl('https://maps.app.goo.gl/abc123')).toBe(true);
    expect(isHttpsUrl('http://maps.google.com')).toBe(false);
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpsUrl('https://exa mple.com')).toBe(false);
    expect(isHttpsUrl('not a url')).toBe(false);
  });
});
