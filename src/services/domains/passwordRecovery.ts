import { api } from '@/services/http/api';

/**
 * ponytail: the backend routes below do not exist yet (confirmed 2026-10-02),
 * so every call short-circuits through a delay while STUBBED is true. Flip it
 * to false once /auth/password/* is live and confirm the paths and payloads.
 */
const STUBBED = true;
const STUB_DELAY_MS = 700;

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export type RequestRecoveryCodeInput = { email: string };
export type VerifyRecoveryCodeInput = { email: string; code: string };
export type ResetPasswordInput = {
  email: string;
  code: string;
  password: string;
};

/**
 * EF004-01: the response is intentionally neutral, so an unregistered email
 * must not be distinguishable from a registered one.
 */
export async function requestRecoveryCode({
  email,
}: RequestRecoveryCodeInput): Promise<void> {
  if (STUBBED) return delay(STUB_DELAY_MS);

  await api.post('/auth/password/forgot', { email });
}

export async function verifyRecoveryCode({
  email,
  code,
}: VerifyRecoveryCodeInput): Promise<void> {
  if (STUBBED) return delay(STUB_DELAY_MS);

  await api.post('/auth/password/verify-code', { email, code });
}

export async function resetPassword({
  email,
  code,
  password,
}: ResetPasswordInput): Promise<void> {
  if (STUBBED) return delay(STUB_DELAY_MS);

  await api.post('/auth/password/reset', { email, code, password });
}
