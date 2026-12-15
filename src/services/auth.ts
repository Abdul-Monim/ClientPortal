import { cookies } from "next/headers";
import {
  isDevTestModeEnabled,
  isSupabaseAuthConfigured,
} from "@/infrastructure/config/env";
import { DEV_FREELANCER_ACCOUNT } from "@/infrastructure/config/dev-accounts";
import { createSupabaseServerSessionClient } from "@/infrastructure/repositories/supabase-client";
import {
  FREELANCER_SESSION_COOKIE_NAME,
  getPortalCookieName,
  verifyFreelancerSessionToken,
  verifyPortalSessionToken,
  type PortalSessionPayload,
} from "@/infrastructure/security/session-cookie";

export interface AuthenticatedFreelancer {
  id: string;
  email: string;
  mode: "cloud" | "sandbox";
}

async function safeGetCookies() {
  try {
    return await cookies();
  } catch {
    return null;
  }
}

export async function getAuthenticatedFreelancer(): Promise<AuthenticatedFreelancer | null> {
  if (isSupabaseAuthConfigured() && process.env.NODE_ENV !== "test") {
    try {
      const supabase = await createSupabaseServerSessionClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        return {
          id: user.id,
          email: user.email ?? "",
          mode: "cloud",
        };
      }
    } catch {
      // Fall through to signed session token check
    }
  }

  const cookieStore = await safeGetCookies();
  const rawToken = cookieStore?.get(FREELANCER_SESSION_COOKIE_NAME)?.value;
  const payload = verifyFreelancerSessionToken(rawToken);
  if (!payload) {
    return null;
  }

  if (
    payload.userId === DEV_FREELANCER_ACCOUNT.id &&
    !isDevTestModeEnabled()
  ) {
    return null;
  }

  return {
    id: payload.userId,
    email: payload.email,
    mode: payload.mode,
  };
}

export async function getVerifiedClientPortalSession(
  projectId: string,
  passcodeVersion: number
): Promise<PortalSessionPayload | null> {
  const cookieStore = await safeGetCookies();
  const token = cookieStore?.get(getPortalCookieName(projectId))?.value;
  return verifyPortalSessionToken(token, projectId, passcodeVersion);
}
