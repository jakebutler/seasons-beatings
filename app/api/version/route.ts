/**
 * Which commit this deployment was built from. The post-deploy workflow waits
 * until the production alias serves the commit it was triggered for before it
 * syncs Inngest, so it never syncs the previous build.
 *
 * It reads nothing at request time, so it is prerendered at build, when Vercel
 * sets VERCEL_GIT_COMMIT_SHA. Locally the value is null.
 */
export function GET() {
  return Response.json({ sha: process.env.VERCEL_GIT_COMMIT_SHA ?? null });
}
