// GET /api/chatbot, the signed-in customer's assistant history

import { bffChatbotHistory } from "@/lib/chatbot-bff";
import { bffResponse } from "@/lib/auth-bff";

// No dynamic export: cacheComponents rejects the route segment config

export async function GET(request: Request): Promise<Response> {
  return bffResponse(await bffChatbotHistory(request));
}
