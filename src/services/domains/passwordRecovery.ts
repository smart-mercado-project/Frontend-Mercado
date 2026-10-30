import { api } from '@/services/http/api';

const BASE = '/api/authentication';

export type RequestRecoveryCodeInput = { email: string };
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

/**
 * There is no step between asking for a code and spending it: the API mails a
 * token and takes it back here, so this one call is what makes a recovery
 * succeed or fail. The code the shopper pasted is forwarded as that token; if
 * the backend ever moves to a six-digit code, only this mapping changes.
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
