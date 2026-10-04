import { create } from 'zustand';

export type Page =
  | 'person-summary'
  | 'assign'
  | 'upload'
  | 'dashboard'
  | 'add-expense'
  | 'expenses'
  | 'upload-pdf'
  | 'upload-santander'
  | 'stats'
  | 'categories'
  | 'tags'
  | 'account'
  | 'statements'
  | 'query'
  | 'shared-expenses'
  | 'responsables';

interface NavStore {
  page: Page;
  /** Resumen ('yyyy-MM') elegido en Asignar / Por persona; null = el último. */
  period: string | null;
  go: (page: Page, period?: string) => void;
  setPeriod: (period: string) => void;
}

export const useNavStore = create<NavStore>((set) => ({
  page: 'person-summary',
  period: null,
  go: (page, period) => set((s) => ({ page, period: period ?? s.period })),
  setPeriod: (period) => set({ period }),
}));
