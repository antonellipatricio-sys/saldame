# Módulo: Resumen por persona

Flujo principal de la app: subir el resumen de la tarjeta, asignar cada gasto a quien corresponde y ver qué paga cada uno. Son las tres primeras opciones del menú.

```
Subir resumen  →  Asignar  →  Por persona  (+ link público /pagos/<id>)
```

## Referencia al código

| Pieza | Archivo |
|---|---|
| Página Subir resumen | [`src/pages/UploadStatementPage.tsx`](../src/pages/UploadStatementPage.tsx) (usa `UploadFileSection`) |
| Página Asignar | [`src/pages/AssignPage.tsx`](../src/pages/AssignPage.tsx) |
| Página Por persona | [`src/pages/PersonSummaryPage.tsx`](../src/pages/PersonSummaryPage.tsx) |
| Parser PDF Santander | [`src/lib/santanderPdfParser.ts`](../src/lib/santanderPdfParser.ts) |
| Tarjeta → responsable al importar | [`src/lib/importResponsables.ts`](../src/lib/importResponsables.ts) |
| Quién paga qué | [`src/lib/personaDebt.ts`](../src/lib/personaDebt.ts) (`getResponsable`, `periodOf`, `sharesOf`) |
| Resumen de una persona | [`src/lib/personSummary.ts`](../src/lib/personSummary.ts) (`buildPersonSummary`, `buildTaxSummary`) |
| Partes iguales | [`src/lib/splitEqually.ts`](../src/lib/splitEqually.ts) |
| Impuestos del banco | [`src/lib/taxCharges.ts`](../src/lib/taxCharges.ts) (`isTaxCharge`) |
| Navegación + período elegido | [`src/store/useNavStore.ts`](../src/store/useNavStore.ts), [`src/hooks/useSelectedPeriod.ts`](../src/hooks/useSelectedPeriod.ts) |

## 1. Subir resumen

Formatos: **PDF de Santander** (Visa y American Express), **Excel de Santander** y **PDF de Mercado Pago**. Cualquier otro PDF cae en el parser genérico (`pdfParser.ts`), que no detecta tarjetas ni titulares.

- **Período del resumen.** Arriba de la revisión se elige "Resumen que vence en [mes]" y se guarda en cada gasto como `statementPeriod` (`'yyyy-MM'`). En el PDF de Santander se toma del vencimiento actual; en los demás, por defecto es el mes siguiente a la compra más reciente.
- **Adicionales automáticos.** `planCardResponsables` decide a quién va cada tarjeta, en este orden:
  1. un responsable que ya tiene esa tarjeta en `cards`;
  2. un responsable cuyo nombre o alias aparece en el titular (`resolveCardholder`);
  3. si no hay ninguno, se crea uno nuevo con el nombre de pila, el nombre completo como alias y la tarjeta.

  Las tarjetas adicionales quedan guardadas en `Responsable.cards`, así la próxima importación las reconoce aunque el nombre venga escrito distinto.
- **Devoluciones** se guardan con monto negativo y restan del total.
- Al guardar aparece **"Asignar gastos de este resumen →"**.
- Abajo de la página está **"Borrar todos los de PDF"**, que borra los gastos con `source: 'pdf'` (incluye Mercado Pago) y pide confirmación.

### PDF de Santander (`santanderPdfParser.ts`)

Se reconoce por la estructura y no por el nombre del banco, porque el de la Visa no dice "Santander": tiene que tener "Tarjetas incluidas en el resumen", "Movimientos de …" y "terminada en NNNN".

| Parte del PDF | Qué hace el parser |
|---|---|
| `Antonelli Patricio Cuenta Nº …` | Titular de la cuenta |
| Fila de 6 fechas (cierre/vto. anterior, actual, próximo) | La 4ª (vencimiento actual) define `statementPeriod` |
| `Pago anterior y devoluciones` y `Saldo del resumen anterior` | **Se ignoran**: no son gastos de nadie |
| `Movimientos de <persona>` + `… crédito terminada en NNNN` | Abre la sección de una tarjeta. Es adicional si el nombre no es el del titular |
| `fecha · descripción · [N de M] · comprobante · $ / U$S` | Un consumo. Sin fecha usa la anterior. Monto negativo = devolución |
| `Impuestos, intereses y percepciones` | Cargos del banco, en la tarjeta del titular |
| `Total a pagar` | Fin |

Verificado con resúmenes reales de Visa y Amex: los subtotales por tarjeta coinciden al centavo con los del PDF.

## 2. Asignar

- Selector de resumen (compartido con Por persona).
- Recuadros con el total de cada persona y uno aparte, amarillo, de **Impuestos y percepciones**.
- Gastos agrupados: tus tarjetas primero (abiertas), después las de cada adicional (cerradas, porque ya están asignadas) y al final **Impuestos y percepciones** (sin botones: no se asignan a nadie).
- Por gasto:
  - **Un toque en una persona** asigna el gasto a esa persona (`responsable`) y quita cualquier reparto anterior.
  - **Compartir**: se eligen personas y se divide en partes iguales con el dueño (`splitEqually`); el redondeo queda del lado del dueño. Se guarda en `sharedWith` como montos. Los montos a mano se editan desde Mis Gastos.
- Selección múltiple + "Asignar seleccionados a…".
- Cada cambio recalcula el rollup público `payables` (`recomputePayables`, con debounce).

## 3. Por persona

Una tarjeta por persona con lo que paga del resumen elegido:
- total ARS / USD;
- detalle: sus gastos (con su parte neta si los compartió) y su parte de gastos que otros compartieron con ella;
- **cuotas que le quedan** en los resúmenes siguientes;
- **Copiar link** a `/pagos/<id>` (no se muestra para el titular).

Los impuestos van en una tarjeta aparte y **no se suman al total de nadie**.

## Reglas de cálculo

- **Período de un gasto** (`periodOf`): `statementPeriod` si existe; si no (gastos viejos o manuales), el mes siguiente a la fecha de compra.
- **Responsable** (`getResponsable`): `responsable` explícito → dueño de la tarjeta según `Responsable.cards` → titular (`TITULAR = 'Patricio'`). No hay números de tarjeta escritos en el código.
- **Reparto** (`sharesOf`): cada participante de `sharedWith` paga su monto y el responsable paga el resto. La suma siempre es el monto del gasto.
- **Cuotas futuras** (`projectInstallments`): una cuota "N de M" proyecta M−N cuotas en los resúmenes siguientes a su `statementPeriod` (no a la fecha de compra). Si el gasto está compartido, cada persona proyecta solo su parte.
- **Impuestos** (`isTaxCharge`): Db.rg / Cr.rg, IIBB, IVA RG, Db IVA, intereses, impuestos y percepciones. Se reconocen por la descripción, así funciona también con gastos ya importados. `buildPersonSummary` los excluye y `buildTaxSummary` los suma aparte.
- **`/pagos`** (`computePayables`) usa el período del último resumen importado y la misma `buildPersonSummary`, así muestra lo mismo que Por persona.

## Pendiente

- Cómo repartir la percepción **RG 5617 (30% sobre consumos en dólares)**, que depende de lo que cada persona gastó en dólares. Hoy queda en el total aparte de impuestos.
