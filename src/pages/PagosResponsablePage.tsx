import { useEffect, useState } from 'react';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Wallet, CreditCard, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Payable, StatementStatus } from '@/types';

interface PagosResponsablePageProps {
  responsableId: string;
}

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

function toDate(value: unknown): Date {
  return value instanceof Timestamp ? value.toDate() : new Date(value as string);
}

/**
 * Página pública, sin login: "cuánto tengo que pagar yo" para un responsable.
 * Lee SOLO la colección `payables` (agregados, ver computePayables.ts) —
 * nunca `expenses` ni `responsables`, que siguen gateados por auth.
 */
export function PagosResponsablePage({ responsableId }: PagosResponsablePageProps) {
  const [payable, setPayable] = useState<Payable | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'payables', responsableId),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setPayable({
            responsableId: data.responsableId,
            responsable: data.responsable,
            emoji: data.emoji,
            currentPeriod: data.currentPeriod,
            currentMonthTotal: data.currentMonthTotal,
            futureInstallments: data.futureInstallments ?? [],
            ownedStatements: (data.ownedStatements ?? []).map((s: Record<string, unknown>) => ({
              ...s,
              dueDate: toDate(s.dueDate),
            })),
            updatedAt: toDate(data.updatedAt),
          } as Payable);
        } else {
          setPayable(null);
          setNotFound(true);
        }
        setLoading(false);
      },
      () => {
        setPayable(null);
        setNotFound(true);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [responsableId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64 text-slate-500">
        <p>Cargando...</p>
      </div>
    );
  }

  if (notFound || !payable) {
    return (
      <div className="text-center py-16">
        <h1 className="text-2xl font-bold text-slate-800">No encontramos esta página</h1>
        <p className="text-slate-500 mt-2">Verificá el link que te compartieron.</p>
      </div>
    );
  }

  const hasCurrentMonth = payable.currentMonthTotal.ARS > 0 || payable.currentMonthTotal.USD > 0;
  const hasFuture = payable.futureInstallments.length > 0;
  const hasStatements = payable.ownedStatements.length > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center">
        <div className="text-5xl mb-2">{payable.emoji}</div>
        <h1 className="text-2xl font-bold text-slate-800">{payable.responsable}</h1>
        <p className="text-sm text-slate-400 mt-1">
          Actualizado {format(payable.updatedAt, 'dd/MM/yyyy HH:mm', { locale: es })}
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
            <Wallet className="w-5 h-5 text-green-600" />
          </div>
          <p className="text-sm font-medium text-slate-600">Este mes ({payable.currentPeriod})</p>
        </div>
        {hasCurrentMonth ? (
          <div className="flex gap-6">
            {payable.currentMonthTotal.ARS > 0 && (
              <p className="text-2xl font-bold text-slate-800">
                ${payable.currentMonthTotal.ARS.toLocaleString('es-AR')}{' '}
                <span className="text-sm font-normal text-slate-400">ARS</span>
              </p>
            )}
            {payable.currentMonthTotal.USD > 0 && (
              <p className="text-xl font-bold text-slate-800">
                US$ {payable.currentMonthTotal.USD.toLocaleString('en-US', { minimumFractionDigits: 2 })}{' '}
                <span className="text-sm font-normal text-slate-400">USD</span>
              </p>
            )}
          </div>
        ) : (
          <p className="text-slate-400">No tenés consumos este mes.</p>
        )}
      </div>

      {hasStatements && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
            <CreditCard className="w-5 h-5 text-slate-500" />
            <h2 className="font-bold text-slate-800">Tus tarjetas</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {payable.ownedStatements.map((s, i) => (
              <div key={i} className="flex items-center justify-between px-6 py-4">
                <div>
                  <p className="font-medium text-slate-800">•••• {s.cardLast4}</p>
                  <p className="text-xs text-slate-400">Vence {format(s.dueDate, 'dd/MM/yyyy', { locale: es })}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-800">
                    {s.currency === 'ARS' ? '$' : 'US$'} {s.totalToPay.toLocaleString('es-AR')}
                  </p>
                  <span className={cn('text-xs font-semibold rounded-full px-2 py-0.5', STATUS_BADGE[s.status])}>
                    {STATUS_LABEL[s.status]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasFuture && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-indigo-50 flex items-center gap-3">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-slate-800">Cuotas futuras</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {payable.futureInstallments.map((f) => (
              <div key={f.period} className="flex items-center justify-between px-6 py-3">
                <p className="text-slate-700 capitalize">{format(new Date(f.period + '-01'), 'MMMM yyyy', { locale: es })}</p>
                <p className="font-medium text-slate-700">
                  {f.ARS > 0 && `$${f.ARS.toLocaleString('es-AR')} ARS`}
                  {f.ARS > 0 && f.USD > 0 && ' + '}
                  {f.USD > 0 && `US$ ${f.USD.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {!hasCurrentMonth && !hasFuture && !hasStatements && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
          No tenés nada pendiente por ahora. 🎉
        </div>
      )}
    </div>
  );
}
