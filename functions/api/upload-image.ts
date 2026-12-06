import {
  sanitizeUploadFolder,
  uploadImageToCloudinary,
  validateImagePayload,
  verifyStoreManager,
} from '../../src/shared/cloudflareCore';

interface CFEnv {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
}

export const onRequestPost = async (context: {
  request: Request;
  env: CFEnv;
}): Promise<Response> => {
  const authResult = await verifyStoreManager(context.request.headers.get('authorization'));
  if (!authResult.ok) {
    return Response.json({ error: authResult.message }, { status: authResult.status });
  }

  const reqUrl = new URL(context.request.url);
  const folder = sanitizeUploadFolder(reqUrl.searchParams.get('folder'));
  const fileName = reqUrl.searchParams.get('filename');

  const buffer = await context.request.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const imageCheck = validateImagePayload(bytes);
  if (!imageCheck.ok) {
    return Response.json({ error: imageCheck.message }, { status: 400 });
  }

  const cloudRes = await uploadImageToCloudinary({
    bytes,
    contentType: imageCheck.contentType,
    ext: imageCheck.ext,
    folder,
    fileName,
    config: {
      cloudName: context.env.CLOUDINARY_CLOUD_NAME,
      apiKey: context.env.CLOUDINARY_API_KEY,
      apiSecret: context.env.CLOUDINARY_API_SECRET,
    },
  });

  if (!cloudRes.ok) {
    return Response.json({ error: cloudRes.message }, { status: cloudRes.status });
  }

  return Response.json({
    url: cloudRes.url,
    key: cloudRes.key,
    storage: 'cloudinary',
  });
};
