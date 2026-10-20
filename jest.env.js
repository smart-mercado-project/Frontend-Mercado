// Expo loads .env through its CLI, which does not run under Jest. The HTTP
// client validates this at import time, so tests need a valid value; nothing
// here reaches the network, since every service is stubbed or mocked.
process.env.EXPO_PUBLIC_API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://api.test.invalid';
