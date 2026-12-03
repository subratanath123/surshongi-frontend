import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

export function proxy(request: NextRequest) {
  return handleI18nRouting(request);
}

export const config = {
  matcher:
    "/((?!api|trpc|auth|health|uploads|community-data|community-activity|community-upload|community-search|community-feed|community-events|_next|_vercel|.*\\..*).*)",
};
