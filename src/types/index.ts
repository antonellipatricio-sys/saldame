export type Currency = 'ARS' | 'USD';

export interface SharedParticipant {
  responsable: string;
  amount: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string; // tailwind bg color class, e.g. 'bg-blue-100 text-blue-700'
}

export interface Expense {
  id: string;
  amount: number;
  currency: Currency;
  category: string;
  description: string;
  date: Date;
  notes?: string;
  tags?: string[]; // array of tag names
  cardLast4?: string; // últimos 4 dígitos de la tarjeta (ej: '1204')
  cardholder?: string; // nombre del titular de la tarjeta
  responsable?: string; // persona responsable del gasto (ej: 'Patricio', 'Maru', 'Bren')
  sharedWith?: SharedParticipant[]; // participantes con los que se comparte el gasto
  source?: 'manual' | 'pdf' | 'santander'; // origen de la carga
  installmentNumber?: number; // número de cuota actual (ej: 2 de "2 de 6")
  installmentTotal?: number; // total de cuotas del plan (ej: 6 de "2 de 6")
  statementPeriod?: string; // 'yyyy-MM' del resumen en el que vino (no el mes de compra)
  createdAt: Date;
  updatedAt: Date;
}

export interface Responsable {
  id: string;
  name: string;
  emoji: string;
  aliases?: string[]; // nombres alternativos usados en resúmenes de TC (ej: "mariana antonelli" → Maru)
  cards?: string[]; // últimos 4 dígitos de sus tarjetas adicionales (ej: ['8337'])
}

export interface MonthSummary {
  totalARS: number;
  totalUSD: number;
  byCategory: Record<string, number>;
}

export type StatementStatus = 'pending' | 'paid' | 'partial';

/**
 * Resumen real de una tarjeta para un período: lo que el banco dice que hay
 * que pagar, a diferencia de `Expense`, que son los consumos individuales.
 * Se carga manualmente (ver docs/ideas/statements-cuotas-responsables.md).
 */
export interface Statement {
  id: string;
  cardLast4: string;
  responsableId: string;      // id estable del Responsable (ej: 'resp-maru')
  responsable: string;        // denormalizado: nombre del responsable
  responsableEmoji: string;   // denormalizado: emoji del responsable
  period: string;             // 'yyyy-MM'
  totalToPay: number;
  currency: Currency;
  dueDate: Date;
  minimumPayment?: number;
  previousBalance?: number;
  status: StatementStatus;
  source: 'manual';
  createdAt: Date;
  updatedAt: Date;
}

export interface PayableFutureInstallment {
  period: string; // 'yyyy-MM'
  ARS: number;
  USD: number;
}

export interface PayableOwnedStatement {
  cardLast4: string;
  totalToPay: number;
  currency: Currency;
  dueDate: Date;
  minimumPayment?: number;
  status: StatementStatus;
}

/**
 * Rollup público de un responsable: SOLO sumas y fechas, nunca gastos
 * itemizados (`description`/`notes`/arrays de Expense). Es lo único que
 * lee la página pública /pagos/[responsableId] — ver
 * docs/ideas/statements-cuotas-responsables.md.
 */
export interface Payable {
  responsableId: string;
  responsable: string;
  emoji: string;
  currentPeriod: string; // 'yyyy-MM'
  currentMonthTotal: { ARS: number; USD: number };
  futureInstallments: PayableFutureInstallment[];
  ownedStatements: PayableOwnedStatement[];
  updatedAt: Date;
}
