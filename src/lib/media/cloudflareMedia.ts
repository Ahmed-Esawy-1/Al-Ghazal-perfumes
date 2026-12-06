export type MediaFolder = 'perfumes' | 'offers' | 'logos';
export type CloudStorageProvider = 'cloudinary' | 'inline';

export interface StorageStatusResponse {
  configured?: boolean;
  provider?: CloudStorageProvider;
  cloudinaryConfigured?: boolean;
  edgeCacheEnabled: boolean;
}

export async function fetchStorageStatus(): Promise<StorageStatusResponse> {
  try {
    const res = await fetch('/api/storage-status', { cache: 'no-store' });
    if (!res.ok) {
      return {
        configured: false,
        provider: 'inline',
        cloudinaryConfigured: false,
        edgeCacheEnabled: false,
      };
    }
    return (await res.json()) as StorageStatusResponse;
  } catch {
    return {
      configured: false,
      provider: 'inline',
      cloudinaryConfigured: false,
      edgeCacheEnabled: false,
    };
  }
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);base64/i.exec(header || '');
  const mime = mimeMatch?.[1] || 'image/webp';
  const binary = atob(base64 || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function uploadCompressedImageToCloud(
  compressedDataUrl: string,
  folder: MediaFolder,
  idToken: string,
  fileName?: string
): Promise<
  | { uploaded: true; url: string; storage: 'cloudinary' }
  | { uploaded: false; status: number }
> {
  try {
    const blob = dataUrlToBlob(compressedDataUrl);
    const params = new URLSearchParams({ folder });
    if (fileName) {
      params.set('filename', fileName);
    }

    const res = await fetch(`/api/upload-image?${params.toString()}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': blob.type || 'image/webp',
      },
      body: blob,
    });

    if (!res.ok) {
      return { uploaded: false, status: res.status };
    }

    const payload = (await res.json()) as {
      url?: string;
    };
    if (!payload.url) {
      return { uploaded: false, status: 502 };
    }

    return {
      uploaded: true,
      url: payload.url,
      storage: 'cloudinary',
    };
  } catch {
    return { uploaded: false, status: 0 };
  }
}

export async function uploadCompressedWithFallback(
  compressedDataUrl: string,
  folder: MediaFolder,
  idToken: string | null | undefined,
  fileName: string
): Promise<{ imageUrl: string; storageProvider: CloudStorageProvider }> {
  if (idToken) {
    const result = await uploadCompressedImageToCloud(
      compressedDataUrl,
      folder,
      idToken,
      fileName
    );
    if (result.uploaded) {
      return { imageUrl: result.url, storageProvider: result.storage };
    }
  }
  return { imageUrl: compressedDataUrl, storageProvider: 'inline' };
}

export async function purgeEdgeStorefrontCache(idToken?: string | null): Promise<void> {
  if (!idToken) return;
  try {
    await fetch('/api/cache-purge', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
  } catch {
    // Ignore silently when running offline or without edge function
  }
}
