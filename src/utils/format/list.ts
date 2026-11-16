/**
 * Joins words the way a sentence lists them: 'nome', 'nome e preço',
 * 'nome, quantidade e preço'. Written out rather than `Intl.ListFormat`,
 * which Hermes does not ship on every Android build.
 */
export function joinPt(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';

  return `${words.slice(0, -1).join(', ')} e ${words.at(-1)}`;
}
