const ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** base64url to text, without relying on a global `atob`. */
function decodeBase64Url(input: string): string | undefined {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of input.replace(/=+$/, '')) {
    const index = ALPHABET.indexOf(char);

    if (index < 0) return undefined;

    value = (value << 6) | index;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }

  try {
    return decodeURIComponent(
      bytes.map((byte) => `%${byte.toString(16).padStart(2, '0')}`).join(''),
    );
  } catch {
    return undefined;
  }
}

/**
 * The account an access token was issued to: the API puts the user's ID in
 * the JWT subject (Backend-Mercado `AuthService`, `.subject(user.getId())`).
 * The token is not verified here, only read; the API verifies it on every
 * request. Undefined when the token cannot be read.
 */
export function tokenSubject(accessToken: string): string | undefined {
  const payload = accessToken.split('.')[1];

  if (!payload) return undefined;

  const json = decodeBase64Url(payload);

  if (json === undefined) return undefined;

  try {
    const { sub } = JSON.parse(json) as { sub?: unknown };

    return typeof sub === 'string' && sub.length > 0 ? sub : undefined;
  } catch {
    return undefined;
  }
}
