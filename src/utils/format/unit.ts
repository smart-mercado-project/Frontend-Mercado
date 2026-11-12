const UNIT_LABELS: Record<string, string> = {
  UNIT: 'un',
  PACKAGE: 'pct',
  G: 'g',
  KG: 'kg',
  ML: 'ml',
  L: 'L',
};

export function formatUnit(unit: string): string {
  return UNIT_LABELS[unit] ?? unit;
}
