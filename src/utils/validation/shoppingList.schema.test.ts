import {
  shoppingListItemSchema,
  shoppingListNameSchema,
} from '@/utils/validation/shoppingList.schema';

describe('shoppingListNameSchema', () => {
  it('trims a name and allows it to be empty for the default', () => {
    expect(shoppingListNameSchema.parse('  Feira  ')).toBe('Feira');
    expect(shoppingListNameSchema.parse('   ')).toBe('');
  });

  it('accepts 60 characters and rejects 61', () => {
    expect(shoppingListNameSchema.safeParse('a'.repeat(60)).success).toBe(true);

    const result = shoppingListNameSchema.safeParse('a'.repeat(61));

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        'O nome pode ter no máximo 60 caracteres.',
      );
    }
  });
});

describe('shoppingListItemSchema', () => {
  const valid = {
    name: '  Arroz  ',
    quantity: '2,5',
    unit: 'KG',
    category: ' Mercearia ',
  };

  it('trims item text and normalizes quantity to a decimal string', () => {
    expect(shoppingListItemSchema.parse(valid)).toEqual({
      name: 'Arroz',
      quantity: '2.500000',
      unit: 'KG',
      category: 'Mercearia',
    });
  });

  it('accepts each supported API measurement-unit code', () => {
    for (const unit of ['G', 'KG', 'ML', 'L', 'UNIT', 'PACKAGE']) {
      expect(shoppingListItemSchema.safeParse({ ...valid, unit }).success).toBe(
        true,
      );
    }
  });

  it('rejects an empty item name', () => {
    const result = shoppingListItemSchema.safeParse({ ...valid, name: ' ' });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Informe o nome do item.');
    }
  });

  it('rejects names longer than 200 characters', () => {
    expect(
      shoppingListItemSchema.safeParse({
        ...valid,
        name: 'a'.repeat(201),
      }).success,
    ).toBe(false);
  });

  it.each(['', 'abc', '0', '-1'])(
    'rejects quantity %p as not greater than zero',
    (quantity) => {
      const result = shoppingListItemSchema.safeParse({ ...valid, quantity });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          'Informe uma quantidade maior que zero.',
        );
      }
    },
  );

  it('accepts the maximum quantity and rejects larger values', () => {
    expect(
      shoppingListItemSchema.safeParse({ ...valid, quantity: '999999' })
        .success,
    ).toBe(true);
    expect(
      shoppingListItemSchema.safeParse({ ...valid, quantity: '999999,1' })
        .success,
    ).toBe(false);
  });

  it('rejects unit names that are not API unit codes', () => {
    expect(
      shoppingListItemSchema.safeParse({ ...valid, unit: 'Quilos' }).success,
    ).toBe(false);
  });
});
