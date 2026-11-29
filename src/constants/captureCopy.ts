/**
 * What the shopper reads while adding a product, kept in one place so the
 * tone stays the same across the camera, the card and the form.
 *
 * Only what helps a decision or fixes a problem is said. Words of the system
 * ("catálogo", "cadastro", "base de comparação") stay out, and nothing
 * confirms what the screen already shows, such as a price it filled in.
 *
 * The tone is plain but not casual: a failure says "Não foi possível..." and
 * asks to "tente novamente", never "Não deu para..." or "tente de novo".
 */
export const captureCopy = {
  /**
   * The ways into the cart other than the camera. Each has one name, the same
   * on every screen that offers it.
   */
  entry: {
    search: 'Nome ou código de barras',
    clear: 'Limpar busca',
    manual: 'Adicionar manualmente',
    addAnother: 'Adicionar outro produto',
    history: 'Do histórico',
    list: 'Da minha lista',
    addTerm: (term: string) => `Adicionar "${term}"`,
    noResults: (term: string) => `Nada encontrado para "${term}"`,
    manualTitle: 'Sem código',
    detailsTitle: 'Mais detalhes',
    back: 'Voltar',
  },

  camera: {
    labelHint: 'Enquadre a etiqueta no quadro, com o preço.',
    noCode:
      'Nenhum código de barras no quadro. Aproxime e toque em Ler de novo.',
    reading: 'Lendo...',
    holdStill: 'Segure firme…',
    unreadable:
      'Não foi possível ler. Segure firme, de frente para a etiqueta, e tente de novo.',
    /** Added to a failed reading when the torch is off. */
    dark: 'Se estiver escuro, ligue a lanterna.',
    torchOn: 'Ligar lanterna',
    torchOff: 'Desligar lanterna',
  },

  /** Which planned item of the purchase's list a product is bought for. */
  listLink: {
    linked: (name: string) => `Para a lista: ${name}`,
    none: 'Item da lista: nenhum',
    hint: 'Escolhe o item da lista que este produto atende',
    sheetTitle: 'Para qual item da lista?',
    sheetDescription: 'O produto conta para o item escolhido.',
    noneOption: 'Nenhum',
  },

  /** Comparing products side by side, inside the add screen. */
  compare: {
    enter: 'Comparar',
    row: 'Comparar produtos',
    title: (count: number) => `Comparando ${count}`,
    exit: 'Sair',
    empty: 'Leia o primeiro produto.',
    take: (rank: number) => `Levar o ${rank}`,
    takeThis: 'Levar este',
    remove: 'Tirar da lista',
    search: 'Buscar ou digitar',
    /** What a product lacks, said as the thing to do about it. */
    prompt: {
      name: 'Toque para dar nome',
      price: 'Toque para informar o preço',
      content: 'Toque para informar o conteúdo',
    },
    readingPrice: 'Lendo o preço...',
    cheapest: 'Mais barato',
    otherMeasure: 'Use a mesma medida para comparar.',
    seen: (days: number) =>
      days <= 0
        ? 'visto hoje, confira'
        : days === 1
          ? 'visto ontem, confira'
          : `visto há ${days} dias, confira`,
    inCart: 'No carrinho',
    unnamed: 'Produto sem nome',
  },

  lookup: {
    notFound: 'Não encontramos este produto.',
    readLabel: 'Ler a etiqueta',
    failed:
      'Não foi possível buscar este produto. Preencha os dados para continuar.',
    offline:
      'Sem conexão: não deu para buscar este produto. Preencha os dados para continuar.',
  },

  search: {
    searching: 'Buscando...',
    failed: 'Não foi possível buscar. Tente novamente.',
  },

  card: {
    boughtBefore: 'Comprado antes',
    lastPrice: 'Preço da sua última compra. Confira na prateleira.',
    priceRequired: 'Confirme o preço da prateleira.',
    weightRequired: 'Informe o peso.',
    pricePerKg: 'Preço por kg',
    pricePerUnit: 'Preço por un',
    otherProductByCode:
      'O código desta etiqueta é de outro produto. Usar mesmo assim?',
    otherProductByText:
      'Esta etiqueta parece ser de outro produto. Usar mesmo assim?',
  },

  label: {
    check: 'Confira o preço.',
    choose: 'Qual destes é o preço?',
    offline: 'Sem internet: confira o preço.',
    slow: 'A leitura demorou: confira o preço.',
    unavailable: 'A leitura falhou: confira o preço.',
    unreadable:
      'Não foi possível ler a etiqueta. Segure firme, de frente para ela, e tente de novo.',
    priceInconsistent:
      'O preço por kg da etiqueta não corresponde ao da embalagem. Confira.',
    multibuy: 'Leve X pague Y vale no caixa. Aqui está o preço de uma unidade.',
    memberPrice:
      'Esta etiqueta tem preço de clube. Toque nele se você for cliente.',
  },

  add: {
    failed: 'Não foi possível adicionar o item. Tente novamente.',
    rejected: 'Confira os dados do item e tente novamente.',
    changed: 'A compra mudou enquanto você adicionava.',
    changedWhileEditing:
      'A compra mudou enquanto você editava. Abra o carrinho e tente novamente.',
    loadFailed: 'Não foi possível carregar a compra em andamento.',
  },
} as const;
