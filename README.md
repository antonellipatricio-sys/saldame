# Cuack

Gastos compartidos sin login: <https://cuack.ar>

Cada juntada es un documento de la colección `sharedGroups` (base `saldame` de Firestore). Quien tiene el link la puede ver y editar; la lista "Mis Juntadas" se guarda solo en el navegador.

## Rutas

| Ruta | Qué muestra |
|---|---|
| `/`, `/gastos` | Crear una juntada y ver las recientes |
| `/<id>`, `/gastos/<id>` | Una juntada |

## Desarrollo

`.env.local`:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```

```
npm install
npm run dev
npm test             # rutas
npm run test:rules   # reglas de Firestore (necesita Java y Firebase CLI)
```

`npm run dev` usa la base de producción.

## Publicar

```
npm run build
firebase deploy --only hosting,firestore:rules --project saldame
```
