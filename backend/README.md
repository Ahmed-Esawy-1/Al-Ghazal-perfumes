# Backend Structure

All server-side and database-policy files live in this folder:

```text
backend/
├── server.ts                         # Express server (local dev/preview, robots.txt, sitemap.xml, SPA fallback)
└── firebase/
    ├── firestore.rules               # Hardened Firestore security rules (RBAC & validation)
    ├── firebase-blueprint.json       # Firestore schema blueprint
    └── security_spec.md              # Security invariants & test scenarios
```

## Common Commands (run from project root)

- Start Express server in development:
  ```bash
  npm run server
  ```
- Start Express server in production (after `npm run build`):
  ```bash
  npm start
  ```
- Lint Firestore security rules:
  ```bash
  npm run lint:rules
  ```
- Deploy Firestore security rules:
  ```bash
  firebase deploy --only firestore:rules
  ```
