import { useMemo, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { UploadFileSection } from '@/components/upload/UploadFileSection';
import { useExpenseStore } from '@/store/useExpenseStore';
import { useStatementStore } from '@/store/useStatementStore';

export function UploadStatementPage() {
  const { expenses, deleteExpensesByIds } = useExpenseStore();
  const { recomputePayables } = useStatementStore();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const pdfExpenses = useMemo(() => expenses.filter(e => e.source === 'pdf'), [expenses]);
  const mpCount = pdfExpenses.filter(e => e.cardLast4?.startsWith('MP')).length;

  const handleDelete = async () => {
    setDeleting(true);
    await deleteExpensesByIds(pdfExpenses.map(e => e.id));
    await recomputePayables();
    setDeleting(false);
    setConfirming(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Subir resumen</h1>
        <p className="text-slate-500 text-sm mt-1">
          Excel de Santander o PDF de Mercado Pago. Los consumos de cada adicional quedan asignados solos.
        </p>
      </div>
      <UploadFileSection />

      {pdfExpenses.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3 flex-wrap">
          <p className="text-sm text-slate-600 flex-1">
            Hay <strong>{pdfExpenses.length} gastos importados de PDF</strong>
            {mpCount > 0 && <> ({mpCount} de Mercado Pago, {pdfExpenses.length - mpCount} de otros PDF)</>}.
          </p>
          {confirming ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-red-700">¿Borrar los {pdfExpenses.length}? No se puede deshacer.</span>
              <button
                onClick={() => setConfirming(false)}
                disabled={deleting}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 text-sm"
              >
                {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Borrar
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium"
            >
              <Trash2 className="w-4 h-4" /> Borrar todos los de PDF
            </button>
          )}
        </div>
      )}
    </div>
  );
}
