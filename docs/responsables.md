# Módulo: Responsables

Gestión de las personas que pueden tener gastos asignados en la aplicación.

## Referencia al Código
- **Página:** [`src/pages/ResponsablesPage.tsx`](../../../src/pages/ResponsablesPage.tsx)
- **Store:** [`src/store/useExpenseStore.ts`](../../../src/store/useExpenseStore.ts) — acciones `fetchResponsables`, `addResponsable`, `updateResponsable`, `deleteResponsable`
- **Tipo:** [`src/types/index.ts`](../../../src/types/index.ts) — interfaz `Responsable`
- **Selector:** [`src/components/ResponsableSelect.tsx`](../../../src/components/ResponsableSelect.tsx)

## Descripción

Permite crear, editar y eliminar personas responsables de gastos. Cada responsable tiene:
- **Nombre** — identificador en el campo `responsable` del gasto
- **Emoji** — avatar visual

## Modelo de Datos

```typescript
interface Responsable {
  id: string;         // Ej: 'resp-patricio'
  name: string;       // Ej: 'Patricio'
  emoji: string;      // Ej: '🧔'
  aliases?: string[]; // Nombres como vienen en el resumen (ej: 'micaela')
  cards?: string[];   // Últimos 4 de sus tarjetas adicionales (ej: ['8337'])
}
```

Persistencia: colección `responsables` en Firestore.

## Valores por Defecto

Si Firestore no tiene responsables guardados, el store inicia con:

| ID | Nombre | Emoji |
|---|---|---|
| `resp-patricio` | Patricio | 🧔 |
| `resp-maru` | Maru | 👩 |
| `resp-bren` | Bren | 👧 |
| `resp-mica` | Mica | 💁 |

## Funcionalidades de la Página

- ✅ Crear responsable (nombre + emoji)
- ✅ Editar nombre y emoji
- ✅ Eliminar (con aviso si tiene gastos asociados)
- ✅ Contador de gastos por responsable

## Auto-asignación al importar

Al importar un resumen de Santander (PDF o Excel), cada tarjeta se asigna a un responsable con `planCardResponsables` ([`src/lib/importResponsables.ts`](../src/lib/importResponsables.ts)):

1. si un responsable ya tiene esa tarjeta en `cards`, es suyo;
2. si no, se busca por nombre o alias en el titular (`resolveCardholder`, por palabra completa);
3. si nadie coincide, se crea un responsable con el nombre de pila, el nombre completo como alias y la tarjeta.

Las tarjetas adicionales se guardan en `cards`. Un gasto sin `responsable` explícito se atribuye al dueño de su tarjeta y, si no tiene, al titular. Ver [`resumen-por-persona.md`](./resumen-por-persona.md).

Alias por defecto:

| Cardholder contiene | Responsable asignado |
|---|---|
| `patricio` | `Patricio` |
| `mariana` / `maru` | `Maru` |
| `brenda` / `bren` | `Bren` |
| `micaela` / `mica` | `Mica` |

Ver detalles en [`santander-excel.md`](./santander-excel.md) y [`subir-pdf.md`](./subir-pdf.md).
