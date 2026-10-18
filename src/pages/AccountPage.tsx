import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useExpenseStore } from '@/store/useExpenseStore';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { CreditCard, DollarSign, Filter, TrendingDown, Wallet, Trash2, Loader2, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { exportExpensesToExcel } from '@/lib/exportExcel';
import { DebtDashboard } from '@/components/DebtDashboard';
import { mesResumen } from '@/lib/resumen';
import { QuienPaga } from '@/components/QuienPaga';
import { useAplicarReglaAGuardados } from '@/hooks/useAplicarRegla';
import { ownerName, reparto } from '@/lib/quienPaga';

interface CardSummary {
    cardLast4: string;
    cardholder: string;
    totalARS: number;
    totalUSD: number;
    count: number;
    /** Cuánto le toca a cada persona de lo que vino en esta tarjeta */
    partes: Map<string, { ars: number; usd: number }>;
}

// Colores fijos por persona: el dueño en índigo como el chip "Yo"; el resto por orden de responsables
const COLORES_PERSONA = ['bg-rose-400', 'bg-amber-400', 'bg-emerald-500', 'bg-sky-500', 'bg-fuchsia-400', 'bg-teal-500'];

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-AR')}`;
const dolares = (n: number) => `US$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function AccountPage() {
    const { expenses, fetchExpenses, deleteExpensesByCard, updateExpense, loading, responsables } = useExpenseStore();
    const [mesElegido, setMesElegido] = useState<string | null>(null);
    const owner = ownerName(responsables);
    const [deleteTarget, setDeleteTarget] = useState<{ cardLast4: string | null; label: string; count: number } | null>(null);
    const [deleting, setDeleting] = useState(false);
    const aplicarRegla = useAplicarReglaAGuardados();

    useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

    // Meses disponibles
    const availableMonths = useMemo(() => {
        const months = new Set(expenses.map(mesResumen));
        return Array.from(months).sort().reverse();
    }, [expenses]);

    // Hasta que el usuario elija, se muestra el último resumen (lo que hay que pagar ahora),
    // no "Todos los meses". '' = todos.
    const filterMonth = mesElegido ?? availableMonths[0] ?? '';

    const colorDe = (persona: string) => {
        if (persona === owner) return 'bg-indigo-600';
        const i = responsables.filter(r => r.name !== owner).findIndex(r => r.name === persona);
        return COLORES_PERSONA[(i < 0 ? responsables.length : i) % COLORES_PERSONA.length];
    };

    // Filtrar por mes si se elige uno
    const filtered = useMemo(() => {
        if (!filterMonth) return expenses;
        return expenses.filter(exp => mesResumen(exp) === filterMonth);
    }, [expenses, filterMonth]);

    // Agrupar por tarjeta
    const cardSummaries = useMemo(() => {
        const map = new Map<string, CardSummary>();

        for (const exp of filtered) {
            const key = exp.cardLast4 ?? 'sin-tarjeta';
            let card = map.get(key);
            if (!card) {
                card = {
                    cardLast4: exp.cardLast4 ?? '',
                    cardholder: exp.cardholder ?? 'Sin tarjeta asignada',
                    totalARS: 0,
                    totalUSD: 0,
                    count: 0,
                    partes: new Map(),
                };
                map.set(key, card);
            }
            if (exp.currency === 'ARS') card.totalARS += exp.amount;
            else card.totalUSD += exp.amount;
            card.count++;
            for (const p of reparto(exp, responsables)) {
                const parte = card.partes.get(p.persona) ?? { ars: 0, usd: 0 };
                if (exp.currency === 'ARS') parte.ars += p.amount;
                else parte.usd += p.amount;
                card.partes.set(p.persona, parte);
            }
        }

        return Array.from(map.values()).sort((a, b) => (b.totalARS + b.totalUSD) - (a.totalARS + a.totalUSD));
    }, [filtered, responsables]);

    // Totales globales
    const totalARS = useMemo(() => filtered.filter(e => e.currency === 'ARS').reduce((s, e) => s + e.amount, 0), [filtered]);
    const totalUSD = useMemo(() => filtered.filter(e => e.currency === 'USD').reduce((s, e) => s + e.amount, 0), [filtered]);
    // Lo que te queda a vos de todo lo que vino en las tarjetas
    const tuyo = useMemo(() => {
        let ars = 0, usd = 0;
        for (const card of cardSummaries) {
            const p = card.partes.get(owner);
            if (p) { ars += p.ars; usd += p.usd; }
        }
        return { ars, usd };
    }, [cardSummaries, owner]);

    // Gastos de la tarjeta seleccionada
    const [selectedCard, setSelectedCard] = useState<string | null>(null);
    const detailRef = useRef<HTMLDivElement>(null);
    // En mobile el detalle queda debajo de todas las tarjetas: al elegir una, se lleva la vista hasta ahí
    useEffect(() => {
        if (selectedCard && window.matchMedia('(max-width: 767px)').matches) {
            detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [selectedCard]);
    const cardExpenses = useMemo(() => {
        if (!selectedCard) return [];
        return filtered
            .filter(exp => (exp.cardLast4 ?? 'sin-tarjeta') === selectedCard)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [filtered, selectedCard]);

    const handleDeleteCard = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        const cardLast4 = deleteTarget.cardLast4;
        const count = await deleteExpensesByCard(cardLast4, filterMonth || undefined);
        setDeleting(false);
        setDeleteTarget(null);
        if (selectedCard === (cardLast4 ?? 'sin-tarjeta')) setSelectedCard(null);
        console.log(`[AccountPage] Eliminados ${count} gastos`);
    };

    if (loading && expenses.length === 0) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
                    <p className="mt-4 text-slate-600">Cargando gastos...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4 md:gap-6">
            {/* Debt Dashboard */}
            <DebtDashboard filterMonth={filterMonth || undefined} />

            {/* Header: en mobile va primero, porque el mes también filtra "Quién te debe" */}
            <div className="order-first md:order-none flex items-center justify-between flex-wrap gap-3">
                <div className="hidden md:block">
                    <h1 className="text-3xl font-bold text-slate-800">Estado de Cuenta</h1>
                    <p className="text-slate-600 mt-1">Desglose de gastos por tarjeta</p>
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto">
                    <Filter className="hidden md:block w-4 h-4 text-slate-400" />
                    <select
                        value={filterMonth}
                        onChange={e => { setMesElegido(e.target.value); setSelectedCard(null); }}
                        aria-label="Mes del resumen"
                        className="w-full md:w-auto min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    >
                        <option value="">Todos los meses</option>
                        {availableMonths.map(m => (
                            <option key={m} value={m}>
                                Resumen {format(new Date(m + '-01T12:00:00'), 'MMMM yyyy', { locale: es })}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
                <div className="col-span-2 md:col-span-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-5">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="hidden md:flex w-10 h-10 bg-green-100 rounded-lg items-center justify-center">
                            <DollarSign className="w-5 h-5 text-green-600" />
                        </div>
                        <p className="text-xs md:text-sm font-medium text-slate-600">Total en Pesos</p>
                    </div>
                    <p className="text-xl md:text-2xl font-bold text-slate-800 tabular-nums break-words">${totalARS.toLocaleString('es-AR')}</p>
                    {Math.abs(tuyo.ars - totalARS) > 0.5 && (
                        <p className="text-sm text-slate-600 mt-1">
                            Lo tuyo: <strong className="text-indigo-700 tabular-nums">{pesos(tuyo.ars)}</strong>
                        </p>
                    )}
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-5 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="hidden md:flex w-10 h-10 bg-blue-100 rounded-lg items-center justify-center">
                            <Wallet className="w-5 h-5 text-blue-600" />
                        </div>
                        <p className="text-xs md:text-sm font-medium text-slate-600">Total en Dólares</p>
                    </div>
                    <p className="text-xl md:text-2xl font-bold text-slate-800 tabular-nums break-words">US$ {totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                    {Math.abs(tuyo.usd - totalUSD) > 0.005 && (
                        <p className="text-xs text-slate-600 mt-1">
                            Lo tuyo: <strong className="text-indigo-700 tabular-nums">{dolares(tuyo.usd)}</strong>
                        </p>
                    )}
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-5 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="hidden md:flex w-10 h-10 bg-purple-100 rounded-lg items-center justify-center">
                            <CreditCard className="w-5 h-5 text-purple-600" />
                        </div>
                        <p className="text-xs md:text-sm font-medium text-slate-600">Tarjetas</p>
                    </div>
                    <p className="text-xl md:text-2xl font-bold text-slate-800 tabular-nums break-words">{cardSummaries.filter(c => c.cardLast4).length}</p>
                </div>
            </div>

            {/* Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cardSummaries.map(card => {
                    const isSelected = selectedCard === (card.cardLast4 || 'sin-tarjeta');
                    return (
                        <div
                            key={card.cardLast4 || 'sin-tarjeta'}
                            onClick={() => setSelectedCard(isSelected ? null : (card.cardLast4 || 'sin-tarjeta'))}
                            role="button"
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && setSelectedCard(isSelected ? null : (card.cardLast4 || 'sin-tarjeta'))}
                            className={cn(
                                'bg-white rounded-xl shadow-sm border p-4 md:p-5 text-left transition-all hover:shadow-md cursor-pointer',
                                isSelected
                                    ? 'border-blue-400 ring-2 ring-blue-200'
                                    : 'border-slate-200 hover:border-slate-300'
                            )}
                        >
                            <div className="flex items-center justify-between gap-2 mb-3">
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <div className={cn(
                                        'w-10 h-10 rounded-lg flex items-center justify-center',
                                        card.cardLast4?.startsWith('MP') ? 'bg-gradient-to-br from-sky-400 to-blue-600' :
                                            card.cardLast4 ? 'bg-gradient-to-br from-slate-700 to-slate-900' : 'bg-slate-200'
                                    )}>
                                        {card.cardLast4?.startsWith('MP') ? (
                                            <span className="text-white font-bold text-xs">MP</span>
                                        ) : (
                                            <CreditCard className={cn('w-5 h-5', card.cardLast4 ? 'text-white' : 'text-slate-500')} />
                                        )}
                                    </div>
                                    <div>
                                        {card.cardLast4 ? (
                                            <>
                                                <p className="font-bold text-slate-800">
                                                    {card.cardLast4.startsWith('MP') ? 'Mercado Pago' : `•••• ${card.cardLast4}`}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {card.cardholder}
                                                    {card.cardLast4 === 'MPVT' && ' · Virtual'}
                                                    {card.cardLast4 === 'MPFS' && ' · Física'}
                                                </p>
                                            </>
                                        ) : (
                                            <p className="font-medium text-slate-500">Gastos sin tarjeta</p>
                                        )}
                                    </div>
                                </div>
                                <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full font-medium whitespace-nowrap">
                                    {card.count} gastos
                                </span>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setDeleteTarget({
                                            cardLast4: card.cardLast4 || null,
                                            label: card.cardLast4?.startsWith('MP') ? 'Mercado Pago' : card.cardLast4 ? `•••• ${card.cardLast4}` : 'sin tarjeta',
                                            count: card.count,
                                        });
                                    }}
                                    className="-mr-2 md:mr-0 w-10 h-10 md:w-auto md:h-auto md:p-1.5 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                                    title="Eliminar resumen"
                                    aria-label="Eliminar resumen"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                                {card.totalARS > 0 && (
                                    <div>
                                        <p className="text-xs text-slate-500">ARS</p>
                                        <p className="text-lg font-bold text-slate-800">${card.totalARS.toLocaleString('es-AR')}</p>
                                    </div>
                                )}
                                {card.totalUSD > 0 && (
                                    <div>
                                        <p className="text-xs text-slate-500">USD</p>
                                        <p className="text-lg font-bold text-slate-800">US$ {card.totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                                    </div>
                                )}
                            </div>
                            <RepartoTarjeta card={card} owner={owner} colorDe={colorDe} />
                        </div>
                    );
                })}
            </div>

            {cardSummaries.length === 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <TrendingDown className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">No hay gastos cargados para el período seleccionado</p>
                    <p className="text-sm text-slate-400 mt-1">Subí un resumen de Santander para ver tus tarjetas acá</p>
                </div>
            )}

            {/* Detalle de tarjeta seleccionada */}
            {selectedCard && cardExpenses.length > 0 && (
                <div ref={detailRef} className="scroll-mt-4 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="px-4 md:px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                            <h2 className="font-bold text-slate-800">
                                Detalle {selectedCard === 'sin-tarjeta'
                                    ? 'gastos sin tarjeta'
                                    : selectedCard.startsWith('MP')
                                        ? 'Mercado Pago'
                                        : `tarjeta •••• ${selectedCard}`}
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">{cardExpenses.length} movimientos</p>
                        </div>
                        <div className="grid grid-cols-2 md:flex items-center gap-2">
                            <button
                                onClick={() => {
                                    const label = selectedCard === 'sin-tarjeta' ? 'sin-tarjeta' : selectedCard;
                                    const fname = `gastos_${label}${filterMonth ? '_' + filterMonth : ''}.xlsx`;
                                    exportExpensesToExcel(cardExpenses, fname);
                                }}
                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 bg-white md:bg-transparent text-sm font-medium transition-colors"
                            >
                                <Download className="w-3.5 h-3.5" /> Exportar Excel
                            </button>
                            <button
                                onClick={() => setDeleteTarget({
                                    cardLast4: selectedCard === 'sin-tarjeta' ? null : selectedCard,
                                    label: selectedCard === 'sin-tarjeta' ? 'sin tarjeta' : selectedCard.startsWith('MP') ? 'Mercado Pago' : `•••• ${selectedCard}`,
                                    count: cardExpenses.length,
                                })}
                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-red-600 hover:bg-red-50 border border-red-200 bg-white md:bg-transparent text-sm font-medium transition-colors"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Eliminar<span className="hidden md:inline"> resumen</span>
                            </button>
                        </div>
                    </div>
                    <div className="divide-y divide-slate-100 md:max-h-[50vh] md:overflow-y-auto">
                        {cardExpenses.map(exp => (
                            <div key={exp.id} className="flex flex-col sm:flex-row sm:items-center justify-between px-4 md:px-5 py-3 hover:bg-slate-50 transition-colors gap-2 sm:gap-3">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline justify-between gap-3">
                                        <p className="font-medium text-slate-800 truncate">{exp.description}</p>
                                        <p className="sm:hidden font-bold text-slate-800 whitespace-nowrap tabular-nums">
                                            {exp.currency === 'ARS' ? '$' : 'US$'} {exp.amount.toLocaleString('es-AR')}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 flex-wrap">
                                        <span>{format(new Date(exp.date), 'dd/MM/yyyy', { locale: es })}</span>
                                        <span className="text-slate-300">•</span>
                                        <span>{exp.category}</span>
                                        {exp.tags && exp.tags.length > 0 && (
                                            <>
                                                <span className="text-slate-300">•</span>
                                                {exp.tags.map(t => (
                                                    <span key={t} className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">{t}</span>
                                                ))}
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-3">
                                    <QuienPaga
                                        amount={exp.amount}
                                        currency={exp.currency}
                                        responsable={exp.responsable}
                                        sharedWith={exp.sharedWith}
                                        onChange={a => updateExpense(exp.id, a)}
                                        descripcion={exp.description}
                                        onReglaCreada={aplicarRegla}
                                    />
                                    <div className="hidden sm:block text-right shrink-0">
                                        <p className="font-bold text-slate-800">
                                            {exp.currency === 'ARS' ? '$' : 'US$'} {exp.amount.toLocaleString('es-AR')}
                                        </p>
                                        <p className="text-xs text-slate-400">{exp.currency}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Modal de confirmación de eliminación */}
            {deleteTarget && createPortal(
                <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-50 md:p-4">
                    <div role="alertdialog" aria-modal="true" aria-label="Eliminar resumen" className="bg-white rounded-t-2xl md:rounded-2xl shadow-xl max-w-md w-full p-5 md:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-6 space-y-4 motion-safe:max-md:animate-sheet-up">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                <Trash2 className="w-5 h-5 text-red-600" />
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800">Eliminar resumen</h3>
                                <p className="text-sm text-slate-500">Esta acción no se puede deshacer</p>
                            </div>
                        </div>
                        <p className="text-sm text-slate-700">
                            ¿Eliminar <strong>{deleteTarget.count} gastos</strong> de <strong>{deleteTarget.label}</strong>
                            {filterMonth && <> del período <strong>{filterMonth}</strong></>}?
                        </p>
                        <div className="grid grid-cols-2 md:flex gap-3 justify-end">
                            <button
                                onClick={() => setDeleteTarget(null)}
                                disabled={deleting}
                                className="px-4 py-2 min-h-[44px] md:min-h-0 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-sm"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleDeleteCard}
                                disabled={deleting}
                                className="px-4 py-2 min-h-[44px] md:min-h-0 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 text-sm flex items-center justify-center gap-2"
                            >
                                {deleting ? <><Loader2 className="w-4 h-4 animate-spin" /> Eliminando...</> : <><Trash2 className="w-4 h-4" /> Eliminar {deleteTarget.count} gastos</>}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}

/**
 * De quién es lo que vino en una tarjeta: barra con la parte de cada persona
 * (en pesos) y la lista "Vos $X · Maru $Y". Si todo es de una sola persona,
 * una línea alcanza.
 */
function RepartoTarjeta({ card, owner, colorDe }: {
    card: CardSummary;
    owner: string;
    colorDe: (persona: string) => string;
}) {
    // El dueño primero, después de mayor a menor
    const partes = [...card.partes.entries()]
        .filter(([, p]) => Math.abs(p.ars) > 0.5 || Math.abs(p.usd) > 0.005)
        .sort(([a, pa], [b, pb]) => (a === owner ? -1 : b === owner ? 1 : (pb.ars + pb.usd) - (pa.ars + pa.usd)));
    if (partes.length === 0) return null;
    const nombre = (persona: string) => (persona === owner ? 'Vos' : persona);
    const monto = (p: { ars: number; usd: number }) =>
        [p.ars > 0.5 && pesos(p.ars), p.usd > 0.005 && dolares(p.usd)].filter(Boolean).join(' + ');

    if (partes.length === 1) {
        const [persona] = partes[0];
        return (
            <p className="mt-3 text-xs text-slate-500 flex items-center gap-1.5">
                <span className={cn('w-2 h-2 rounded-full', colorDe(persona))} />
                Todo {persona === owner ? 'tuyo' : `de ${persona}`}
            </p>
        );
    }

    const totalBarra = partes.reduce((s, [, p]) => s + Math.max(p.ars, 0), 0);
    return (
        <div className="mt-3 pt-3 border-t border-slate-100">
            {totalBarra > 0 && (
                <div className="flex h-2 rounded-full overflow-hidden bg-slate-100 mb-2" aria-hidden>
                    {partes.map(([persona, p]) => p.ars > 0 && (
                        <div key={persona} className={colorDe(persona)} style={{ width: `${(p.ars / totalBarra) * 100}%` }} />
                    ))}
                </div>
            )}
            <ul className="flex flex-col gap-1">
                {partes.map(([persona, p]) => (
                    <li key={persona} className="flex items-center gap-1.5 text-xs min-w-0">
                        <span className={cn('w-2 h-2 rounded-full shrink-0', colorDe(persona))} />
                        <span className={cn('truncate', persona === owner ? 'font-semibold text-slate-800' : 'text-slate-600')}>{nombre(persona)}</span>
                        <span className="ml-auto font-semibold text-slate-800 tabular-nums whitespace-nowrap">{monto(p)}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
