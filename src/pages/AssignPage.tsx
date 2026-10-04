import { useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ChevronDown, ChevronRight, CreditCard, Upload, Users, X } from 'lucide-react';
import { useExpenseStore } from '@/store/useExpenseStore';
import { useStatementStore } from '@/store/useStatementStore';
import { useNavStore } from '@/store/useNavStore';
import { useSelectedPeriod } from '@/hooks/useSelectedPeriod';
import { PeriodSelect } from '@/components/PeriodSelect';
import { getResponsable, periodOf, TITULAR } from '@/lib/personaDebt';
import { buildPersonSummary, buildTaxSummary, personasInPeriod } from '@/lib/personSummary';
import { splitEqually } from '@/lib/splitEqually';
import { formatMoney } from '@/lib/format';
import { isTaxCharge } from '@/lib/taxCharges';
import { cn } from '@/lib/utils';
import type { Expense, Responsable } from '@/types';

interface CardGroup {
  key: string;
  label: string;
  sublabel: string;
  isAdditional: boolean;
  /** 0 = tus tarjetas, 1 = adicionales, 2 = impuestos del banco. */
  order: number;
  expenses: Expense[];
}

function cardLabel(cardLast4: string | undefined): string {
  if (!cardLast4) return 'Sin tarjeta';
  if (cardLast4.startsWith('MP')) return 'Mercado Pago';
  return `•••• ${cardLast4}`;
}

export function AssignPage() {
  const { expenses, responsables, updateExpense } = useExpenseStore();
  const { recomputePayables } = useStatementStore();
  const { go } = useNavStore();
  const { period, periods, setPeriod } = useSelectedPeriod();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const recomputeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Titular primero, después el resto en el orden del store.
  const people = useMemo(
    () => [...responsables].sort((a, b) => Number(b.name === TITULAR) - Number(a.name === TITULAR)),
    [responsables]
  );

  const periodExpenses = useMemo(
    () =>
      period
        ? expenses
            .filter((e) => periodOf(e) === period)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        : [],
    [expenses, period]
  );

  const groups = useMemo(() => {
    const map = new Map<string, CardGroup>();
    for (const e of periodExpenses) {
      // Impuestos y percepciones van aparte: no son consumos de nadie.
      if (isTaxCharge(e)) {
        const taxes = map.get('impuestos') ?? {
          key: 'impuestos',
          label: 'Impuestos y percepciones',
          sublabel: 'Cargos del banco · no se suman a nadie',
          isAdditional: false,
          order: 2,
          expenses: [],
        };
        taxes.expenses.push(e);
        map.set('impuestos', taxes);
        continue;
      }
      const key = e.cardLast4 ?? 'sin-tarjeta';
      let group = map.get(key);
      if (!group) {
        const cardOwner = responsables.find((r) => e.cardLast4 && r.cards?.includes(e.cardLast4));
        group = {
          key,
          label: cardLabel(e.cardLast4),
          sublabel: cardOwner ? `Adicional de ${cardOwner.emoji} ${cardOwner.name}` : 'Tus consumos',
          isAdditional: !!cardOwner,
          order: cardOwner ? 1 : 0,
          expenses: [],
        };
        map.set(key, group);
      }
      group.expenses.push(e);
    }
    // Tus tarjetas primero (ahí es donde hay que repartir), después adicionales e impuestos.
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [periodExpenses, responsables]);

  const totals = useMemo(() => {
    if (!period) return [];
    return personasInPeriod(expenses, period, responsables)
      .map((persona) => ({
        emoji: responsables.find((r) => r.name === persona)?.emoji ?? '🧑',
        ...buildPersonSummary(expenses, persona, period, responsables),
      }))
      .sort((a, b) => Number(b.persona === TITULAR) - Number(a.persona === TITULAR) || b.totalARS - a.totalARS);
  }, [expenses, period, responsables]);

  const taxes = useMemo(() => (period ? buildTaxSummary(expenses, period) : null), [expenses, period]);

  const scheduleRecompute = () => {
    if (recomputeTimer.current) clearTimeout(recomputeTimer.current);
    recomputeTimer.current = setTimeout(() => recomputePayables(), 1500);
  };

  const assign = async (expenseIds: string[], persona: string) => {
    await Promise.all(expenseIds.map((id) => updateExpense(id, { responsable: persona, sharedWith: [] })));
    scheduleRecompute();
  };

  const share = async (expense: Expense, participants: string[]) => {
    const owner = getResponsable(expense, responsables);
    await updateExpense(expense.id, {
      responsable: owner,
      sharedWith: splitEqually(expense.amount, participants.filter((p) => p !== owner)),
    });
    scheduleRecompute();
  };

  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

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
    <div className="space-y-5 pb-24">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Asignar gastos</h1>
          <p className="text-slate-500 text-sm mt-1">
            Tocá a quién le corresponde cada gasto, o compartilo en partes iguales.
          </p>
        </div>
        <PeriodSelect value={period} periods={periods} onChange={setPeriod} />
      </div>

      {/* Totales por persona */}
      <div className="flex flex-wrap gap-2">
        {totals.map((t) => (
          <button
            key={t.persona}
            onClick={() => go('person-summary')}
            className="bg-white rounded-xl border border-slate-200 px-3 py-2 text-left hover:border-blue-300 transition-colors"
          >
            <p className="text-xs text-slate-500">
              {t.emoji} {t.persona}
            </p>
            <p className="font-bold text-slate-800 tabular-nums">
              {formatMoney(t.totalARS, 'ARS')}
              {t.totalUSD > 0 && <span className="ml-2 text-sm">{formatMoney(t.totalUSD, 'USD')}</span>}
            </p>
          </button>
        ))}
        {taxes && taxes.lines.length > 0 && (
          <div className="bg-amber-50 rounded-xl border border-amber-200 px-3 py-2">
            <p className="text-xs text-amber-800">🏦 Impuestos y percepciones · aparte</p>
            <p className="font-bold text-amber-900 tabular-nums">
              {formatMoney(taxes.totalARS, 'ARS')}
              {taxes.totalUSD > 0 && <span className="ml-2 text-sm">{formatMoney(taxes.totalUSD, 'USD')}</span>}
            </p>
          </div>
        )}
      </div>

      {groups.map((group) => {
        const open = expandedGroups[group.key] ?? !group.isAdditional;
        const groupTotal = group.expenses.filter((e) => e.currency === 'ARS').reduce((s, e) => s + e.amount, 0);
        return (
          <section key={group.key} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <button
              onClick={() => setExpandedGroups((prev) => ({ ...prev, [group.key]: !open }))}
              className="w-full flex items-center gap-3 px-4 py-3 bg-slate-50 border-b border-slate-200 text-left"
            >
              {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
              <CreditCard className="w-4 h-4 text-slate-500" />
              <span className="font-bold text-slate-800">{group.label}</span>
              <span className="text-sm text-slate-500">{group.sublabel}</span>
              <span className="ml-auto text-sm text-slate-500 tabular-nums">
                {group.expenses.length} gastos · {formatMoney(groupTotal, 'ARS')}
              </span>
            </button>

            {open && (
              <div className="divide-y divide-slate-100">
                {group.expenses.map((e) => group.key === 'impuestos' ? (
                  <div key={e.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-slate-800 truncate">{e.description}</p>
                      <p className="text-xs text-slate-500">{format(new Date(e.date), 'dd/MM/yyyy')}</p>
                    </div>
                    <p className="font-semibold text-slate-700 tabular-nums shrink-0">{formatMoney(e.amount, e.currency)}</p>
                  </div>
                ) : (
                  <AssignRow
                    key={e.id}
                    expense={e}
                    owner={getResponsable(e, responsables)}
                    people={people}
                    selected={selected.has(e.id)}
                    onToggleSelected={() => toggleSelected(e.id)}
                    onAssign={(persona) => assign([e.id], persona)}
                    onShare={(participants) => share(e, participants)}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}

      {selected.size > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-72 md:right-8 z-30 bg-slate-900 text-white rounded-2xl shadow-lg px-4 py-3 flex items-center gap-3 flex-wrap">
          <span className="text-sm font-semibold">{selected.size} seleccionados → asignar a</span>
          {people.map((r) => (
            <button
              key={r.id}
              onClick={async () => {
                await assign(Array.from(selected), r.name);
                setSelected(new Set());
              }}
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-sm"
            >
              {r.emoji} {r.name}
            </button>
          ))}
          <button onClick={() => setSelected(new Set())} className="ml-auto p-1 text-white/60 hover:text-white" aria-label="Cancelar selección">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

interface AssignRowProps {
  expense: Expense;
  owner: string;
  people: Responsable[];
  selected: boolean;
  onToggleSelected: () => void;
  onAssign: (persona: string) => void;
  onShare: (participants: string[]) => void;
}

function AssignRow({ expense, owner, people, selected, onToggleSelected, onAssign, onShare }: AssignRowProps) {
  const participants = (expense.sharedWith ?? []).map((p) => p.responsable).filter((p) => p !== owner);
  const isShared = participants.length > 0;
  const [sharing, setSharing] = useState(false);
  const perPerson = expense.amount / (participants.length + 1);

  const toggleParticipant = (name: string) =>
    onShare(participants.includes(name) ? participants.filter((p) => p !== name) : [...participants, name]);

  return (
    <div className={cn('px-4 py-3 flex flex-col gap-2', selected && 'bg-blue-50')}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelected}
          className="mt-1 w-4 h-4 rounded accent-blue-600 shrink-0"
          aria-label="Seleccionar gasto"
        />
        <div className="flex-1 min-w-0">
          <p className="font-medium text-slate-800 truncate">{expense.description}</p>
          <p className="text-xs text-slate-500">
            {format(new Date(expense.date), 'dd/MM/yyyy')}
            {expense.installmentTotal !== undefined && (
              <span className="ml-2 bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                cuota {expense.installmentNumber}/{expense.installmentTotal}
              </span>
            )}
            {isShared && (
              <span className="ml-2 bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full">
                ÷{participants.length + 1} · {formatMoney(perPerson, expense.currency)} c/u
              </span>
            )}
          </p>
        </div>
        <p className="font-bold text-slate-800 tabular-nums shrink-0">{formatMoney(expense.amount, expense.currency)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pl-7">
        {people.map((r) => {
          const isOwner = r.name === owner;
          return (
            <button
              key={r.id}
              onClick={() => onAssign(r.name)}
              className={cn(
                'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                isOwner
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
              )}
            >
              {r.emoji} {r.name}
            </button>
          );
        })}
        <button
          onClick={() => setSharing((v) => !v)}
          className={cn(
            'flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
            sharing || isShared
              ? 'bg-violet-600 border-violet-600 text-white'
              : 'bg-violet-50 border-violet-200 text-violet-700 hover:bg-violet-100'
          )}
        >
          <Users className="w-3 h-3" /> Compartir
        </button>
      </div>

      {(sharing || isShared) && (
        <div className="flex flex-wrap items-center gap-1.5 pl-7">
          <span className="text-xs text-violet-700">{owner} lo comparte con:</span>
          {people
            .filter((r) => r.name !== owner)
            .map((r) => {
              const on = participants.includes(r.name);
              return (
                <button
                  key={r.id}
                  onClick={() => toggleParticipant(r.name)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                    on ? 'bg-violet-100 border-violet-400 text-violet-800' : 'bg-white border-slate-200 text-slate-500 hover:border-violet-300'
                  )}
                >
                  {on ? '✓ ' : ''}
                  {r.emoji} {r.name}
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}
