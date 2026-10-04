import { useMemo } from 'react';
import { useExpenseStore } from '@/store/useExpenseStore';
import { useNavStore } from '@/store/useNavStore';
import { availablePeriods } from '@/lib/personSummary';
import { latestStatementPeriod } from '@/lib/computePayables';

/**
 * Resumen elegido en Asignar / Por persona (compartido entre las dos
 * pantallas). Si no se eligió ninguno, el último resumen importado.
 */
export function useSelectedPeriod() {
  const { expenses } = useExpenseStore();
  const { period, setPeriod } = useNavStore();
  const periods = useMemo(() => availablePeriods(expenses), [expenses]);
  const selected = period ?? latestStatementPeriod(expenses) ?? periods[0] ?? null;
  return { period: selected, periods, setPeriod };
}
