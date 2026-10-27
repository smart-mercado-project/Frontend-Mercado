/**
 * The API URL the app will be built with, read the way Expo reads it: the
 * environment first, then the project's .env. It is used exactly as written;
 * nothing here rewrites it or knows anything about the backend behind it.
 */
export function readEnvValue(text, key) {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();

    if (!line || line.startsWith('#')) continue;

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(
      line,
    );

    if (!match || match[1] !== key) continue;

    const value = match[2].trim();
    const quoted = /^(['"])(.*)\1$/.exec(value);

    return quoted ? quoted[2] : value.replace(/\s+#.*$/, '');
  }

  return undefined;
}

/**
 * Host and port of a URL, for a plain TCP check: whether something listens
 * there, not what it is. Null for a URL that is not http or https.
 */
export function urlTarget(url) {
  let parsed;

  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

  return {
    host: parsed.hostname,
    port: Number(parsed.port) || (parsed.protocol === 'https:' ? 443 : 80),
    secure: parsed.protocol === 'https:',
  };
}
