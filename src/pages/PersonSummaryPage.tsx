import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Check, ChevronDown, ChevronUp, Link2, ListChecks, Upload } from 'lucide-react';
import { useExpenseStore } from '@/store/useExpenseStore';
import { useNavStore } from '@/store/useNavStore';
import { useSelectedPeriod } from '@/hooks/useSelectedPeriod';
import { PeriodSelect } from '@/components/PeriodSelect';
import { TITULAR } from '@/lib/personaDebt';
import { buildPersonSummary, buildTaxSummary, personasInPeriod, type PersonSummary, type PersonSummaryLine, type TaxSummary } from '@/lib/personSummary';
import { formatMoney, periodLabel } from '@/lib/format';
import type { Responsable } from '@/types';

/**
 * "Qué paga cada uno" de un resumen: total por persona, el detalle de qué
 * gastos lo forman y las cuotas que le quedan en los próximos resúmenes.
 */
export function PersonSummaryPage() {
  const { expenses, responsables } = useExpenseStore();
  const { go } = useNavStore();
  const { period, periods, setPeriod } = useSelectedPeriod();

  const summaries = useMemo(() => {
    if (!period) return [];
    const names = new Set([...responsables.map((r) => r.name), ...personasInPeriod(expenses, period, responsables)]);
    return Array.from(names)
      .map((persona) => buildPersonSummary(expenses, persona, period, responsables))
      .filter((s) => s.propios.length + s.compartidosConmigo.length + s.cuotasFuturas.length > 0)
      .sort((a, b) => Number(b.persona === TITULAR) - Number(a.persona === TITULAR) || b.totalARS - a.totalARS);
  }, [expenses, period, responsables]);

  const taxes = useMemo(() => (period ? buildTaxSummary(expenses, period) : null), [expenses, period]);

  if (!period) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <p className="text-slate-600">Todavía no hay gastos cargados.</p>
        <button
          onClick={() => go('upload')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
        >
          <Upload className="w-4 h-4" /> Subir un resumen
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Qué paga cada uno</h1>
          <p className="text-slate-500 text-sm mt-1">Resumen de {periodLabel(period)}, ya repartido por persona.</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <PeriodSelect value={period} periods={periods} onChange={setPeriod} />
          <button
            onClick={() => go('assign')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 text-sm"
          >
            <ListChecks className="w-4 h-4" /> Asignar gastos
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {summaries.map((s) => (
          <PersonCard key={s.persona} summary={s} responsable={responsables.find((r) => r.name === s.persona)} />
        ))}
        {taxes && taxes.lines.length > 0 && <TaxCard taxes={taxes} />}
      </div>
    </div>
  );
}

function PersonCard({ summary, responsable }: { summary: PersonSummary; responsable?: Responsable }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const lines = [...summary.propios, ...summary.compartidosConmigo];

  const copyLink = async () => {
    if (!responsable) return;
    await navigator.clipboard.writeText(`${window.location.origin}/pagos/${responsable.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {responsable?.emoji ?? '🧑'} {summary.persona}
          </p>
          <p className="text-3xl font-bold text-slate-800 tabular-nums mt-1">{formatMoney(summary.totalARS, 'ARS')}</p>
          {summary.totalUSD > 0 && (
            <p className="text-lg font-bold text-slate-700 tabular-nums">{formatMoney(summary.totalUSD, 'USD')}</p>
          )}
          <p className="text-xs text-slate-400 mt-1">
            {summary.propios.length} gastos propios
            {summary.compartidosConmigo.length > 0 && ` · ${summary.compartidosConmigo.length} compartidos`}
          </p>

        </div>
        {responsable && summary.persona !== TITULAR && (
          <button
            onClick={copyLink}
            title="Copiar el link para que vea cuánto tiene que pagar"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Link2 className="w-3.5 h-3.5" />}
            {copied ? 'Copiado' : 'Copiar link'}
          </button>
        )}
      </div>

      {summary.cuotasFuturas.length > 0 && (
        <div className="px-5 pb-4">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Cuotas que le quedan</p>
          <div className="flex flex-wrap gap-2">
            {summary.cuotasFuturas.map((c) => (
              <div key={c.period} className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                <p className="text-[11px] text-slate-500">{periodLabel(c.period)}</p>
                <p className="text-sm font-semibold text-slate-700 tabular-nums">
                  {c.ARS > 0 && formatMoney(c.ARS, 'ARS')}
                  {c.ARS > 0 && c.USD > 0 && ' + '}
                  {c.USD > 0 && formatMoney(c.USD, 'USD')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {lines.length > 0 && (
        <>
          <button
            onClick={() => setOpen((v) => !v)}
            className="w-full flex items-center justify-center gap-1 py-2 border-t border-slate-100 text-xs font-medium text-slate-500 hover:bg-slate-50"
          >
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {open ? 'Ocultar detalle' : 'Ver detalle'}
          </button>
          {open && (
            <div className="divide-y divide-slate-100 border-t border-slate-100 max-h-96 overflow-y-auto">
              {lines.map((line) => (
                <SummaryLine key={line.expense.id} line={line} persona={summary.persona} />
              ))}

            </div>
          )}
        </>
      )}
    </div>
  );
}

function SummaryLine({ line, persona }: { line: PersonSummaryLine; persona: string }) {
  const { expense } = line;
  const isPartial = line.amount !== expense.amount;
  return (
    <div className="px-5 py-2 flex items-center justify-between gap-3 text-sm">
      <div className="min-w-0">
        <p className="text-slate-800 truncate">{expense.description}</p>
        <p className="text-xs text-slate-400">
          {format(new Date(expense.date), 'dd/MM')}
          {expense.installmentTotal !== undefined && ` · cuota ${expense.installmentNumber}/${expense.installmentTotal}`}
          {line.owner !== persona && ` · compartido por ${line.owner}`}
          {isPartial && ` · su parte de ${formatMoney(expense.amount, expense.currency)}`}
        </p>
      </div>
      <p className="font-semibold text-slate-700 tabular-nums shrink-0">{formatMoney(line.amount, expense.currency)}</p>
    </div>
  );
}

/** Impuestos y percepciones del resumen: no se suman al total de nadie. */
function TaxCard({ taxes }: { taxes: TaxSummary }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-amber-50 rounded-2xl border border-amber-200 overflow-hidden">
      <div className="p-5">
        <p className="text-sm font-medium text-amber-800">🏦 Impuestos y percepciones</p>
        <p className="text-3xl font-bold text-amber-900 tabular-nums mt-1">{formatMoney(taxes.totalARS, 'ARS')}</p>
        {taxes.totalUSD > 0 && (
          <p className="text-lg font-bold text-amber-900 tabular-nums">{formatMoney(taxes.totalUSD, 'USD')}</p>
        )}
        <p className="text-xs text-amber-700 mt-1">Cargos del banco. Van aparte: no se suman al total de nadie.</p>
      </div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-center gap-1 py-2 border-t border-amber-200 text-xs font-medium text-amber-800 hover:bg-amber-100"
      >
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {open ? 'Ocultar detalle' : 'Ver detalle'}
      </button>
      {open && (
        <div className="divide-y divide-amber-100 border-t border-amber-200 bg-white">
          {taxes.lines.map((e) => (
            <div key={e.id} className="px-5 py-2 flex items-center justify-between gap-3 text-sm">
              <p className="text-slate-800 truncate">{e.description}</p>
              <p className="font-semibold text-slate-700 tabular-nums shrink-0">{formatMoney(e.amount, e.currency)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
