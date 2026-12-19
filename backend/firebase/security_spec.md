# Security Specification — El Ghazal Perfumes

## 1. Data Invariants
- Public visitors may read `/perfumes`, `/offers`, and `/settings` to browse the store catalog and contact info.
- New sign-ups (Email/Password or Google) can only create `/users/{uid}` with `role == 'user'`. Self-escalation to `admin` is blocked by Firestore rules.
- Only the Store Owner (`aesawy995@gmail.com` with verified email) can list `/users`, promote/demote users, or create/delete documents in `/admins/{uid}`.
- Both the Store Owner and Owner-promoted Admins (`exists(/admins/{uid})`) can manage `/perfumes` (including `hasDiscount`), `/offers`, and `/settings` (including `heroPerfumeIds` bounded to `<= 12` valid IDs).
- Regular users cannot access `/admins` or mutate catalog/settings documents, and do not see the Dashboard link.

## 2. Dirty Dozen Adversarial Payloads
1. Self-escalation on signup (`POST /users/{uid}` with `role: 'admin'`) -> PERMISSION_DENIED
2. User updating own role (`PATCH /users/{uid}` changing `role` to `'admin'`) -> PERMISSION_DENIED
3. Non-owner Admin trying to promote another user (`POST /admins/{otherUid}`) -> PERMISSION_DENIED
4. Non-owner Admin trying to list `/users` PII -> PERMISSION_DENIED
5. Regular user creating or deleting a perfume -> PERMISSION_DENIED
6. Unverified email spoofing Owner email (`email_verified: false`) -> PERMISSION_DENIED
7. Shadow field injection (`isVerified: true`) on user or perfume write -> PERMISSION_DENIED
8. Negative perfume price (`price: -100`) -> PERMISSION_DENIED
9. Forged client timestamp (`createdAt != request.time`) -> PERMISSION_DENIED
10. Mutating immutable `createdAt` during update -> PERMISSION_DENIED
11. Invalid document ID injection (`../etc/passwd`) -> PERMISSION_DENIED
12. Deleting `/settings/main` -> PERMISSION_DENIED
