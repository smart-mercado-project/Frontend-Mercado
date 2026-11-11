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
};

export type VerifyRegistrationPayload = {
  email: string;
  code: string;
};
