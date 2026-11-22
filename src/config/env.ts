const apiUrl = process.env.EXPO_PUBLIC_API_URL;
const spendingSeriesMock =
  process.env.EXPO_PUBLIC_SPENDING_SERIES_MOCK === 'true';

let valid = false;
try {
  valid = Boolean(
    apiUrl && ['http:', 'https:'].includes(new URL(apiUrl).protocol),
  );
} catch {
  valid = false;
}

if (!valid || !apiUrl) {
  throw new Error(
    'Set EXPO_PUBLIC_API_URL to a valid HTTP or HTTPS API URL in the root .env file.',
  );
}

export const env = { apiUrl, spendingSeriesMock } as const;
