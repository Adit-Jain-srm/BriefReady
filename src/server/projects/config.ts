export function projectsEnabled() {
  const url = process.env.BRIEFREADY_DATABASE_URL;
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.CLERK_SECRET_KEY &&
      (!process.env.VERCEL ||
        (url?.startsWith("libsql://") &&
          process.env.BRIEFREADY_DATABASE_AUTH_TOKEN)),
  );
}
