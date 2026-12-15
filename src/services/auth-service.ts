import { randomUUID, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import {
  isDevTestModeEnabled,
  isSupabaseAuthConfigured,
} from "@/infrastructure/config/env";
import { DEV_FREELANCER_ACCOUNT } from "@/infrastructure/config/dev-accounts";
import { getPortalRepository } from "@/infrastructure/repositories";
import { SandboxPortalRepository } from "@/infrastructure/repositories/sandbox-repository";
import { createSupabaseServerSessionClient } from "@/infrastructure/repositories/supabase-client";
import { hashPasscode, verifyPasscode } from "@/infrastructure/security/passcode";
import {
  createFreelancerSessionToken,
  FREELANCER_SESSION_COOKIE_NAME,
  verifyFreelancerSessionToken,
} from "@/infrastructure/security/session-cookie";

export interface FreelancerSession {
  id: string;
  email: string;
  studioName: string;
  studioSlug: string;
  mode: "cloud" | "sandbox";
}

export interface AuthActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  user?: FreelancerSession;
  requiresEmailConfirmation?: boolean;
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

async function safeGetCookies() {
  try {
    return await cookies();
  } catch {
    return null;
  }
}

function timingSafePasswordEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function setSignedFreelancerCookie(session: FreelancerSession): Promise<void> {
  const token = createFreelancerSessionToken({
    userId: session.id,
    email: session.email,
    studioName: session.studioName,
    studioSlug: session.studioSlug,
    mode: session.mode,
  });
  const cookieStore = await safeGetCookies();
  cookieStore?.set(FREELANCER_SESSION_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}

/**
 * Sign in a freelancer via Supabase Auth (daily users) or the single
 * password-verified dev testing account / registered local sandbox accounts.
 */
export async function loginFreelancer(input: {
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  // 1. Single dedicated Dev Testing Account (strictly gated & password-verified)
  if (email === DEV_FREELANCER_ACCOUNT.email) {
    if (!isDevTestModeEnabled()) {
      return {
        ok: false,
        error: "Dev testing account is disabled in this environment.",
      };
    }

    if (!timingSafePasswordEquals(password, DEV_FREELANCER_ACCOUNT.password)) {
      return {
        ok: false,
        error: "Invalid dev testing account credentials.",
      };
    }

    const session: FreelancerSession = {
      id: DEV_FREELANCER_ACCOUNT.id,
      email: DEV_FREELANCER_ACCOUNT.email,
      studioName: DEV_FREELANCER_ACCOUNT.studioName,
      studioSlug: DEV_FREELANCER_ACCOUNT.studioSlug,
      mode: "sandbox",
    };
    await setSignedFreelancerCookie(session);
    return {
      ok: true,
      message: "Dev testing studio session initialized.",
      user: session,
    };
  }

  // 2. Daily users authenticate via Supabase Auth when configured (never falls back on wrong password)
  if (isSupabaseAuthConfigured() && process.env.NODE_ENV !== "test") {
    try {
      const supabase = await createSupabaseServerSessionClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.user) {
        return {
          ok: false,
          error: error?.message || "Invalid email or studio password.",
        };
      }

      let studioName =
        (data.user.user_metadata?.studio_name as string) || "My Studio";
      let studioSlug =
        (data.user.user_metadata?.studio_slug as string) || toSlug(studioName);

      try {
        const { data: studio } = await supabase
          .from("studios")
          .select("id, slug, studio_name")
          .eq("owner_user_id", data.user.id)
          .maybeSingle();

        if (studio) {
          studioName = studio.studio_name;
          studioSlug = studio.slug;
        }
      } catch {
        // Fallback to user_metadata studio details
      }

      const session: FreelancerSession = {
        id: data.user.id,
        email: data.user.email ?? email,
        studioName,
        studioSlug,
        mode: "cloud",
      };
      await setSignedFreelancerCookie(session);

      return {
        ok: true,
        message: "Studio sign-in successful via Supabase Auth.",
        user: session,
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Authentication service error.",
      };
    }
  }

  // 3. Local repository fallback ONLY for verified registered sandbox users (never auto-grants unknown emails)
  const repo = getPortalRepository();
  if (repo instanceof SandboxPortalRepository) {
    const account = repo.findLocalAccountByEmail(email);
    if (!account) {
      return {
        ok: false,
        error: "No studio found for this email. Create a studio account to begin.",
      };
    }
    const passwordMatches = verifyPasscode(
      password,
      account.passwordHash,
      account.passwordSalt
    );
    if (!passwordMatches) {
      return {
        ok: false,
        error: "Invalid email or studio password.",
      };
    }

    const studio = await repo.getStudioForOwner(account.userId);
    const session: FreelancerSession = {
      id: account.userId,
      email: account.email,
      studioName: studio.studioName,
      studioSlug: studio.slug,
      mode: "sandbox",
    };
    await setSignedFreelancerCookie(session);
    return {
      ok: true,
      message: "Signed in to your clean studio workspace.",
      user: session,
    };
  }

  return {
    ok: false,
    error: "Invalid studio credentials.",
  };
}

/**
 * Register a new freelance studio using Supabase Auth or a clean isolated sandbox studio.
 * All newly registered studios start with ZERO projects, milestones, deliverables, or invoices.
 */
export async function signupFreelancer(input: {
  email: string;
  password: string;
  studioName: string;
  studioSlug?: string;
}): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const studioName = input.studioName.trim();
  const slug = input.studioSlug?.trim() || toSlug(studioName);

  if (email === DEV_FREELANCER_ACCOUNT.email) {
    return {
      ok: false,
      error: "This email is reserved for the dev testing account. Sign in instead or use your own email.",
    };
  }

  if (isSupabaseAuthConfigured() && process.env.NODE_ENV !== "test") {
    try {
      const supabase = await createSupabaseServerSessionClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            studio_name: studioName,
            studio_slug: slug,
          },
        },
      });

      if (error || !data.user) {
        return {
          ok: false,
          error: error?.message || "Unable to register studio account.",
        };
      }

      if (data.session) {
        try {
          await supabase.from("studios").insert({
            owner_user_id: data.user.id,
            slug,
            studio_name: studioName,
            contact_email: email,
            accent_hex: "#2F5D50",
            welcome_message: `Welcome to the ${studioName} client portal. Track milestones, inspect deliverables, and download invoices here.`,
          });
        } catch {
          // Studio row insertion may auto-provision lazily
        }

        const session: FreelancerSession = {
          id: data.user.id,
          email,
          studioName,
          studioSlug: slug,
          mode: "cloud",
        };
        await setSignedFreelancerCookie(session);

        return {
          ok: true,
          requiresEmailConfirmation: false,
          message: "Studio registered with a clean empty workspace.",
          user: session,
        };
      }

      return {
        ok: true,
        requiresEmailConfirmation: true,
        message:
          "Registration successful! Please check your email inbox to confirm your studio address.",
        user: {
          id: data.user.id,
          email,
          studioName,
          studioSlug: slug,
          mode: "cloud",
        },
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Registration service exception.",
      };
    }
  }

  const repo = getPortalRepository();
  if (repo instanceof SandboxPortalRepository) {
    try {
      const userId = `usr-${randomUUID().slice(0, 12)}`;
      const { hash, salt } = hashPasscode(password);
      const { studio } = await repo.registerLocalAccount({
        userId,
        email,
        passwordHash: hash,
        passwordSalt: salt,
        studioName,
        studioSlug: slug,
      });

      const session: FreelancerSession = {
        id: userId,
        email,
        studioName: studio.studioName,
        studioSlug: studio.slug,
        mode: "sandbox",
      };
      await setSignedFreelancerCookie(session);

      return {
        ok: true,
        message: "Studio registered with a clean empty workspace.",
        user: session,
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not register studio account.",
      };
    }
  }

  return {
    ok: false,
    error: "Registration backend unavailable.",
  };
}

/**
 * Sign out the currently authenticated freelancer and invalidate sessions.
 */
export async function logoutFreelancer(): Promise<{ ok: boolean }> {
  try {
    const cookieStore = await safeGetCookies();
    cookieStore?.delete(FREELANCER_SESSION_COOKIE_NAME);

    if (isSupabaseAuthConfigured() && process.env.NODE_ENV !== "test") {
      const supabase = await createSupabaseServerSessionClient();
      await supabase.auth.signOut();
    }

    return { ok: true };
  } catch {
    return { ok: true };
  }
}

/**
 * Resolve currently authenticated freelancer across SSR and Route Handlers.
 */
export async function getCurrentFreelancer(): Promise<FreelancerSession | null> {
  if (isSupabaseAuthConfigured() && process.env.NODE_ENV !== "test") {
    try {
      const supabase = await createSupabaseServerSessionClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        let studioName =
          (user.user_metadata?.studio_name as string) || "My Studio";
        let studioSlug =
          (user.user_metadata?.studio_slug as string) || toSlug(studioName);

        try {
          const { data: studio } = await supabase
            .from("studios")
            .select("id, slug, studio_name")
            .eq("owner_user_id", user.id)
            .maybeSingle();

          if (studio) {
            studioName = studio.studio_name;
            studioSlug = studio.slug;
          }
        } catch {
          // Use metadata fallback
        }

        return {
          id: user.id,
          email: user.email ?? "",
          studioName,
          studioSlug,
          mode: "cloud",
        };
      }
    } catch {
      // Fall through to signed cookie token check
    }
  }

  const cookieStore = await safeGetCookies();
  const payload = verifyFreelancerSessionToken(
    cookieStore?.get(FREELANCER_SESSION_COOKIE_NAME)?.value
  );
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
    studioName: payload.studioName,
    studioSlug: payload.studioSlug,
    mode: payload.mode,
  };
}
