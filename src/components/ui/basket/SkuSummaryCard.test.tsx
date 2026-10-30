import { render, screen } from '@testing-library/react-native';

import { SkuSummaryCard } from '@/components/ui/basket/SkuSummaryCard';
import type { CatalogSku } from '@/services/domains/catalog';

const coffee = {
  id: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Tradicional',
} as CatalogSku;

describe('SkuSummaryCard', () => {
  it('confirms the package the catalog resolved', async () => {
    await render(<SkuSummaryCard sku={coffee} />);

    expect(screen.getByText('Pilão · Tradicional')).toBeTruthy();
    expect(screen.queryByText(/catálogo/)).toBeNull();
  });

  it('credits the source of the data', async () => {
    await render(
      <SkuSummaryCard
        sku={
          {
            ...coffee,
            source: { displayName: 'Open Food Facts' },
          } as CatalogSku
        }
      />,
    );

    expect(screen.getByText('Dados de Open Food Facts')).toBeTruthy();
  });

  it('shows nothing for a product the catalog does not know', async () => {
    await render(<SkuSummaryCard sku={null} />);

    expect(screen.queryByText(/cadastro/i)).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });

  it('shows nothing when there is nothing to confirm', async () => {
    await render(
      <SkuSummaryCard
        sku={{ ...coffee, brand: undefined, variant: undefined }}
      />,
    );

    expect(screen.toJSON()).toBeNull();
  });
});
