export const MAX_ACTIVE_PROJECTS_PER_STUDIO = 10;

export const DEV_FREELANCER_ACCOUNT = {
  id: "dev-owner-01",
  email: "dev@clientportal.local",
  password: "DevPortal2026!",
  studioId: "studio-dev-01",
  studioSlug: "dev-studio",
  studioName: "Dev Studio",
} as const;

export const DEV_CLIENT_PORTAL = {
  projectId: "proj-dev-client-01",
  studioSlug: "dev-studio",
  projectSlug: "client-hub-demo",
  passcode: "client-dev-2026",
} as const;
