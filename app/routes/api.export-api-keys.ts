import type { LoaderFunction } from '@remix-run/cloudflare';
import { getApiKeysFromCookie } from '~/lib/api/cookies';
import { requireAuth } from '~/lib/auth.server';

/**
 * API Keys endpoint - returns ONLY the user's own cookie-based keys
 * Never exposes server-side environment keys
 */
export const loader: LoaderFunction = async ({ context, request }) => {
  // Require authentication
  await requireAuth(request, context);

  // Only return keys from the user's own cookie - never server env
  const cookieHeader = request.headers.get('Cookie');
  const apiKeysFromCookie = getApiKeysFromCookie(cookieHeader);

  return Response.json(apiKeysFromCookie);
};
