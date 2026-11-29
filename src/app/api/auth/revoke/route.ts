// POST /api/auth/revoke, logout

import { REFRESH_COOKIE_NAME, readCookie } from "@/lib/auth-cookie";
import { bffRevoke, bffRequest, bffResponse } from "@/lib/auth-bff";

// No dynamic export: cacheComponents rejects the route segment config

export async function POST(request: Request): Promise<Response> {
  const token = readCookie(request.headers.get("cookie"), REFRESH_COOKIE_NAME);
  return bffResponse(await bffRevoke({ ...bffRequest(request), token }));
}
