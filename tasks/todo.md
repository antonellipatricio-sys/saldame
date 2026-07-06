# Todo — Statements + Cuotas + Vista Pública por Responsable

Ver `tasks/plan.md` para contexto completo, decisiones de arquitectura y criterios de aceptación de cada tarea.

## Grupo A — Fix de atribución responsable
- [x] A1. Consolidar `resolveCardholder` para matchear `aliases`; eliminar el `responsableFromCardholder` duplicado en `UploadFileSection.tsx`
- [ ] Checkpoint A: reimportar un resumen real por formato, confirmar atribución + sin regresiones (pendiente: requiere un resumen real del usuario)

## Grupo B — Cuotas estructuradas
- [x] B1. Agregar `installmentNumber`/`installmentTotal` a `Expense` (tipo + store)
- [x] B2. `parseInstallments.ts` + wiring en `UploadFileSection.tsx` (los 3 formatos)
- [ ] Checkpoint B: cuotas estructuradas confirmadas en reimport real (pendiente: requiere un resumen real del usuario)

## Grupo C — Entidad Statement
- [x] C1. Tipo `Statement` + regla Firestore (`statements`, read público) — desplegado y verificado (emulador local + REST sin auth en producción: `statements` 200, `expenses` 403)
- [x] C2. `useStatementStore.ts` (CRUD) + wired `fetchStatements()` into App.tsx's auth-gated bootstrap
- [x] C3. Mini-form manual post-importación (`StatementForm.tsx`) — pendiente de probar en vivo (requiere sesión autenticada real)
- [x] C4. `StatementsPage.tsx` (listado/edición + nav, ícono "Resúmenes" en sidebar/bottom nav)
- [ ] Checkpoint C: CRUD completo desde UI (pendiente: probar todo junto al final con sesión autenticada)

## Grupo D — Estado de Cuenta extendido
- [x] D1. Mostrar `Statement` real junto al total calculado en `AccountPage.tsx` (oculto en "Todos los meses")
- [x] D2. `projectInstallments.ts` — proyección de cuotas pendientes por responsable (TDD: 7 tests, incluye cruce de año) + sección "🔮 Cuotas futuras" en `DebtDashboard.tsx`
- [ ] Checkpoint D: pendiente probar visualmente con datos reales (junto al resto, al final)

## Grupo E — Rollup público + `/pagos/[responsableId]` (mayor riesgo)
- [x] E1. Rollup `payables/{responsableId}` + `recomputePayables()` + regla Firestore — verificado localmente (8/8 tests emulador); **falta desplegar la regla a producción**
  - [x] Test automatizado (`computePayables.test.ts`) que verifica por whitelist de keys que no hay `description`/`notes`/arrays itemizados en el output — reemplaza la revisión manual en consola
- [x] E2. `PagosResponsablePage.tsx` (página pública, patrón de `SharedExpensesPage.tsx`) — creada, todavía no montada en una ruta (eso es E3)
- [x] E3. Ruta `/pagos` en `App.tsx` — lógica extraída a `resolveRoute.ts` (TDD, 8 tests) para no depender solo de QA manual
  - [x] Probar las 6 combinaciones de path (hosting root/`/gastos`/`/pagos/x` × custom domain root/groupId/`/pagos/x`) — cubiertas por tests unitarios; falta la confirmación visual real en incógnito (checkpoint final)
- [ ] Checkpoint E (final): QA incógnito completo (4 responsables + id inexistente) + Network tab sin acceso a `expenses`/`responsables` + reprueba completa de la app autenticada + **desplegar la regla `payables` a producción**

## Grupo F — Seguimiento (baja prioridad)
- [ ] F1. Actualizar docs (`santander-excel.md`, `CLAUDE.md`, `docs/ideas/statements-cuotas-responsables.md`) con el pivot de arquitectura
- [ ] F2 (opcional). `pagosToken` regenerable en vez del `Responsable.id` crudo en la URL

## Verificación final
- [ ] `npm run build && npm run lint` limpio
- [ ] Reimport real de los 3 formatos (Banco Nación PDF, Mercado Pago PDF, Santander Excel)
- [ ] Flujo manual completo: importar → cargar Statement → ver en Estado de Cuenta → marcar pagado
- [ ] Inspección Firebase console: `statements`/`payables` sin datos itemizados
- [ ] QA incógnito `/pagos/<id>` × 4 responsables + 1 id inválido
- [ ] Reprueba completa de la app autenticada (Dashboard, AddExpense, Upload, Estado de Cuenta, Gastos Compartidos)
