// T061 [US6] Small-cell masking for reports — SC-008, constitution II (threshold 5)
import { describe, expect, it } from 'vitest';
import { maskSmallCells } from '../../privacy/mask';

interface Row {
  campaign: string;
  bookings: number | string;
  visits: number | string;
}

const rows: Row[] = [
  { campaign: 'a', bookings: 0, visits: 120 },
  { campaign: 'b', bookings: 1, visits: 4 },
  { campaign: 'c', bookings: 4, visits: 5 },
  { campaign: 'd', bookings: 12, visits: 300 },
];

describe('maskSmallCells', () => {
  it('1–4 become "<5"; 0 and ≥ 5 are kept', () => {
    expect(maskSmallCells(rows, ['bookings', 'visits'])).toEqual([
      { campaign: 'a', bookings: 0, visits: 120 },
      { campaign: 'b', bookings: '<5', visits: '<5' },
      { campaign: 'c', bookings: '<5', visits: 5 },
      { campaign: 'd', bookings: 12, visits: 300 },
    ]);
  });

  it('only masks the listed value keys', () => {
    expect(maskSmallCells(rows, ['bookings'])[1]).toEqual({ campaign: 'b', bookings: '<5', visits: 4 });
  });

  it('threshold is configurable; label follows it', () => {
    expect(maskSmallCells([{ campaign: 'x', bookings: 9, visits: 10 }], ['bookings', 'visits'], 10)).toEqual([
      { campaign: 'x', bookings: '<10', visits: 10 },
    ]);
  });

  it('does not mutate the input', () => {
    const copy = structuredClone(rows);
    maskSmallCells(rows, ['bookings', 'visits']);
    expect(rows).toEqual(copy);
  });
});
