# El Ghazal Perfumes — Storefront & Admin Dashboard

An Arabic-first (RTL) e-commerce storefront for authentic perfumes in Egypt with direct WhatsApp ordering, an Owner/Admin management dashboard, edge SEO powered by Cloudflare Pages Functions, and Firebase (Firestore + Authentication).

---

## Key Features

- **Fast RTL Storefront:** Separate sections for discounted perfumes (before/after pricing) and the full catalog, category filtering, instant search, shopping cart drawer with governorate-based shipping calculation, and one-click WhatsApp checkout & consultation.
- **Customer Reviews & FAQ:** Horizontal customer reviews carousel with verified review submission and an expandable FAQ section.
- **Admin Dashboard (`/dashboard`):** Manage perfumes, sizes/variants, pricing, categories, promotional offers, shipping rates by governorate, customer reviews, FAQs, brand/contact settings, SEO metadata, and admin role management.
- **Security & Role-Based Access Control:**
  - Bootstrapped Store Owner: `aesawy995@gmail.com` (requires a verified email, such as signing in with Google).
  - Protected by hardened `firestore.rules` and server-side Firebase ID token verification on edge endpoints.
- **Edge SEO & Indexing:** Dynamic `/robots.txt`, `/sitemap.xml`, OpenGraph/Twitter tags, and Schema.org JSON-LD (`Store` + `FAQPage`) injected via Cloudflare Pages Functions, with automatic `noindex, nofollow` on `/dashboard`, `/auth`, and `/login`.

---

## Project Structure

```text
├── src/
│   ├── components/
│   │   ├── dashboard/     # Modular admin dashboard tabs
│   │   ├── shared/        # Brand mark, navbar, auth page, error boundary, SEO sync
│   │   └── storefront/    # Storefront sections, product cards, cart drawer, consultation form
│   ├── data/              # Default storefront catalog & settings
│   ├── lib/
│   │   ├── firebase/      # Firebase initialization, Firestore API, and local cache
│   │   ├── media/         # Client-side WebP compression and Cloudinary upload helpers
│   │   ├── store/         # Cart persistence, WhatsApp message builders, perfume helpers
│   │   └── utils/         # Lazy-loading utilities
│   └── shared/            # Shared Cloudflare edge/server logic (JWT verification, REST, Cloudinary)
├── functions/             # Cloudflare Pages Functions (_middleware, robots.txt, sitemap.xml, api/*)
├── public/                # Static assets and _redirects for SPA routing
├── server.ts              # Local development server (Express + Vite)
├── firestore.rules        # Firestore security rules
├── firebase.json          # Firebase CLI configuration
├── .firebaserc            # Default Firebase project alias
└── wrangler.toml          # Cloudflare Pages build output configuration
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

## 2. Pushing to GitHub

`.gitignore` is already configured to exclude `node_modules/`, `dist/`, secret env files (`.env`, `.dev.vars`), `.wrangler/`, `.firebase/`, `.aistudio/`, and service-account keys.

```bash
git init
git add .
git commit -m "Initial commit: El Ghazal storefront"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

---

## 3. Deploying to Cloudflare Pages

1. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Select your GitHub repository and configure the build settings:
   - **Framework preset:** `Vite` (or `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - The `functions/` directory is automatically deployed as **Cloudflare Pages Functions** to serve `/api/*`, `/sitemap.xml`, `/robots.txt`, and `_middleware.ts`.
3. Add the following environment variables under **Settings → Environment variables** (for both Production and Preview) to enable Cloudinary image uploads:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
4. Save and trigger a **Retry deployment**.

> **Security Note:** Never prefix `CLOUDINARY_*` keys with `VITE_`. They must remain server-side secrets only.

---

## 4. Firebase Project & Security Rules

The repository is currently linked via `firebase-applet-config.json`, `.firebaserc`, and `firebase.json`:
- **Project ID:** `gen-lang-client-0710091961`
- **Firestore Database ID:** `ai-studio-b26cf013-297d-44b9-999b-dd3972fa0f1a`

### After Deploying to Cloudflare (or Moving to Your Own Firebase Project)

1. **Authorize Your Cloudflare Domain (Required for Google Sign-In):**
   - Open [Firebase Console](https://console.firebase.google.com/) → **Authentication → Settings → Authorized domains**.
   - Add your Cloudflare Pages domain (e.g., `your-project.pages.dev`) and any custom domain connected to the store.

2. **Create an Independent Firebase Project (Optional — to host under your own Google account):**
   - Create a new project in Firebase Console using `aesawy995@gmail.com`.
   - Enable **Cloud Firestore** and register a **Web App** to copy its `firebaseConfig`.
   - Enable **Authentication → Sign-in method → Google** (and optionally Email/Password).
   - Update `firebase-applet-config.json` with your new Web App config (set `firestoreDatabaseId` to `(default)` if using the default Firestore database).
   - Update `FIREBASE_PROJECT_ID` and `FIREBASE_DATABASE_ID` in `src/shared/cloudflareCore.ts`.
   - Update `.firebaserc` and `firebase.json` with your new project and database IDs.

3. **Deploy Firestore Security Rules:**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules
   ```

4. **Lint Security Rules Before Deploying:**
   ```bash
   npx eslint firestore.rules
   ```
