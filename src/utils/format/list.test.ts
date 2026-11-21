import { joinPt } from '@/utils/format/list';

describe('joinPt', () => {
  it.each([
    [[], ''],
    [['nome'], 'nome'],
    [['nome', 'preço'], 'nome e preço'],
    [['nome', 'quantidade', 'preço'], 'nome, quantidade e preço'],
  ])('joins %j as "%s"', (words, sentence) => {
    expect(joinPt(words)).toBe(sentence);
  });
});
