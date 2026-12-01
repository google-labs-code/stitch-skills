/**
 * Security helpers for snapshot.ts.
 *
 * - validateSnapshotUrl restricts --url to http:/https: so headless Chrome
 *   cannot be directed at file:// or other local/opaque schemes.
 * - launchBrowserWithSandboxFallback starts Chromium with its sandbox enabled
 *   and only retries with --no-sandbox when launch fails due to host sandbox
 *   constraints (e.g. unprivileged container / root without user namespaces).
 */

export function validateSnapshotUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      `Invalid URL: "${raw}". Must be a valid http(s) URL (e.g., http://localhost:5173)`,
    );
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Refusing non-http(s) URL: "${raw}". Only http:// and https:// URLs are allowed.`,
    );
  }
  return parsed;
}

export function isSandboxLaunchError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? '');
  return /no-sandbox|sandbox|zygote|namespace|running as root/i.test(message);
}

export async function launchBrowserWithSandboxFallback<T>(
  launch: (args: string[]) => Promise<T>,
  extraArgs: string[] = [],
): Promise<T> {
  const baseArgs = ['--disable-dev-shm-usage', ...extraArgs];
  try {
    return await launch(baseArgs);
  } catch (err) {
    if (!isSandboxLaunchError(err)) throw err;
    return launch(['--no-sandbox', '--disable-setuid-sandbox', ...baseArgs]);
  }
}
