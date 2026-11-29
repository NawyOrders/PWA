// POST /api/auth/otp/request, the BFF hop for step 1 of the login flow

import { bffRequest, bffRequestOtp, bffResponse } from "@/lib/auth-bff";

// No dynamic export and no caching: cacheComponents rejects the route segment config

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  return bffResponse(await bffRequestOtp({ ...bffRequest(request), body }));
}
