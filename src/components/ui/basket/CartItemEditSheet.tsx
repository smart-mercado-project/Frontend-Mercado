import {
  CartItemForm,
  draftFromCartItem,
} from '@/components/ui/basket/CartItemForm';
import { BottomSheet } from '@/components/ui/shared';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import type {
  CartItem,
  UpdateCartItemInput,
} from '@/services/domains/shopping';
import type { CartItemValues } from '@/utils/validation/cartItem.schema';

type CartItemEditSheetProps = {
  /** The line being edited, or null while the sheet is closed. */
  item: CartItem | null;
  units: MeasurementUnit[];
  saving?: boolean;
  onClose: () => void;
  onSave: (itemId: string, input: UpdateCartItemInput) => void;
};

/**
 * Edits a line in place with the same form that adds one, so the fields and
 * their rules cannot drift apart. Unlike adding, the price arrives prefilled:
 * the shopper already confirmed it and is correcting their own entry.
 */
export function CartItemEditSheet({
  item,
  units,
  saving = false,
  onClose,
  onSave,
}: CartItemEditSheetProps) {
  if (!item) return null;

  const save = (values: CartItemValues) => {
    onSave(item.id, {
      name: values.name,
      brand: values.brand,
      variant: values.variant,
      packageContent:
        values.packageQuantity && values.packageUnit
          ? { quantity: values.packageQuantity, unit: values.packageUnit }
          : undefined,
      quantity: values.quantity,
      unit: values.unit,
      priceAmount: values.priceAmount,
      priceUnit: values.unit,
    });
  };

  return (
    <BottomSheet
      description="O total é recalculado pelo servidor ao salvar."
      onClose={onClose}
      title="Editar item"
      visible
    >
      <CartItemForm
        draft={draftFromCartItem(item)}
        // The line is already identified; the catalog card would add nothing.
        key={item.id}
        onSubmit={save}
        showSummary={false}
        submitLabel="Salvar alterações"
        submitting={saving}
        units={units}
      />
    </BottomSheet>
  );
}
