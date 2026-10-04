import { useMemo, useState } from 'react';
import { useExpenseStore } from '@/store/useExpenseStore';
import { useStatementStore } from '@/store/useStatementStore';
import { ResponsableSelect } from '@/components/ResponsableSelect';
import type { Currency } from '@/types';
import { Loader2, Save, X } from 'lucide-react';

interface StatementFormProps {
  defaultCardLast4?: string;
  defaultResponsable?: string;
  defaultPeriod: string; // 'yyyy-MM'
  defaultCurrency: Currency;
  onSaved: () => void;
  onDismiss: () => void;
}

/**
 * Mini-form para cargar manualmente el resumen real de una tarjeta
 * (total a pagar, vencimiento, pago mínimo) justo después de importar
 * sus consumos. Ver docs/ideas/statements-cuotas-responsables.md.
 */
export function StatementForm({
  defaultCardLast4,
  defaultResponsable,
  defaultPeriod,
  defaultCurrency,
  onSaved,
  onDismiss,
}: StatementFormProps) {
  const { responsables } = useExpenseStore();
  const { addStatement } = useStatementStore();

  const [cardLast4, setCardLast4] = useState(defaultCardLast4 ?? '');
  const [responsable, setResponsable] = useState(defaultResponsable ?? '');
  const [period, setPeriod] = useState(defaultPeriod);
  const [totalToPay, setTotalToPay] = useState('');
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [dueDate, setDueDate] = useState('');
  const [minimumPayment, setMinimumPayment] = useState('');
  const [previousBalance, setPreviousBalance] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedResponsable = useMemo(
    () => responsables.find(r => r.name === responsable),
    [responsables, responsable]
  );

  const missing = [
    cardLast4.trim().length === 0 && 'tarjeta',
    !selectedResponsable && 'responsable',
    !/^\d{4}-\d{2}$/.test(period) && 'período',
    !(Number(totalToPay) > 0) && 'total a pagar',
    !dueDate && 'vencimiento',
  ].filter(Boolean) as string[];
  const canSave = missing.length === 0;

  const handleSave = async () => {
    if (!canSave || !selectedResponsable) return;
    setSaving(true);
    await addStatement({
      cardLast4: cardLast4.trim(),
      responsableId: selectedResponsable.id,
      responsable: selectedResponsable.name,
      responsableEmoji: selectedResponsable.emoji,
      period,
      totalToPay: Number(totalToPay),
      currency,
      dueDate: new Date(dueDate + 'T12:00:00'),
      minimumPayment: minimumPayment ? Number(minimumPayment) : undefined,
      previousBalance: previousBalance ? Number(previousBalance) : undefined,
      status: 'pending',
      source: 'manual',
    });
    setSaving(false);
    onSaved();
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-blue-200 p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-800">¿Cuánto hay que pagar de este resumen?</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Opcional: cargá el total real del resumen para verlo en Estado de Cuenta.
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="p-1 text-slate-400 hover:text-slate-600 rounded transition-colors shrink-0"
          aria-label="Descartar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs text-slate-500 font-medium">Tarjeta (4 dígitos)</label>
          <input
            value={cardLast4}
            onChange={e => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
            maxLength={4}
            className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm font-mono"
          />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium">Responsable</label>
          <ResponsableSelect value={responsable} onChange={setResponsable} className="w-full mt-0.5 py-1.5" />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium">Período</label>
          <input
            type="month"
            value={period}
            onChange={e => setPeriod(e.target.value)}
            className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium">Total a pagar</label>
          <div className="flex gap-1 mt-0.5">
            <input
              type="number"
              value={totalToPay}
              onChange={e => setTotalToPay(e.target.value)}
              placeholder="0.00"
              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm"
            />
            <select
              value={currency}
              onChange={e => setCurrency(e.target.value as Currency)}
              className="px-1.5 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
            </select>
          </div>
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium">Vencimiento</label>
          <input
            type="date"
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
            className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium">Pago mínimo (opcional)</label>
          <input
            type="number"
            value={minimumPayment}
            onChange={e => setMinimumPayment(e.target.value)}
            placeholder="0.00"
            className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-slate-500 font-medium">Saldo anterior (opcional)</label>
          <input
            type="number"
            value={previousBalance}
            onChange={e => setPreviousBalance(e.target.value)}
            placeholder="0.00"
            className="mt-0.5 w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm"
          />
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={handleSave}
          disabled={!canSave || saving}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-40 text-sm"
        >
          {saving
            ? <><Loader2 className="w-4 h-4 animate-spin" /> Guardando...</>
            : <><Save className="w-4 h-4" /> Guardar resumen</>}
        </button>
        <button
          onClick={onDismiss}
          className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm"
        >
          Descartar
        </button>
        {!canSave && (
          <p className="self-center text-xs text-amber-700">Falta: {missing.join(', ')}</p>
        )}
      </div>
    </div>
  );
}
