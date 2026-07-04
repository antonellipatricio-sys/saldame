# Statements + Cuotas + Multi-Responsable

## Problem Statement
¿Cómo hacemos que Cuack, además de registrar gastos históricos, capture la obligación real de pago (total, vencimiento, cuotas pendientes) por tarjeta y por responsable, sin construir un sistema de autenticación nuevo antes de validar que la familia lo va a usar?

## Recommended Direction
Agregar `Statement` (Resumen) como entidad de primera clase ligada a cada tarjeta/período, estructurar la información de cuotas que los parsers ya extraen (pero hoy se descarta), y exponer una vista "cuánto tengo que pagar" por responsable vía un **link de solo lectura sin login** — reusando el mismo patrón que ya funciona en Gastos Compartidos (`sharedGroups`, público, sin PIN) — en vez de construir auth multi-usuario desde el día uno.

**Decisión tomada:** arrancar por el link compartido. Escalar a login individual por responsable solo si se confirma con uso real que Maru/Bren/Mica lo consultan activamente.

### Por qué esta dirección y no auth real desde el inicio
- Bajo costo: reusa arquitectura y reglas de Firestore que ya existen para `/gastos` (acceso público de solo lectura sin `request.auth`).
- Prueba la hipótesis más riesgosa ("¿la familia realmente va a chequear esto?") antes de invertir en un sistema de login por persona.
- Los otros dos componentes (Statement, cuotas estructuradas) no dependen de esta decisión — se construyen igual sea cual sea el modelo de acceso.

## Cambios de Modelo (concretos)

```typescript
// Nueva colección Firestore
interface Statement {
  id: string;
  cardLast4: string;
  responsable: string;
  period: string;          // "2026-07"
  totalToPay: number;
  currency: Currency;
  dueDate: Date;
  minimumPayment?: number;
  previousBalance?: number;
  status: 'pending' | 'paid' | 'partial';
  source: 'pdf' | 'santander' | 'manual';
}

// Extensión a Expense (src/types/index.ts:21)
statementId?: string;
installmentNumber?: number;  // ya se parsea como texto ("1/6", "5 de 6"), falta estructurarlo
installmentTotal?: number;
```

## Key Assumptions to Validate
- [ ] Los PDFs/Excel que subís (Banco Nación, Mercado Pago, Santander) muestran total a pagar + vencimiento en un lugar consistente y parseable — revisar un resumen real antes de programar el parser.
- [ ] Maru/Bren/Mica efectivamente van a abrir el link para ver "cuánto deben" — si no, el valor de esta parte queda en duda incluso siendo barata de construir.
- [ ] Cuando una tarjeta tiene titular + adicionales, "total a pagar" es del titular — hay que definir si se prorratea entre responsables o si el titular paga y después reclama (como en Gastos Compartidos).

## MVP Scope
- Colección `statements` en Firestore + mini-form de 3-4 campos (total, vencimiento, mínimo, saldo anterior) que aparece junto al importador existente (`UploadFileSection.tsx`) al terminar de cargar un PDF/Excel.
- Estructurar `installmentNumber`/`installmentTotal` en `Expense` a partir de lo que los parsers ya extraen como texto (sin tocar la lógica de parsing en sí).
- Vista "Cuentas por Pagar" (extensión de `AccountPage.tsx`): por tarjeta → total, vencimiento, estado; por responsable → cuánto debe este mes + cuotas comprometidas a futuro.
- Link de solo lectura por responsable (ej. `/pagos/[responsableId]`), mismo patrón de acceso público sin login que `/gastos` (reglas Firestore de lectura filtrada, sin `request.auth`).

## Not Doing (y por qué)
- **Login individual por responsable** — no validado que lo usen; el link compartido prueba la hipótesis mucho más barato antes de invertir en auth real.
- **Recordatorios/push antes del vencimiento** — feature separado (no bloquea el valor central de saber cuánto y cuándo pagar).
- **Ingesta automática vía mail bancario (Gmail API)** — depende de terceros, fuera de scope de este rework de datos.
- **Rollover automático de saldo impago al período siguiente** — riesgoso de automatizar mal (podría arrastrar deuda incorrecta); manual en v1.

## Open Questions
- ¿Titular vs. adicional: quién ve qué "total a pagar" cuando una tarjeta es compartida entre responsables?
- ¿El link de responsable necesita algún tipo de token no adivinable (como los IDs de `sharedGroups`), o alcanza con el patrón actual de URL única?
