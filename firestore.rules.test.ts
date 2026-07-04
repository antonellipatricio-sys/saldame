import { afterAll, afterEach, beforeAll, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, getDoc, setDoc } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'saldame-rules-test',
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('firestore.rules — statements (public read, authenticated write)', () => {
  it('allows an unauthenticated client to read a statement', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'statements/stmt1'), { totalToPay: 1000 });
    });

    const db = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'statements/stmt1')));
  });

  it('denies an unauthenticated client from writing a statement', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(db, 'statements/stmt2'), { totalToPay: 500 }));
  });

  it('allows an authenticated client to write a statement', async () => {
    const db = testEnv.authenticatedContext('patricio').firestore();
    await assertSucceeds(setDoc(doc(db, 'statements/stmt3'), { totalToPay: 500 }));
  });
});

describe('firestore.rules — payables (public read, authenticated write)', () => {
  it('allows an unauthenticated client to read a payable', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'payables/resp-maru'), { currentMonthTotal: { ARS: 0, USD: 0 } });
    });

    const db = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'payables/resp-maru')));
  });

  it('denies an unauthenticated client from writing a payable', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(db, 'payables/resp-maru'), { currentMonthTotal: { ARS: 0, USD: 0 } }));
  });

  it('allows an authenticated client to write a payable', async () => {
    const db = testEnv.authenticatedContext('patricio').firestore();
    await assertSucceeds(setDoc(doc(db, 'payables/resp-maru'), { currentMonthTotal: { ARS: 0, USD: 0 } }));
  });
});

describe('firestore.rules — expenses (regression: must stay private)', () => {
  it('denies an unauthenticated client from reading expenses', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'expenses/exp1'), { description: 'CARREFOUR' });
    });

    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'expenses/exp1')));
  });

  it('allows an authenticated client to read expenses', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'expenses/exp2'), { description: 'CARREFOUR' });
    });

    const db = testEnv.authenticatedContext('patricio').firestore();
    await assertSucceeds(getDoc(doc(db, 'expenses/exp2')));
  });
});
