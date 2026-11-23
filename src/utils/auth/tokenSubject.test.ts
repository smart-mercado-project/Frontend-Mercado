import { tokenSubject } from '@/utils/auth/tokenSubject';

/** A token shaped as the API issues them; the signature is not checked here. */
function token(payload: object): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');

  return `${encode({ alg: 'HS256' })}.${encode(payload)}.signature`;
}

describe('tokenSubject', () => {
  it('reads the user ID the API puts in the subject', () => {
    expect(
      tokenSubject(
        token({
          sub: '7f9c2ba4-e88f-4f6a-9d21-1b0c7a3e5d10',
          email: 'ana@example.com',
          scope: 'USER',
        }),
      ),
    ).toBe('7f9c2ba4-e88f-4f6a-9d21-1b0c7a3e5d10');
  });

  it('reads a payload whose base64url uses - and _ and no padding', () => {
    // An e-mail with characters that encode to the URL-safe letters.
    const value = token({ sub: 'user-1', email: 'joão.ç~?>@example.com' });

    expect(value).toMatch(/[-_]/);
    expect(tokenSubject(value)).toBe('user-1');
  });

  it.each([
    ['no payload', 'only-one-part'],
    ['a payload that is not base64url', 'a.!!!.c'],
    [
      'a payload that is not JSON',
      `a.${Buffer.from('nope').toString('base64url')}.c`,
    ],
    ['no subject', token({ email: 'ana@example.com' })],
    ['an empty subject', token({ sub: '' })],
  ])('gives nothing for %s', (_name, value) => {
    expect(tokenSubject(value)).toBeUndefined();
  });
});
