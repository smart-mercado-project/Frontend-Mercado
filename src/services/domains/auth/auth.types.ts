export type TokenResponse = {
  accessToken: string;
  refreshToken: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

/** Starts a registration; the user exists only once the emailed code is confirmed. */
export type RegisterPayload = {
  fullName: string;
  email: string;
  password: string;
  /**
   * The version of the documents the shopper accepted, from
   * '@/content/legal'. The API records it against the account, so what was
   * agreed to stays identifiable after the wording changes.
   */
  acceptedTermsVersion: string;
};

export type VerifyRegistrationPayload = {
  email: string;
  code: string;
};
