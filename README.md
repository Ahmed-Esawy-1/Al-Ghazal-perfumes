# El Ghazal Perfumes — Storefront & Admin Dashboard

An Arabic-first (RTL) e-commerce storefront for authentic perfumes in Egypt with an Owner/Admin management dashboard and Firebase (Firestore + Authentication), configured for **Vercel** deployment using `npm`.

---

## Key Features

- **Fast RTL Storefront:** Separate sections for discounted perfumes (before/after pricing) and the full catalog, category filtering, instant search, shopping cart drawer with governorate-based shipping calculation, and full-bottle studio image frames.
- **Customer Reviews & FAQ:** Horizontal customer reviews carousel with guest review submission (no login required), automatic two-letter initials avatars, and an expandable FAQ section.
- **Admin Dashboard (`/dashboard`):** Manage perfumes (loaded 10 by 10), sizes/variants, pricing, categories, promotional offers, shipping rates by governorate, customer reviews, FAQs, brand/contact settings, and admin role management.
- **Security & Role-Based Access Control:**
  - Bootstrapped Store Owner: `aesawy995@gmail.com` (requires a verified email, such as signing in with Google).
  - Protected by hardened `firestore.rules`.
- **Vercel Deployment Ready:** Configured with `vercel.json` (`npm install` + `npm run build`), SPA routing, security headers, asset caching, and `noindex, nofollow` on `/dashboard`, `/auth`, and `/login`, plus static `/robots.txt` and `/sitemap.xml`.

---

## Project Structure

```text
├── src/
│   ├── components/
│   │   ├── dashboard/     # Modular admin dashboard tabs
│   │   ├── shared/        # Brand mark, navbar, auth page, loading spinner
│   │   └── storefront/    # Storefront sections, product cards, cart drawer
│   ├── data/              # Default storefront settings & sample reviews
│   ├── lib/
│   │   ├── firebase/      # Firebase initialization, Firestore API, and local cache
│   │   ├── media/         # Client-side WebP compression and inline image helper
│   │   ├── store/         # Cart persistence, price/URL helpers, perfume helpers
│   │   └── utils/         # Initials, lazy-loading, rich text, and scroll state hooks
├── backend/
│   ├── server.ts          # Local development/preview server (Express + Vite)
│   └── firebase/
│       ├── firestore.rules         # Firestore security rules
│       ├── firebase-blueprint.json # Database schema blueprint
│       └── security_spec.md        # Security specification
├── public/                # Static assets, robots.txt, and sitemap.xml
├── vercel.json            # Vercel build, SPA rewrites, and headers configuration
├── firebase.json          # Firebase CLI configuration
└── .firebaserc            # Default Firebase project alias
```

---

## 1. Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

The development server runs on port `3000`. To run TypeScript checks and build for production:

```bash
npm run lint
npm run build
```

---

## 2. Deploying to Vercel

1. Push your repository to GitHub.
2. Open [Vercel](https://vercel.com/new) and import your GitHub repository.
3. Verify the build settings (pre-configured in `vercel.json`):
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm install`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Deploy.

---

## 3. Firebase Project & Security Rules

The repository is linked to:

- **Project ID:** `al-ghazal-perfumes`
- **Firestore Database ID:** `(default)`

### After Deploying to Vercel

1. **Authorize Your Vercel Domain (Required for Google Sign-In):**
   - Open [Firebase Console](https://console.firebase.google.com/) → **Authentication → Settings → Authorized domains**.
   - Add your Vercel domain (e.g., `your-project.vercel.app`) and any custom domain connected to the store.
2. **Lint & Deploy Firestore Rules:**
   ```bash
   npm run lint:rules
   firebase deploy --only firestore:rules
   ```
