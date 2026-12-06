export const FIREBASE_PROJECT_ID = "al-ghazal-perfumes";
export const FIREBASE_DATABASE_ID = "(default)";
export const BOOTSTRAPPED_OWNER_EMAIL = "aesawy995@gmail.com";

const GOOGLE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB after client WebP compression

export type UploadFolder = "perfumes" | "offers" | "logos";

export interface CloudinaryConfig {
  cloudName?: string;
  apiKey?: string;
  apiSecret?: string;
}

interface JwkCacheEntry {
  expiresAt: number;
  keys: Array<JsonWebKey & { kid?: string }>;
}

let cachedJwks: JwkCacheEntry | null = null;

function decodeBase64Url(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = decodeBase64Url(segment);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function fetchGoogleJwks(): Promise<
  Array<JsonWebKey & { kid?: string }>
> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }

  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) {
    throw new Error("Failed to fetch Firebase public JWKS.");
  }

  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch
    ? Math.min(3600, Math.max(60, Number(maxAgeMatch[1])))
    : 300;
  const payload = (await res.json()) as {
    keys?: Array<JsonWebKey & { kid?: string }>;
  };
  const keys = Array.isArray(payload.keys) ? payload.keys : [];
  cachedJwks = { keys, expiresAt: now + maxAgeSec * 1000 };
  return keys;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

export async function verifyFirebaseIdToken(
  token: string,
): Promise<VerifiedFirebaseUser | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    exp?: number;
    iat?: number;
    auth_time?: number;
  }>(parts[1]);

  if (!header || !claims || header.alg !== "RS256" || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    claims.aud !== FIREBASE_PROJECT_ID ||
    claims.iss !== expectedIssuer ||
    typeof claims.sub !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub) ||
    typeof claims.exp !== "number" ||
    claims.exp <= nowSec ||
    typeof claims.iat !== "number" ||
    claims.iat > nowSec + 60
  ) {
    return null;
  }

  const keys = await fetchGoogleJwks();
  const matchingKey = keys.find((k) => k.kid === header.kid);
  if (!matchingKey) return null;

  try {
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      matchingKey,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = decodeBase64Url(parts[2]);
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      signature as BufferSource,
      signingInput,
    );
    if (!valid) return null;

    return {
      uid: claims.sub,
      email: typeof claims.email === "string" ? claims.email : "",
      emailVerified: claims.email_verified === true,
      idToken: token,
    };
  } catch {
    return null;
  }
}

export async function verifyStoreManager(
  authHeader: string | null | undefined,
): Promise<
  | { ok: true; uid: string; role: "owner" | "admin" }
  | { ok: false; status: number; message: string }
> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      status: 401,
      message: "مطلوب تسجيل الدخول لإجراء هذه العملية.",
    };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return { ok: false, status: 401, message: "رمز التحقق غير صالح." };
  }

  const verified = await verifyFirebaseIdToken(token);
  if (!verified) {
    return {
      ok: false,
      status: 401,
      message: "انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.",
    };
  }

  if (
    verified.email.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase() &&
    verified.emailVerified
  ) {
    return { ok: true, uid: verified.uid, role: "owner" };
  }

  // Verify admin membership via Firestore REST using the caller's own ID token (enforced by firestore.rules)
  try {
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIREBASE_DATABASE_ID}/documents/admins/${encodeURIComponent(verified.uid)}`;
    const adminRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (adminRes.ok) {
      const adminDoc = (await adminRes.json()) as {
        fields?: { role?: { stringValue?: string } };
      };
      if (adminDoc.fields?.role?.stringValue === "admin") {
        return { ok: true, uid: verified.uid, role: "admin" };
      }
    }
  } catch {
    // Fall through to 403
  }

  return {
    ok: false,
    status: 403,
    message: "ليس لديك صلاحية الإدارة للقيام بهذه العملية.",
  };
}

export function sanitizeUploadFolder(
  raw: string | null | undefined,
): UploadFolder {
  if (raw === "offers") return "offers";
  if (raw === "logos") return "logos";
  return "perfumes";
}

export function validateImagePayload(
  bytes: Uint8Array,
):
  | {
      ok: true;
      contentType: "image/webp" | "image/jpeg" | "image/png";
      ext: "webp" | "jpg" | "png";
    }
  | { ok: false; message: string } {
  if (bytes.byteLength === 0) {
    return { ok: false, message: "ملف الصورة فارغ." };
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      message: "حجم الصورة يتجاوز الحد الأقصى المسموح (2 ميجابايت).",
    };
  }

  // Check RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, contentType: "image/webp", ext: "webp" };
  }

  // Check JPEG FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { ok: true, contentType: "image/jpeg", ext: "jpg" };
  }

  // Check PNG 89 50 4E 47
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { ok: true, contentType: "image/png", ext: "png" };
  }

  return {
    ok: false,
    message: "صيغة الصورة غير مدعومة. يرجى استخدام WebP أو JPG أو PNG.",
  };
}

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha1Hex(data: string): Promise<string> {
  const buf = new TextEncoder().encode(data);
  const hash = await crypto.subtle.digest("SHA-1", buf);
  return toHex(hash);
}

export function sanitizeUploadPublicIdBase(rawName?: string | null): string {
  const withoutExt = (rawName || "")
    .trim()
    .replace(/\.[^/.]+$/, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 72);

  if (!withoutExt) {
    return `elghazal-${Date.now()}`;
  }

  // Ensure a unique timestamp suffix is always attached
  if (/-\d{10,}$/.test(withoutExt)) {
    return withoutExt;
  }

  return `${withoutExt}-${Date.now()}`;
}

export function isCloudinaryConfigured(config: CloudinaryConfig): boolean {
  return Boolean(
    config.cloudName?.trim() &&
    config.apiKey?.trim() &&
    config.apiSecret?.trim(),
  );
}

export async function uploadImageToCloudinary(params: {
  bytes: Uint8Array;
  contentType: string;
  ext: string;
  folder: UploadFolder;
  fileName?: string | null;
  config: CloudinaryConfig;
}): Promise<
  | { ok: true; url: string; key: string }
  | { ok: false; status: number; message: string }
> {
  const { bytes, contentType, ext, folder, fileName, config } = params;
  const cloudName = config.cloudName?.trim();
  const apiKey = config.apiKey?.trim();
  const apiSecret = config.apiSecret?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return {
      ok: false,
      status: 503,
      message: "مفاتيح Cloudinary غير مضافة بعد في إعدادات الخادم.",
    };
  }

  if (!/^[a-z0-9_-]{2,64}$/i.test(cloudName)) {
    return {
      ok: false,
      status: 500,
      message: "اسم سحابة Cloudinary (CLOUD_NAME) غير صالح.",
    };
  }

  const targetFolder = `elghazal/${folder}`;
  const publicId = sanitizeUploadPublicIdBase(fileName);
  const timestamp = String(Math.floor(Date.now() / 1000));
  // Cloudinary signature requires alphabetical parameter ordering: folder, public_id, timestamp
  const signaturePayload = `folder=${targetFolder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = await sha1Hex(signaturePayload);

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([bytes as unknown as BlobPart], { type: contentType }),
    `${publicId}.${ext}`,
  );
  formData.append("api_key", apiKey);
  formData.append("timestamp", timestamp);
  formData.append("folder", targetFolder);
  formData.append("public_id", publicId);
  formData.append("signature", signature);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!uploadRes.ok) {
    return {
      ok: false,
      status: 502,
      message: "تعذر رفع الصورة إلى Cloudinary، يرجى مراجعة مفاتيح الربط.",
    };
  }

  const data = (await uploadRes.json()) as {
    secure_url?: string;
    public_id?: string;
  };

  if (!data.secure_url || !data.secure_url.startsWith("https://")) {
    return {
      ok: false,
      status: 502,
      message: "استجابة غير متوقعة من Cloudinary.",
    };
  }

  return {
    ok: true,
    url: data.secure_url,
    key: data.public_id || `${targetFolder}/${publicId}`,
  };
}

// ============================================================================
// Public Storefront REST Bundle Builder (Used by Cloudflare Edge Cache)
// ============================================================================

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

interface FirestoreRestDoc {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ("stringValue" in val) return val.stringValue ?? "";
  if ("integerValue" in val) return Number(val.integerValue ?? 0);
  if ("doubleValue" in val) return Number(val.doubleValue ?? 0);
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue?.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ("mapValue" in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(doc: FirestoreRestDoc): {
  id: string;
  data: Record<string, unknown>;
} {
  const name = doc.name || "";
  const id = name.split("/").pop() || "";
  const data: Record<string, unknown> = {};
  const fields = doc.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, data };
}

async function runFirestoreQuery(
  structuredQuery: Record<string, unknown>,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIREBASE_DATABASE_ID}/documents:runQuery`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery }),
  });
  if (!res.ok) {
    const errText = await res.text();
    const error = new Error(errText);
    (error as { status?: number }).status = res.status;
    throw error;
  }
  const rows = (await res.json()) as Array<{ document?: FirestoreRestDoc }>;
  return rows
    .filter((row): row is { document: FirestoreRestDoc } =>
      Boolean(row.document?.name),
    )
    .map((row) => decodeFirestoreDoc(row.document));
}

async function getFirestoreDocRest(
  collectionPath: string,
  docId: string,
): Promise<{ id: string; data: Record<string, unknown> } | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIREBASE_DATABASE_ID}/documents/${collectionPath}/${encodeURIComponent(docId)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const doc = (await res.json()) as FirestoreRestDoc;
  if (!doc.name) return null;
  return decodeFirestoreDoc(doc);
}

function mapPerfumeRest(id: string, data: Record<string, unknown>) {
  const rawVariants = Array.isArray(data.variants) ? data.variants : [];
  const variants = rawVariants
    .slice(0, 8)
    .map((v) => {
      if (!v || typeof v !== "object") return null;
      const obj = v as Record<string, unknown>;
      const label = String(obj.label || "")
        .trim()
        .slice(0, 40);
      const price = Number(obj.price || 0);
      if (!label || !Number.isFinite(price) || price <= 0) return null;
      const orig =
        obj.originalPrice != null && Number(obj.originalPrice) > 0
          ? Math.min(1000000, Number(obj.originalPrice))
          : null;
      return {
        label,
        price: Math.min(1000000, price),
        originalPrice: orig,
        inStock: obj.inStock !== false,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const price = Number(data.price || 0);
  const originalPrice =
    data.originalPrice != null ? Number(data.originalPrice) : null;
  const computedDiscount =
    (originalPrice != null && originalPrice > price) ||
    variants.some((v) => v.originalPrice != null && v.originalPrice > v.price);

  return {
    id,
    name: String(data.name || ""),
    category: String(data.category || "شرقي"),
    size: String(data.size || "100 مل"),
    concentration: String(data.concentration || "أو دو بارفان"),
    price,
    originalPrice,
    hasDiscount:
      typeof data.hasDiscount === "boolean"
        ? data.hasDiscount
        : computedDiscount,
    variants: variants.length > 0 ? variants : undefined,
    description: String(data.description || ""),
    notes: String(data.notes || ""),
    imageUrl: String(data.imageUrl || ""),
    isFeatured: Boolean(data.isFeatured),
    isOffer: Boolean(data.isOffer),
    inStock: data.inStock !== false,
    sortOrder: Number(data.sortOrder || 0),
  };
}

async function queryPerfumesPageRest(hasDiscount: boolean, pageSize = 5) {
  try {
    const rows = await runFirestoreQuery({
      from: [{ collectionId: "perfumes" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "hasDiscount" },
          op: "EQUAL",
          value: { booleanValue: hasDiscount },
        },
      },
      orderBy: [{ field: { fieldPath: "sortOrder" }, direction: "ASCENDING" }],
      limit: pageSize,
    });
    const perfumes = rows.map((r) => mapPerfumeRest(r.id, r.data));
    return {
      perfumes,
      lastId: rows[rows.length - 1]?.id ?? null,
      hasMore: rows.length === pageSize,
    };
  } catch {
    const fallbackRows = await runFirestoreQuery({
      from: [{ collectionId: "perfumes" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "hasDiscount" },
          op: "EQUAL",
          value: { booleanValue: hasDiscount },
        },
      },
      limit: pageSize,
    });
    const perfumes = fallbackRows
      .map((r) => mapPerfumeRest(r.id, r.data))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return {
      perfumes,
      lastId: fallbackRows[fallbackRows.length - 1]?.id ?? null,
      hasMore: fallbackRows.length === pageSize,
    };
  }
}

async function queryApprovedReviewsRest(pageSize = 5) {
  const mapRev = (id: string, data: Record<string, unknown>) => ({
    id,
    authorName: String(data.authorName || ""),
    city: String(data.city || ""),
    perfumeName: data.perfumeName ? String(data.perfumeName) : "",
    rating: Math.max(1, Math.min(5, Number(data.rating || 5))),
    comment: String(data.comment || ""),
    isApproved: Boolean(data.isApproved),
    userId: String(data.userId || ""),
  });

  try {
    const rows = await runFirestoreQuery({
      from: [{ collectionId: "reviews" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "isApproved" },
          op: "EQUAL",
          value: { booleanValue: true },
        },
      },
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
      limit: pageSize,
    });
    return {
      reviews: rows.map((r) => mapRev(r.id, r.data)),
      lastReviewId: rows[rows.length - 1]?.id ?? null,
      hasMore: rows.length === pageSize,
    };
  } catch {
    const fallbackRows = await runFirestoreQuery({
      from: [{ collectionId: "reviews" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "isApproved" },
          op: "EQUAL",
          value: { booleanValue: true },
        },
      },
      limit: pageSize,
    });
    return {
      reviews: fallbackRows.map((r) => mapRev(r.id, r.data)),
      lastReviewId: fallbackRows[fallbackRows.length - 1]?.id ?? null,
      hasMore: fallbackRows.length === pageSize,
    };
  }
}

export async function fetchStorefrontBundleViaRest() {
  const [
    discountsPage,
    regularPage,
    categoriesRows,
    offersRows,
    shippingRows,
    reviewsPage,
    faqsRows,
    settingsDoc,
  ] = await Promise.all([
    queryPerfumesPageRest(true, 5),
    queryPerfumesPageRest(false, 5),
    runFirestoreQuery({
      from: [{ collectionId: "categories" }],
      orderBy: [{ field: { fieldPath: "sortOrder" }, direction: "ASCENDING" }],
    }),
    runFirestoreQuery({ from: [{ collectionId: "offers" }] }),
    runFirestoreQuery({
      from: [{ collectionId: "shippingRates" }],
      orderBy: [{ field: { fieldPath: "sortOrder" }, direction: "ASCENDING" }],
    }),
    queryApprovedReviewsRest(5),
    runFirestoreQuery({
      from: [{ collectionId: "faqs" }],
      orderBy: [{ field: { fieldPath: "sortOrder" }, direction: "ASCENDING" }],
    }),
    getFirestoreDocRest("settings", "main"),
  ]);

  let discountedPerfumes = discountsPage.perfumes;
  let hasMoreDiscounts = discountsPage.hasMore;
  let lastDiscountId: string | null = discountsPage.lastId;

  let regularPerfumes = regularPage.perfumes;
  let hasMoreRegularPerfumes = regularPage.hasMore;
  let lastRegularPerfumeId: string | null = regularPage.lastId;

  if (discountedPerfumes.length === 0 && regularPerfumes.length === 0) {
    const legacyRows = await runFirestoreQuery({
      from: [{ collectionId: "perfumes" }],
      orderBy: [{ field: { fieldPath: "sortOrder" }, direction: "ASCENDING" }],
      limit: 12,
    });
    if (legacyRows.length > 0) {
      const mapped = legacyRows.map((r) => mapPerfumeRest(r.id, r.data));
      discountedPerfumes = mapped.filter((p) => p.hasDiscount).slice(0, 5);
      regularPerfumes = mapped.filter((p) => !p.hasDiscount).slice(0, 5);
      hasMoreDiscounts = false;
      hasMoreRegularPerfumes = false;
      lastDiscountId = null;
      lastRegularPerfumeId = null;
    }
  }

  let settings: Record<string, unknown> | null = null;
  if (settingsDoc) {
    const d = settingsDoc.data;
    const rawHeroIds = Array.isArray(d.heroPerfumeIds)
      ? d.heroPerfumeIds
          .map((id) =>
            String(id)
              .replace(/[^a-zA-Z0-9_-]/g, "-")
              .slice(0, 120),
          )
          .filter(Boolean)
          .slice(0, 12)
      : undefined;

    const rawWhatsapp = String(d.whatsappNumber || "").trim();
    const rawPhone = String(d.phoneDisplay || "").trim();
    const rawEmail = String(d.email || "").trim();

    settings = {
      brandName: String(d.brandName || "El Ghazal"),
      logoUrl: d.logoUrl ? String(d.logoUrl) : "",
      heroTitle: String(d.heroTitle || ""),
      heroSubtitle: String(d.heroSubtitle || ""),
      heroImageUrl: String(d.heroImageUrl || ""),
      ...(rawHeroIds !== undefined ? { heroPerfumeIds: rawHeroIds } : {}),
      whatsappNumber:
        !rawWhatsapp || rawWhatsapp === "201000000000"
          ? "201014283876"
          : rawWhatsapp,
      phoneDisplay:
        !rawPhone || rawPhone === "0100 000 0000" ? "01014283876" : rawPhone,
      email:
        !rawEmail ||
        rawEmail === "contact@elghazal-perfumes.com" ||
        rawEmail === "aesawey995@gmail.com"
          ? "aesawy995@gmail.com"
          : rawEmail,
      address: String(d.address || ""),
      workingHours: String(d.workingHours || ""),
      instagramUrl: d.instagramUrl ? String(d.instagramUrl) : "",
      facebookUrl: d.facebookUrl ? String(d.facebookUrl) : "",
      seoTitle: String(d.seoTitle || ""),
      seoDescription: String(d.seoDescription || ""),
      seoKeywords: d.seoKeywords ? String(d.seoKeywords) : "",
      googleVerificationCode: d.googleVerificationCode
        ? String(d.googleVerificationCode)
        : "",
    };
  }

  const initialById = new Map<string, ReturnType<typeof mapPerfumeRest>>();
  [...discountedPerfumes, ...regularPerfumes].forEach((p) =>
    initialById.set(p.id, p),
  );

  const targetHeroIds = Array.isArray(settings?.heroPerfumeIds)
    ? (settings!.heroPerfumeIds as string[])
    : [];
  const missingHeroIds = targetHeroIds
    .filter((id) => !initialById.has(id))
    .slice(0, 12);

  if (missingHeroIds.length > 0) {
    const fetchedDocs = await Promise.all(
      missingHeroIds.map((id) =>
        getFirestoreDocRest("perfumes", id).catch(() => null),
      ),
    );
    fetchedDocs.forEach((doc) => {
      if (doc) {
        const mapped = mapPerfumeRest(doc.id, doc.data);
        initialById.set(mapped.id, mapped);
      }
    });
  }

  const heroPerfumes = targetHeroIds
    .map((id) => initialById.get(id))
    .filter((p): p is ReturnType<typeof mapPerfumeRest> => Boolean(p));

  return {
    perfumes: Array.from(initialById.values()),
    discountedPerfumes,
    hasMoreDiscounts,
    lastDiscountId,
    regularPerfumes,
    hasMoreRegularPerfumes,
    lastRegularPerfumeId,
    heroPerfumes,
    categories: categoriesRows.map((r) => ({
      id: r.id,
      name: String(r.data.name || ""),
      sortOrder: Number(r.data.sortOrder || 0),
    })),
    offers: offersRows.map((r) => ({
      id: r.id,
      title: String(r.data.title || ""),
      subtitle: String(r.data.subtitle || ""),
      discountLabel: String(r.data.discountLabel || ""),
      description: String(r.data.description || ""),
      whatsappMessage: String(r.data.whatsappMessage || ""),
      imageUrl: String(r.data.imageUrl || ""),
      isActive: r.data.isActive !== false,
    })),
    shippingRates: shippingRows.map((r) => ({
      id: r.id,
      governorate: String(r.data.governorate || ""),
      price: Number(r.data.price ?? 0),
      estimatedDays: String(r.data.estimatedDays || "خلال 48 ساعة"),
      isActive: r.data.isActive !== false,
      sortOrder: Number(r.data.sortOrder || 0),
    })),
    reviews: reviewsPage.reviews,
    hasMoreReviews: reviewsPage.hasMore,
    lastReviewId: reviewsPage.lastReviewId,
    faqs: faqsRows.map((r) => ({
      id: r.id,
      question: String(r.data.question || ""),
      answer: String(r.data.answer || ""),
      sortOrder: Number(r.data.sortOrder || 0),
      isActive: r.data.isActive !== false,
    })),
    settings,
  };
}
