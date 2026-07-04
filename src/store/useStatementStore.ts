import { create } from 'zustand';
import type { Statement } from '@/types';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  query,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useExpenseStore } from '@/store/useExpenseStore';
import { computePayables } from '@/lib/computePayables';

interface StatementStore {
  statements: Statement[];
  loading: boolean;
  error: string | null;

  fetchStatements: () => Promise<void>;
  addStatement: (statement: Omit<Statement, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateStatement: (id: string, updates: Partial<Statement>) => Promise<void>;
  deleteStatement: (id: string) => Promise<void>;
  recomputePayables: () => Promise<void>;
}

export const useStatementStore = create<StatementStore>((set, get) => ({
  statements: [],
  loading: false,
  error: null,

  fetchStatements: async () => {
    set({ loading: true, error: null });
    try {
      const q = query(collection(db, 'statements'), orderBy('period', 'desc'));
      const querySnapshot = await getDocs(q);

      const statements: Statement[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        statements.push({
          id: docSnap.id,
          ...data,
          dueDate: data.dueDate instanceof Timestamp ? data.dueDate.toDate() : new Date(data.dueDate),
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(data.createdAt),
          updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : new Date(data.updatedAt),
        } as Statement);
      });

      set({ statements, loading: false });
    } catch (error) {
      console.error('Error fetching statements:', error);
      set({ error: 'Error al cargar los resúmenes', loading: false });
    }
  },

  addStatement: async (statement) => {
    set({ loading: true, error: null });
    try {
      const now = new Date();
      const data: Record<string, unknown> = {
        cardLast4: statement.cardLast4,
        responsableId: statement.responsableId,
        responsable: statement.responsable,
        responsableEmoji: statement.responsableEmoji,
        period: statement.period,
        totalToPay: statement.totalToPay,
        currency: statement.currency,
        dueDate: Timestamp.fromDate(statement.dueDate),
        status: statement.status,
        source: statement.source,
        createdAt: Timestamp.fromDate(now),
        updatedAt: Timestamp.fromDate(now),
      };
      if (statement.minimumPayment !== undefined) data.minimumPayment = statement.minimumPayment;
      if (statement.previousBalance !== undefined) data.previousBalance = statement.previousBalance;

      const docRef = await addDoc(collection(db, 'statements'), data);

      const newStatement: Statement = {
        ...statement,
        id: docRef.id,
        createdAt: now,
        updatedAt: now,
      };

      set((state) => ({
        statements: [newStatement, ...state.statements],
        loading: false,
      }));
    } catch (error) {
      console.error('Error adding statement:', error);
      set({ error: 'Error al agregar el resumen', loading: false });
    }
  },

  updateStatement: async (id, updates) => {
    set({ loading: true, error: null });
    try {
      const docRef = doc(db, 'statements', id);
      const now = new Date();

      // Filtrar campos undefined para evitar error de Firestore
      const updateData: Record<string, unknown> = { updatedAt: Timestamp.fromDate(now) };
      for (const [key, val] of Object.entries(updates)) {
        if (val !== undefined) {
          updateData[key] = key === 'dueDate' ? Timestamp.fromDate(val as Date) : val;
        }
      }

      await updateDoc(docRef, updateData);

      set((state) => ({
        statements: state.statements.map((s) =>
          s.id === id ? { ...s, ...updates, updatedAt: now } : s
        ),
        loading: false,
      }));
    } catch (error) {
      console.error('Error updating statement:', error);
      set({ error: 'Error al actualizar el resumen', loading: false });
    }
  },

  deleteStatement: async (id) => {
    set({ loading: true, error: null });
    try {
      await deleteDoc(doc(db, 'statements', id));

      set((state) => ({
        statements: state.statements.filter((s) => s.id !== id),
        loading: false,
      }));
    } catch (error) {
      console.error('Error deleting statement:', error);
      set({ error: 'Error al eliminar el resumen', loading: false });
    }
  },

  recomputePayables: async () => {
    try {
      const { expenses, responsables } = useExpenseStore.getState();
      const { statements } = get();
      const payables = computePayables(expenses, statements, responsables);

      await Promise.all(
        payables.map((p) => {
          const data: Record<string, unknown> = {
            responsableId: p.responsableId,
            responsable: p.responsable,
            emoji: p.emoji,
            currentPeriod: p.currentPeriod,
            currentMonthTotal: p.currentMonthTotal,
            futureInstallments: p.futureInstallments,
            ownedStatements: p.ownedStatements.map((s) => {
              const stmt: Record<string, unknown> = {
                cardLast4: s.cardLast4,
                totalToPay: s.totalToPay,
                currency: s.currency,
                dueDate: Timestamp.fromDate(s.dueDate),
                status: s.status,
              };
              if (s.minimumPayment !== undefined) stmt.minimumPayment = s.minimumPayment;
              return stmt;
            }),
            updatedAt: Timestamp.fromDate(p.updatedAt),
          };
          return setDoc(doc(db, 'payables', p.responsableId), data);
        })
      );
    } catch (error) {
      console.error('Error recomputing payables:', error);
    }
  },
}));
