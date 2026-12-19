export type MediaFolder = 'perfumes' | 'offers' | 'logos';
export type MediaStorageProvider = 'inline';

/**
 * Prepares a client-compressed WebP data URL for storage.
 * Keeps uploads self-contained without requiring Cloudflare edge workers.
 */
export async function saveCompressedImage(
  compressedDataUrl: string,
  _folder: MediaFolder,
  _fileName?: string
): Promise<{ imageUrl: string; storageProvider: MediaStorageProvider }> {
  return { imageUrl: compressedDataUrl, storageProvider: 'inline' };
}
