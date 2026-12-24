const BLOCKED_SEGMENTS = new Set([
  ".git",
  ".hg",
  ".svn",
  ".next",
  ".open-next",
  ".wrangler",
  ".ssh",
  ".aws",
  ".docker",
  ".kube",
  "git",
  "env",
  "admin",
  "administrator",
  "adminer",
  "pma",
  "phpmyadmin",
  "wp-admin",
  "server-status",
  "actuator",
  "debug",
  "console",
  "cgi-bin",
]);

const BLOCKED_FILES = new Set([
  ".gitignore",
  ".gitattributes",
  ".npmrc",
  "id_rsa",
  "id_ed25519",
  "id_ecdsa",
  "admin.php",
  "adminer.php",
  "administrator.php",
  "wp-login.php",
  "wp-config.php",
  "xmlrpc.php",
  "package.json",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lockb",
  "tsconfig.json",
  "readme.md",
  "agents.md",
  "claude.md",
]);

const BLOCKED_EXTENSIONS = [
  ".db",
  ".sqlite",
  ".sqlite3",
  ".sql",
  ".pem",
  ".key",
  ".p12",
  ".pfx",
  ".bak",
  ".backup",
  ".orig",
];

function decodePathname(pathname: string): string | null {
  let decoded = pathname;
  for (let pass = 0; pass < 2; pass += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return null;
    }
  }
  return decoded;
}

/**
 * Reject common repository, configuration, backup, and admin-panel probes
 * before they reach app routes or static asset resolution.
 */
export function isSensitiveRequestPath(pathname: string): boolean {
  if (pathname.length > 2048) return true;
  const decoded = decodePathname(pathname);
  if (!decoded || !decoded.startsWith("/") || decoded.includes("\\") || decoded.includes("\0")) {
    return true;
  }

  const segments = decoded.split("/").filter(Boolean).map((segment) => segment.toLowerCase());
  if (segments.some((segment) => BLOCKED_SEGMENTS.has(segment) || BLOCKED_FILES.has(segment))) {
    return true;
  }
  if (segments.some((segment) => segment.startsWith(".env") || segment.startsWith(".dev.vars"))) {
    return true;
  }
  if (segments.some((segment) => /^wrangler(?:\.[a-z0-9_-]+)?\.jsonc?$/.test(segment))) {
    return true;
  }
  if (
    segments.some(
      (segment) =>
        segment === "config" ||
        segment.startsWith("config.") ||
        segment.startsWith("id_rsa") ||
        segment.startsWith("id_ed25519") ||
        segment.startsWith("id_ecdsa"),
    )
  ) {
    return true;
  }
  return segments.some((segment) => BLOCKED_EXTENSIONS.some((extension) => segment.endsWith(extension)));
}
