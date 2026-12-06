import { isCloudinaryConfigured } from '../../src/shared/cloudflareCore';

interface CFEnv {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
}

export const onRequestGet = async (context: { env: CFEnv }): Promise<Response> => {
  const cloudinaryConfigured = isCloudinaryConfigured({
    cloudName: context.env.CLOUDINARY_CLOUD_NAME,
    apiKey: context.env.CLOUDINARY_API_KEY,
    apiSecret: context.env.CLOUDINARY_API_SECRET,
  });

  return Response.json(
    {
      configured: cloudinaryConfigured,
      provider: cloudinaryConfigured ? 'cloudinary' : 'inline',
      cloudinaryConfigured,
      edgeCacheEnabled: true,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
};
