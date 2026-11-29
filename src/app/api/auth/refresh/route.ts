// POST /api/auth/refresh, rotation, done where the token actually lives

import { REFRESH_COOKIE_NAME, readCookie } from "@/lib/auth-cookie";
import { bffRefresh, bffRequest, bffResponse } from "@/lib/auth-bff";

// No dynamic export: cacheComponents rejects the route segment config

export async function POST(request: Request): Promise<Response> {
  const token = readCookie(request.headers.get("cookie"), REFRESH_COOKIE_NAME);
  return bffResponse(await bffRefresh({ ...bffRequest(request), token }));
}
