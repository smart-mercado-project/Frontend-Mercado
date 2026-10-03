/**
 * Pending tests. Each one is blocked by an open task and must be
 * implemented (replace it.todo with it) once the dependency is merged.
 *
 * AC01 / AC06 full flow -> blocked by #5 (registration screen) and #6 (API integration)
 * AC03                  -> blocked by #3 (POST /register) and #4 (email uniqueness)
 * Server-side AC02/04/05 and AC06 token -> live in the API repository (Supertest)
 */
describe('Registration flow (pending dependencies)', () => {
  it.todo(
    'AC01 - creates the account, shows confirmation and logs the user in',
  );
  it.todo('AC03 - rejects duplicated email');
  it.todo('AC03 - rejects duplicated email ignoring letter case');
  it.todo(
    'AC06 - starts an authenticated session after successful registration',
  );
  it.todo('AC06 - keeps the user logged in after reloading the app');
});
