import { afterAll, afterEach, beforeAll, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';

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

async function seed(path: string) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), path), { title: 'x' });
  });
}

describe('sharedGroups (public, link only)', () => {
  it('allows anyone to create, read and update a group', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    const ref = doc(db, 'sharedGroups/abc1234');
    await assertSucceeds(setDoc(ref, { title: 'Asado', participants: [], expenses: [] }));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, { participants: [{ id: '1', name: 'Ana' }] }, { merge: true }));
  });

  it('allows reading a group that does not exist', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'sharedGroups/nope')));
  });

  it('denies listing every group', async () => {
    await seed('sharedGroups/abc1234');
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDocs(collection(db, 'sharedGroups')));
  });

  it('denies deleting a group', async () => {
    await seed('sharedGroups/abc1234');
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(deleteDoc(doc(db, 'sharedGroups/abc1234')));
  });
});

describe('everything else is closed, even when signed in', () => {
  it.each(['expenses', 'categories', 'tags', 'responsables', 'statements', 'payables', 'cobros', 'reglasPago'])(
    'denies %s',
    async (name) => {
      await seed(`${name}/x`);
      const anon = testEnv.unauthenticatedContext().firestore();
      const signedIn = testEnv.authenticatedContext('patricio').firestore();
      await assertFails(getDoc(doc(anon, `${name}/x`)));
      await assertFails(getDoc(doc(signedIn, `${name}/x`)));
      await assertFails(setDoc(doc(signedIn, `${name}/y`), { a: 1 }));
    },
  );
});
