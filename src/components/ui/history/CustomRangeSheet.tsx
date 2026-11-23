import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet, Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import type { HistoryRange } from '@/utils/history/range';
import { validateCustomRange } from '@/utils/history/range';

type CustomRangeSheetProps = {
  visible: boolean;
  initialRange: HistoryRange;
  onApply: (range: Extract<HistoryRange, { kind: 'custom' }>) => void;
  onClose: () => void;
};

type DateField = 'from' | 'to';

const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const MONTHS_LONG = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, month, 1))),
);

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function localToday(): string {
  const date = new Date();

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(date: Date, count: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + count);

  return next;
}

function startDateFor(range: HistoryRange, today: string): string {
  if (range.kind === 'custom') return range.from;

  return toISODate(addDays(new Date(`${today}T00:00:00.000Z`), -29));
}

function endDateFor(range: HistoryRange, today: string): string {
  return range.kind === 'custom' ? range.to : today;
}

function dateLabel(date: string): string {
  const [, month, day] = date.split('-');

  return `${Number(day)} de ${MONTHS_LONG[Number(month) - 1]}`;
}

function monthStart(date: string): Date {
  const [year, month] = date.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, 1));
}

function shiftMonth(date: Date, amount: number): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1),
  );
}

function monthTitle(date: Date): string {
  const month = MONTHS_LONG[date.getUTCMonth()];

  return `${month.charAt(0).toLocaleUpperCase('pt-BR')}${month.slice(1)} de ${date.getUTCFullYear()}`;
}

function errorMessage(error: ReturnType<typeof validateCustomRange>): string {
  switch (error) {
    case 'INVALID_DATE':
      return 'Informe datas válidas.';
    case 'START_AFTER_END':
      return 'A data inicial deve ser anterior ou igual à data final.';
    case 'END_AFTER_TODAY':
      return 'A data final não pode ser depois de hoje.';
    case 'RANGE_TOO_LARGE':
      return 'O período não pode ultrapassar 60 intervalos. Escolha datas mais próximas.';
    default:
      return '';
  }
}

export function CustomRangeSheet({
  visible,
  initialRange,
  onApply,
  onClose,
}: CustomRangeSheetProps) {
  const today = localToday();
  const [from, setFrom] = useState(() => startDateFor(initialRange, today));
  const [to, setTo] = useState(() => endDateFor(initialRange, today));
  const [field, setField] = useState<DateField>('from');
  const [displayMonth, setDisplayMonth] = useState(() =>
    monthStart(startDateFor(initialRange, today)),
  );

  const validationError = validateCustomRange(from, to, today);
  const message = errorMessage(validationError);
  const days = useMemo(() => {
    const year = displayMonth.getUTCFullYear();
    const month = displayMonth.getUTCMonth();
    const numberOfDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;

    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: numberOfDays }, (_, index) =>
        toISODate(new Date(Date.UTC(year, month, index + 1))),
      ),
    ];
  }, [displayMonth]);

  const selectDate = (date: string) => {
    if (field === 'from') setFrom(date);
    else setTo(date);
  };

  const apply = () => {
    if (validationError) return;

    onApply({ kind: 'custom', from, to });
    onClose();
  };

  return (
    <BottomSheet
      description="Escolha as datas que deseja consultar."
      footer={
        <Button
          disabled={validationError !== null}
          fullWidth
          onPress={apply}
          title="Aplicar"
        />
      }
      onClose={onClose}
      title="Período personalizado"
      visible={visible}
    >
      <View style={styles.fields}>
        {(['from', 'to'] as const).map((dateField) => {
          const selected = field === dateField;
          const date = dateField === 'from' ? from : to;
          const label = dateField === 'from' ? 'Início' : 'Fim';

          return (
            <Pressable
              accessibilityLabel={`${label}: ${dateLabel(date)}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={dateField}
              onPress={() => {
                setField(dateField);
                setDisplayMonth(monthStart(date));
              }}
              style={[styles.dateField, selected && styles.selectedDateField]}
            >
              <Text style={styles.fieldLabel}>{label}</Text>
              <Text style={styles.fieldDate}>{dateLabel(date)}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.calendar}>
        <View style={styles.calendarHeader}>
          <Pressable
            accessibilityLabel="Mês anterior"
            accessibilityRole="button"
            onPress={() => setDisplayMonth((month) => shiftMonth(month, -1))}
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.monthTitle}>
            {monthTitle(displayMonth)}
          </Text>
          <Pressable
            accessibilityLabel="Próximo mês"
            accessibilityRole="button"
            onPress={() => setDisplayMonth((month) => shiftMonth(month, 1))}
            style={styles.monthButton}
          >
            <Text style={styles.monthButtonText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          {WEEKDAYS.map((weekday) => (
            <Text key={weekday} style={styles.weekday}>
              {weekday}
            </Text>
          ))}
          {days.map((date, index) => {
            if (!date) {
              return <View key={`empty-${index}`} style={styles.dayCell} />;
            }

            const selected = date === from || date === to;
            const disabled = date > today;

            return (
              <Pressable
                accessibilityLabel={`Dia ${dateLabel(date)} de ${date.slice(0, 4)}`}
                accessibilityRole="button"
                accessibilityState={{ disabled, selected }}
                disabled={disabled}
                key={date}
                onPress={() => selectDate(date)}
                style={[
                  styles.dayCell,
                  selected && styles.selectedDay,
                  disabled && styles.disabledDay,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    selected && styles.selectedDayText,
                    disabled && styles.disabledDayText,
                  ]}
                >
                  {Number(date.slice(8, 10))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {message ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {message}
        </Text>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', gap: spacing.md },
  dateField: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flex: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  selectedDateField: {
    backgroundColor: colors.surface.selected,
    borderColor: colors.brand.secondary,
  },
  fieldLabel: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  fieldDate: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  calendar: { gap: spacing.sm },
  calendarHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthButton: {
    alignItems: 'center',
    backgroundColor: colors.surface.muted,
    borderRadius: radii.pill,
    height: spacing['3xl'],
    justifyContent: 'center',
    width: spacing['3xl'],
  },
  monthButtonText: {
    color: colors.brand.primary,
    fontSize: typography.size.title,
    lineHeight: typography.lineHeight.title,
  },
  monthTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    paddingVertical: spacing.sm,
    textAlign: 'center',
    width: `${100 / 7}%`,
  },
  dayCell: {
    alignItems: 'center',
    aspectRatio: 1,
    justifyContent: 'center',
    width: `${100 / 7}%`,
  },
  selectedDay: {
    backgroundColor: colors.brand.primary,
    borderRadius: radii.pill,
  },
  disabledDay: { opacity: 0.35 },
  dayText: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  selectedDayText: {
    color: colors.text.inverse,
    fontWeight: typography.weight.bold,
  },
  disabledDayText: { color: colors.text.faint },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
});
