import { api } from '@/services/http/api';

const BASE = '/api/authentication';

/**
 * The verification step has no endpoint: the API mails an opaque token and
 * takes it back on reset, with nothing in between. Until the team settles on
 * a typed code or on opening the app from the emailed link, this one call
 * stays stubbed so the screen keeps its shape.
 */
const CODE_VERIFICATION_STUBBED = true;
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
 * EF004-01: the API answers the same whether or not the address is
 * registered, so an unknown email is indistinguishable from a known one.
 */
export async function requestRecoveryCode({
  email,
}: RequestRecoveryCodeInput): Promise<void> {
  await api.post(`${BASE}/forgot-password`, { email: email.trim() });
}

export async function verifyRecoveryCode({
  email,
  code,
}: VerifyRecoveryCodeInput): Promise<void> {
  if (CODE_VERIFICATION_STUBBED) return delay(STUB_DELAY_MS);

  await api.post(`${BASE}/verify-reset-code`, { email, code });
}

/**
 * The API takes the token it emailed, not a code typed from memory, so what
 * the shopper entered is forwarded as that token. If the backend moves to a
 * six-digit code, only this mapping changes.
 */
export async function resetPassword({
  code,
  password,
}: ResetPasswordInput): Promise<void> {
  await api.post(`${BASE}/reset-password`, {
    token: code,
    newPassword: password,
  });
}
