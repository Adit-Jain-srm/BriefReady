import { clerkMiddleware } from "@clerk/nextjs/server";
import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import { projectsEnabled } from "@/server/projects/config";

const authenticate = clerkMiddleware();

export function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!projectsEnabled()) return NextResponse.next();
  return authenticate(request, event);
}

// No third-party authentication requests on the guest path.
export const config = {
  matcher: ["/app/projects/:path*", "/api/projects/:path*"],
};
