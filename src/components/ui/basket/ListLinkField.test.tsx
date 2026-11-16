import { fireEvent, render, screen } from '@testing-library/react-native';

import { ListLinkField } from '@/components/ui/basket/ListLinkField';
import type { ChecklistItem } from '@/services/domains/shopping';

const item = (id: string, name: string, status = 'PENDING') =>
  ({
    id,
    name,
    plannedQuantity: '1.000000',
    plannedUnit: 'PACKAGE',
    status,
    activeCartItemIds: [],
  }) as ChecklistItem;

const checklist = [
  item('rice', 'Arroz'),
  item('beans', 'Feijão'),
  item('soap', 'Sabão', 'SKIPPED'),
];

describe('ListLinkField', () => {
  it('says which planned item the product is for', async () => {
    await render(
      <ListLinkField
        checklist={checklist}
        onChange={jest.fn()}
        selected={checklist[0]}
      />,
    );

    expect(screen.getByLabelText('Para a lista: Arroz')).toBeTruthy();
  });

  it('offers the items not skipped, and none', async () => {
    const onChange = jest.fn();

    await render(<ListLinkField checklist={checklist} onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Item da lista: nenhum'));

    expect(screen.getByLabelText('Feijão')).toBeTruthy();
    expect(screen.queryByLabelText('Sabão')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Feijão'));
    expect(onChange).toHaveBeenLastCalledWith('beans');

    await fireEvent.press(screen.getByLabelText('Item da lista: nenhum'));
    await fireEvent.press(screen.getByLabelText('Nenhum'));
    expect(onChange).toHaveBeenLastCalledWith('none');
  });

  it('is not there without a list', async () => {
    await render(<ListLinkField checklist={[]} onChange={jest.fn()} />);

    expect(screen.queryByLabelText('Item da lista: nenhum')).toBeNull();
  });
});
