import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useExpenseStore } from '@/store/useExpenseStore';
import { useStatementStore } from '@/store/useStatementStore';
import { StatementForm } from '@/components/statements/StatementForm';
import { ResponsableSelect } from '@/components/ResponsableSelect';
import type { Currency, Statement, StatementStatus } from '@/types';
import { Plus, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<StatementStatus, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
  partial: 'Parcial',
};

const STATUS_BADGE: Record<StatementStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  paid: 'bg-green-100 text-green-700',
  partial: 'bg-sky-100 text-sky-700',
};

const GRID_COLS = 'grid-cols-[90px_140px_110px_150px_130px_110px_110px_120px_36px]';

export function StatementsPage() {
  const { responsables } = useExpenseStore();
  const { statements, updateStatement, deleteStatement } = useStatementStore();
  const [showAddForm, setShowAddForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      [...statements].sort(
        (a, b) => b.period.localeCompare(a.period) || a.cardLast4.localeCompare(b.cardLast4)
      ),
    [statements]
  );

  const handleResponsableChange = (statement: Statement, name: string) => {
    const r = responsables.find((r) => r.name === name);
    if (!r) return;
    updateStatement(statement.id, { responsableId: r.id, responsable: r.name, responsableEmoji: r.emoji });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Resúmenes</h1>
          <p className="text-slate-500 text-sm mt-1">Total real a pagar por tarjeta y período.</p>
        </div>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
        >
          {showAddForm ? (
            <>
              <X className="w-4 h-4" /> Cancelar
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" /> Cargar resumen
            </>
          )}
        </button>
      </div>

      {showAddForm && (
        <StatementForm
          defaultPeriod={format(new Date(), 'yyyy-MM')}
          defaultCurrency="ARS"
          onSaved={() => setShowAddForm(false)}
          onDismiss={() => setShowAddForm(false)}
        />
      )}

      {sorted.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 text-center text-slate-400">
          Todavía no cargaste ningún resumen.
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
          <div className="min-w-[960px]">
            <div
              className={cn(
                'grid gap-2 px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase',
                GRID_COLS
              )}
            >
              <div>Tarjeta</div>
              <div>Responsable</div>
              <div>Período</div>
              <div>Total a pagar</div>
              <div>Vencimiento</div>
              <div>Pago mínimo</div>
              <div>Saldo ant.</div>
              <div>Estado</div>
              <div />
            </div>

            <div className="divide-y divide-slate-100">
              {sorted.map((s) => (
                <div key={s.id} className={cn('grid gap-2 px-4 py-2 items-center text-sm', GRID_COLS)}>
                  <input
                    value={s.cardLast4}
                    onChange={(e) => updateStatement(s.id, { cardLast4: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    className="px-2 py-1 rounded-lg border border-transparent hover:border-slate-300 focus:border-blue-400 focus:outline-none text-sm font-mono bg-transparent"
                  />

                  <ResponsableSelect
                    value={s.responsable}
                    onChange={(name) => handleResponsableChange(s, name)}
                    className="w-full"
                  />

                  <input
                    type="month"
                    value={s.period}
                    onChange={(e) => updateStatement(s.id, { period: e.target.value })}
                    className="px-2 py-1 rounded-lg border border-transparent hover:border-slate-300 focus:border-blue-400 focus:outline-none text-sm bg-transparent"
                  />

                  <div className="flex gap-1">
                    <input
                      type="number"
                      value={s.totalToPay}
                      onChange={(e) => updateStatement(s.id, { totalToPay: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded-lg border border-transparent hover:border-slate-300 focus:border-blue-400 focus:outline-none text-sm bg-transparent"
                    />
                    <select
                      value={s.currency}
                      onChange={(e) => updateStatement(s.id, { currency: e.target.value as Currency })}
                      className="px-1 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="ARS">ARS</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>

                  <input
                    type="date"
                    value={format(s.dueDate, 'yyyy-MM-dd')}
                    onChange={(e) => updateStatement(s.id, { dueDate: new Date(e.target.value + 'T12:00:00') })}
                    className="px-2 py-1 rounded-lg border border-transparent hover:border-slate-300 focus:border-blue-400 focus:outline-none text-xs bg-transparent"
                  />

                  <input
                    type="number"
                    value={s.minimumPayment ?? ''}
                    placeholder="—"
                    onChange={(e) =>
                      updateStatement(s.id, { minimumPayment: e.target.value ? Number(e.target.value) : undefined })
                    }
                    className="px-2 py-1 rounded-lg border border-transparent hover:border-slate-300 focus:border-blue-400 focus:outline-none text-sm bg-transparent"
                  />

                  <input
                    type="number"
                    value={s.previousBalance ?? ''}
                    placeholder="—"
                    onChange={(e) =>
                      updateStatement(s.id, { previousBalance: e.target.value ? Number(e.target.value) : undefined })
                    }
                    className="px-2 py-1 rounded-lg border border-transparent hover:border-slate-300 focus:border-blue-400 focus:outline-none text-sm bg-transparent"
                  />

                  <select
                    value={s.status}
                    onChange={(e) => updateStatement(s.id, { status: e.target.value as StatementStatus })}
                    className={cn('text-xs font-semibold rounded-full px-2 py-1 border-none', STATUS_BADGE[s.status])}
                  >
                    {(Object.keys(STATUS_LABEL) as StatementStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABEL[st]}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => setConfirmDeleteId(s.id)}
                    className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-lg p-6 max-w-sm w-full space-y-4">
            <h3 className="font-bold text-slate-800">¿Eliminar este resumen?</h3>
            <p className="text-sm text-slate-500">Esta acción no se puede deshacer.</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  deleteStatement(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 text-sm"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
