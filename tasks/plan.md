# Plan: Statements + Cuotas Estructuradas + Vista Pública por Responsable

## Context

Cuack registra gastos históricos (`Expense`) pero no responde "¿cuánto tengo que pagar?": no hay total real del resumen, vencimiento, ni cuotas pendientes proyectadas a futuro. Esto está documentado en `docs/ideas/statements-cuotas-responsables.md`, cuyo MVP aprobado por el usuario es: (1) una entidad `Statement` cargada manualmente tras cada importación, (2) cuotas estructuradas en `Expense` con proyección a futuro, (3) un link público sin login por responsable (`/pagos/[responsableId]`) reusando el patrón ya probado de Gastos Compartidos (`/gastos`).

**Pivot respecto al doc original:** el doc asumía que el link público solo necesitaba leer `Statement` (el resumen del banco). Pero Maru/Bren/Mica típicamente son adicionales o comparten gastos en la tarjeta de Patricio — no tienen resumen propio. Su "cuánto tengo que pagar yo" se calcula agregando `Expense.responsable`/`sharedWith`, exactamente como ya lo hace `src/components/DebtDashboard.tsx` (autenticado, hoy). Por eso se agrega una pieza nueva: un **rollup agregado `payables/{responsableId}`**, recalculado por el cliente autenticado a partir de `expenses`+`statements` (adaptando la lógica ya existente de `DebtDashboard`), escrito con **solo sumas y fechas — nunca descripciones ni arrays itemizados** — para que el link público exponga el número que importa sin filtrar el detalle de gastos de nadie.

También se corrige primero un bug de atribución preexistente (3 implementaciones distintas e inconsistentes de "nombre de tarjeta → responsable", una de las cuales ignora los `aliases` que ya existen en el tipo `Responsable`), porque toda esta feature depende de que esa atribución sea consistente.

**Nota de infraestructura:** no hay test runner en el repo (`package.json` solo tiene `dev`/`build`/`lint`). Verificación = `npm run build` + `npm run lint` + prueba manual en navegador (incluyendo una ventana de incógnito para las páginas públicas).

## Decisiones de arquitectura

1. **`statements`**: colección nueva, `allow read: if true; allow write: if request.auth != null;` — igual de pública que `sharedGroups`, pero solo expone totales/fechas del resumen, nunca el detalle de `expenses`.
2. **`payables/{responsableId}`**: colección nueva, misma regla. Documento agregado (solo sumas), recalculado por el cliente autenticado (`recomputePayables()`), no en tiempo real — se acepta que quede desactualizado hasta la próxima visita autenticada.
3. **`/pagos/[responsableId]`** usa el `Responsable.id` estable (ej. `resp-maru`) como URL, no un token random — mismo nivel de exposición que `/gastos` (ya totalmente público), y solo se exponen agregados, nunca gastos itemizados. Trade-off consciente, no bloqueante.
4. Los campos del resumen (total/vencimiento/mínimo) se cargan **manualmente** vía mini-form tras importar — no se parsea el header del PDF/Excel en v1 (ya decidido en el doc de idea).
5. **Limitación conocida:** `pdfParser.ts` (Banco Nación/VISA) no extrae `cardholder`/`cardLast4` — solo `santanderParser.ts` y `mercadoPagoParser.ts` lo hacen. Los gastos importados desde Banco Nación quedan sin vínculo a `Statement`/`payables` hasta una futura tarea de parsing. Se documenta como limitación, no se resuelve en este plan.

## Tareas

### Grupo A — Fix de atribución responsable (base, primero)

**A1. Consolidar resolución de responsable usando `aliases`** — S
- `src/lib/resolveCardholder.ts`: además del match exacto por `name`, matchear contra `r.aliases[]` (case-insensitive, por palabra — no `.includes()` naive, para evitar falsos positivos).
- `src/components/upload/UploadFileSection.tsx`: eliminar el `responsableFromCardholder()` hardcodeado local (~líneas 193-200); usar `resolveCardholder(mpCardInfo.cardholder, responsables)` con el mismo fallback al nombre crudo que ya usa `santanderParser.ts`.
- `santanderParser.ts` ya delega en `resolveCardholder`, se beneficia sin cambios.
- **Acceptance:** un titular que solo matchea por alias (no por `name` exacto) se atribuye bien en los 3 caminos de importación (Santander, Mercado Pago, y el fallback genérico de `pdfParser`).
- **Verificación:** importar un archivo de muestra de cada formato con un nombre que solo matchea por alias; confirmar `row.responsable`; `npm run build && npm run lint`.

*Checkpoint A* — Reimportar un resumen real por formato, confirmar atribución correcta y sin regresión en clasificación/tags/edición de la tabla de revisión.

### Grupo B — Cuotas estructuradas en `Expense`

**B1. Campos `installmentNumber`/`installmentTotal`** — S (2 archivos)
- `src/types/index.ts`: agregar ambos como `number` opcional en `Expense`.
- `src/store/useExpenseStore.ts`: agregar los guards `if (expense.X !== undefined) data.X = ...` en `addExpense` (mismo patrón que `cardLast4`/`cardholder`).
- **Verificación:** `npm run build`; guardar un gasto de prueba con estos campos y confirmar que persiste en Firestore.

**B2. Parser compartido de cuotas + wiring en importación** — M (4 archivos)
- Nuevo `src/lib/parseInstallments.ts`: `parseInstallments(cuotasText?: string): { installmentNumber, installmentTotal } | undefined`. Soporta `"N de M"` (pdfParser/mercadoPagoParser) y `"N/M"` (Santander, ver `docs/santander-excel.md`). Devuelve `undefined` si vacío o si `total <= 1` (pago contado no es "cuota").
- Wirear en `UploadFileSection.tsx` (`rowFromPDF`/`rowFromExcel`/`handleSaveAll`) para pasar los campos a `addExpense`.
- **Acceptance:** `"C.02/06"` → `2/6`; `"3 de 9"` → `3/9`; Santander `"4/12"` → `4/12`; vacío/`"1/1"` → sin campos.
- **Verificación:** importar y revisar en consola Firestore para los 3 formatos; `npm run build && npm run lint`.
- **Dependencias:** B1.

*Checkpoint B (con A)* — cuotas estructuradas confirmadas en un reimport real de cada formato.

### Grupo C — Entidad `Statement`

**C1. Tipo `Statement` + regla Firestore** — S (2 archivos)
```ts
interface Statement {
  id: string;
  cardLast4: string;
  responsableId: string;
  responsable: string;       // denormalizado
  responsableEmoji: string;  // denormalizado
  period: string;            // "yyyy-MM"
  totalToPay: number;
  currency: Currency;
  dueDate: Date;
  minimumPayment?: number;
  previousBalance?: number;
  status: 'pending' | 'paid' | 'partial';
  source: 'manual';
  createdAt: Date;
  updatedAt: Date;
}
```
- `firestore.rules`: `match /statements/{document} { allow read: if true; allow write: if request.auth != null; }`
- **Verificación:** `npm run build`; desplegar la regla sola (`firebase deploy --only firestore:rules`) y confirmar con una lectura sin auth (ej. `curl` al REST endpoint de Firestore) que el read público funciona antes de construir UI encima.

**C2. Store `useStatementStore.ts`** — M (1 archivo nuevo)
- Nuevo archivo (no meter en `useExpenseStore.ts`, que ya tiene 418 líneas): `statements` state + `fetchStatements`/`addStatement`/`updateStatement`/`deleteStatement`, copiando el patrón hand-rolled ya usado para categories/tags/responsables (guards de campos opcionales, conversión `Timestamp`).
- **Verificación:** smoke test manual desde consola del navegador llamando la acción, confirmar el doc en Firestore.
- **Dependencias:** C1.

**C3. Mini-form de carga manual tras importar** — M (2 archivos)
- Nuevo `src/components/statements/StatementForm.tsx`: cardLast4 (prefill del import), responsable (`ResponsableSelect`, resuelve `responsableId`/emoji), period, totalToPay, dueDate, minimumPayment?, previousBalance?, currency, status (default `pending`).
- Mostrar como prompt dismissible en el estado de éxito post-guardado de `UploadFileSection.tsx`.
- **Acceptance:** confirmar crea un `Statement` bien denormalizado; descartar el form no afecta los gastos ya guardados.
- **Dependencias:** C2, A1.

**C4. Página de listado/edición de Statements** — S (2 archivos)
- Nuevo `src/pages/StatementsPage.tsx` + entrada de nav en `App.tsx`. Necesario porque C3 solo aparece justo después de importar — sin esto no hay forma de corregir un total/fecha mal tipeado o cargar un resumen de un período que no acabás de importar.
- **Dependencias:** C2.

*Checkpoint C* — crear/editar/borrar `Statement` para 2+ combinaciones tarjeta/período desde la UI; confirmar que un fetch sin auth contra `statements` funciona (valida que la regla se desplegó, antes de que el Grupo E dependa del mismo patrón).

### Grupo D — Extensión de Estado de Cuenta (autenticado)

**D1. Mostrar `Statement` real junto al cómputo actual** — M (1 archivo)
- `src/pages/AccountPage.tsx`: buscar `statements.find(s => s.cardLast4 === card.cardLast4 && s.period === filterMonth)`; mostrar `totalToPay`/`dueDate`/`minimumPayment`/`status` distinguido del total calculado (`totalARS`/`totalUSD` de `cardSummaries`, ~líneas 40-62), ya que pueden divergir (import incompleto vs. resumen real). En vista "Todos los meses" (sin período único), ocultar el badge de Statement en vez de elegir un período arbitrario.
- **Dependencias:** C2.

**D2. Proyección de cuotas pendientes por responsable** — M (1-2 archivos)
- Nuevo `src/lib/projectInstallments.ts`: para cada `Expense` con `installmentNumber < installmentTotal`, proyecta `installmentTotal - installmentNumber` ocurrencias futuras (`addMonths`), agrupadas por responsable y período futuro.
- Integrar en `AccountPage.tsx` o extender `DebtDashboard.tsx` con una sección "Compromisos futuros".
- **Acceptance:** una compra `"2 de 6"` en marzo proyecta 4 ocurrencias futuras abr-jul; verificar también un caso que cruce fin de año.
- **Dependencias:** B2.

*Checkpoint D* — totales reales por tarjeta/período correctos; proyección correcta cruzando límite de año; sin regresión en `DebtDashboard` existente.

### Grupo E — Rollup público + `/pagos/[responsableId]` (la parte de mayor riesgo)

**E1. Rollup `payables/{responsableId}` + acción de recálculo** — M (2 archivos)
```ts
{
  responsableId, responsable, emoji,
  currentPeriod: string,
  currentMonthTotal: { ARS: number; USD: number },
  futureInstallments: { period: string; ARS: number; USD: number }[],
  ownedStatements: { cardLast4, totalToPay, currency, dueDate, minimumPayment?, status }[],
  updatedAt: Date,
}
```
- `recomputePayables()` (en `useStatementStore.ts` o nuevo store) lee `expenses`/`statements`/`responsables` ya en memoria y escribe un doc por responsable con `setDoc`, **adaptando la agregación ya existente en `DebtDashboard.tsx`** (consumos propios / en tarjeta de Patricio / compartidos, neto de splits) pero reduciendo todo a sumas — **cero `description`/`notes`/arrays itemizados**.
- Disparo: una vez al resolver `fetchExpenses`/`fetchStatements`/`fetchResponsables` en el arranque autenticado, más un botón manual "Actualizar" en `AccountPage`. Deliberadamente no en tiempo real por cada mutación (evita condiciones de carrera); quedar desactualizado hasta la próxima visita autenticada es aceptable en v1.
- `firestore.rules`: `match /payables/{document} { allow read: if true; allow write: if request.auth != null; }`
- **Acceptance:** los docs escritos coinciden con los totales que hoy muestra `DebtDashboard`. **Revisar manualmente en la consola de Firebase que no se filtró ningún `description`/`notes`** — este es el ítem de revisión más importante de todo el plan.
- **Dependencias:** D2, C2, A1.

**E2. Página pública `/pagos/[responsableId]`** — S (1 archivo)
- Nuevo `src/pages/PagosResponsablePage.tsx`, calcado del patrón de `SharedExpensesPage.tsx`: `onSnapshot(doc(db, 'payables', responsableId), ...)`, estados de carga/error/no-encontrado, nombre+emoji, total del mes, resúmenes de tarjetas propias, tabla de cuotas futuras, "última actualización".
- **Verificación:** cargar en ventana de incógnito, cero prompts de auth; pestaña Network confirma que solo se leen `payables`/`statements`, nunca `expenses`/`responsables`.
- **Dependencias:** E1.

**E3. Ruta pública en `App.tsx`** — S (1 archivo, QA cuidadoso)
- Agregar `PUBLIC_ROUTE_PAGOS = "/pagos"`; el chequeo debe ir **antes** de la lógica actual de dominio-custom/`isSharedRoute` (~líneas 75-100), porque `cuack.ar/pagos/resp-maru` si no se cuidaría se parsearía como un `groupId` de `/gastos` igual a `"pagos/resp-maru"` bajo la rama de dominio custom actual.
- **Acceptance (probar las 6 formas de path):** dominio de hosting raíz; `/gastos`; `/pagos/x`; dominio custom raíz; dominio custom `/<groupId>`; dominio custom `/pagos/x` (el caso más propenso a bug dado el manejo especial existente).
- **Dependencias:** E2.

*Checkpoint E (final)* — QA completo sin auth: visitar `/pagos/<id>` para cada responsable actual desde incógnito, confirmar datos correctos y cero acceso a colecciones privadas (Network tab), confirmar manejo de id inexistente, confirmar el caso de dominio custom explícitamente, y re-probar toda la app autenticada (Dashboard/AccountPage/AddExpense/Upload) para confirmar que no se rompió nada.

### Grupo F — Seguimiento de baja prioridad (después del Grupo C)

- **F1** (S): actualizar `docs/santander-excel.md`, `docs/CLAUDE.md` y `docs/ideas/statements-cuotas-responsables.md` para reflejar `statements`/`payables`, el resolver con aliases, y el pivot de arquitectura de este plan.
- **F2** (S, opcional): reemplazar el `Responsable.id` crudo en la URL de `/pagos` por un `pagosToken` regenerable — mejora barata si en el futuro preocupa la previsibilidad de la URL.

## Archivos críticos

- `src/types/index.ts`
- `src/store/useExpenseStore.ts` + nuevo `src/store/useStatementStore.ts`
- `src/lib/resolveCardholder.ts`, `src/lib/santanderParser.ts`, `src/lib/parseInstallments.ts` (nuevo), `src/lib/projectInstallments.ts` (nuevo)
- `src/components/upload/UploadFileSection.tsx`
- `src/components/DebtDashboard.tsx` (reusar su lógica de agregación para E1)
- `src/pages/AccountPage.tsx`, `src/pages/StatementsPage.tsx` (nuevo), `src/pages/PagosResponsablePage.tsx` (nuevo)
- `src/App.tsx`
- `firestore.rules`

## Verificación end-to-end

1. `npm run build && npm run lint` limpio después de cada tarea.
2. Reimportar al menos un resumen real de cada formato (Banco Nación PDF, Mercado Pago PDF, Santander Excel) y confirmar atribución + cuotas estructuradas.
3. Flujo manual completo: importar → cargar Statement → verlo en Estado de Cuenta → marcar pagado.
4. Antes de exponer nada público: inspeccionar en la consola de Firebase los docs de `statements` y `payables` y confirmar que no contienen campos itemizados (`description`, `notes`, arrays de expenses).
5. QA en ventana de incógnito de `/pagos/<id>` para los 4 responsables + un id inexistente, y las 6 combinaciones de path del Grupo E3.
6. Reprobar la app autenticada completa (Dashboard, AddExpense, Upload, Estado de Cuenta, Gastos Compartidos) para confirmar cero regresiones.
