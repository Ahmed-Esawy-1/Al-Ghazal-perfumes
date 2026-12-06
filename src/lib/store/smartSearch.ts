const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

/**
 * Normalizes Arabic and Latin text for forgiving, diacritic-insensitive search:
 * - Removes tashkeel/diacritics and tatweel
 * - Unifies أ/إ/آ/ٱ -> ا, ة -> ه, ى -> ي, ؤ -> و, ئ -> ي
 * - Normalizes Arabic-Indic digits (٠-٩) to Western digits (0-9)
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[·،,.;:!؟?()\-_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripDefiniteArticle(word: string): string {
  if (word.length > 3 && word.startsWith('ال')) {
    return word.slice(2);
  }
  return word;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }

  return prev[n];
}

function isOrderedSubsequence(needle: string, haystackWord: string): boolean {
  if (needle.length < 3 || needle.length > haystackWord.length) return false;
  let ni = 0;
  for (let hi = 0; hi < haystackWord.length && ni < needle.length; hi++) {
    if (haystackWord[hi] === needle[ni]) {
      ni++;
    }
  }
  return ni === needle.length;
}

function scoreTokenAgainstText(token: string, normalizedFull: string, words: string[]): number {
  if (!token) return 1;

  if (normalizedFull.includes(token)) {
    return words.some((w) => w.startsWith(token)) ? 10 : 7;
  }

  const bareToken = stripDefiniteArticle(token);
  if (bareToken !== token && normalizedFull.includes(bareToken)) {
    return 6;
  }

  const maxEdits = token.length >= 6 ? 2 : token.length >= 3 ? 1 : 0;

  let bestScore = 0;
  for (const word of words) {
    const bareWord = stripDefiniteArticle(word);

    if (bareWord.startsWith(bareToken)) {
      bestScore = Math.max(bestScore, 6);
      continue;
    }

    if (isOrderedSubsequence(bareToken, word) || isOrderedSubsequence(bareToken, bareWord)) {
      bestScore = Math.max(bestScore, 4);
      continue;
    }

    if (maxEdits > 0) {
      if (Math.abs(word.length - token.length) <= maxEdits) {
        const dist = levenshteinDistance(token, word);
        if (dist <= maxEdits) {
          bestScore = Math.max(bestScore, 5 - dist);
          continue;
        }
      }
      if (Math.abs(bareWord.length - bareToken.length) <= maxEdits) {
        const dist = levenshteinDistance(bareToken, bareWord);
        if (dist <= maxEdits) {
          bestScore = Math.max(bestScore, 5 - dist);
        }
      }
    }
  }

  return bestScore;
}

/**
 * Returns a relevance score (> 0 if matched, 0 if no match).
 * Matches multi-word queries across all fields even with missing letters,
 * Alef/Teh-Marbuta/Yeh variations, definite article "ال", or minor typos.
 */
export function smartSearchScore(query: string, fields: Array<string | undefined | null>): number {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return 1;

  const combinedText = normalizeSearchText(fields.filter(Boolean).join(' '));
  if (!combinedText) return 0;

  const words = combinedText.split(' ').filter(Boolean);
  const queryTokens = normalizedQuery.split(' ').filter(Boolean);

  let totalScore = 0;
  for (const token of queryTokens) {
    const tokenScore = scoreTokenAgainstText(token, combinedText, words);
    if (tokenScore === 0) {
      return 0;
    }
    totalScore += tokenScore;
  }

  const primaryField = normalizeSearchText(fields[0] || '');
  if (primaryField.includes(normalizedQuery)) {
    totalScore += 15;
  }

  return totalScore;
}

export function matchesSmartSearch(
  query: string,
  fields: Array<string | undefined | null>
): boolean {
  return smartSearchScore(query, fields) > 0;
}
