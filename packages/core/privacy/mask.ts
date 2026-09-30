// Small-cell masking for reports — SC-008, constitution II. Counts 1..threshold-1 become "<threshold".

export function maskSmallCells<T extends object>(rows: T[], valueKeys: (keyof T)[], threshold = 5): T[] {
  const label = `<${threshold}`;
  return rows.map((row) => {
    const copy = { ...row };
    for (const key of valueKeys) {
      const v = copy[key];
      if (typeof v === 'number' && v > 0 && v < threshold) (copy as Record<keyof T, unknown>)[key] = label;
    }
    return copy;
  });
}
