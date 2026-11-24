/**
 * The documents a shopper accepts to open an account, and the version that
 * acceptance is recorded against.
 *
 * They live in the app rather than on a site so they open with no connection
 * and so the text that is shown and the version that is stored can never
 * disagree: both come from this file. Changing what either document says
 * means bumping LEGAL_VERSION, which is what makes an old acceptance
 * identifiable as an acceptance of something else.
 */

/**
 * The date the wording last changed, which is also what the API stores. A
 * date reads better than a number in a support conversation: it says which
 * text was on screen.
 */
export const LEGAL_VERSION = '2026-11-24';

/** Where a shopper writes about their data. The team owns this address. */
export const PRIVACY_CONTACT = 'privacidade@mercado.example';

export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export type LegalDocument = {
  title: string;
  /** One line under the title, before the first section. */
  summary: string;
  sections: LegalSection[];
};

export const PRIVACY_POLICY: LegalDocument = {
  title: 'Política de Privacidade',
  summary:
    'O Mercadô existe para você gastar menos no supermercado. Para isso ele ' +
    'guarda o que você compra e por quanto. Esta política diz exatamente o ' +
    'que é guardado, por quê, e o que sai do seu aparelho.',
  sections: [
    {
      heading: 'Quem é responsável',
      paragraphs: [
        'O Mercadô é um projeto acadêmico desenvolvido por estudantes. Os ' +
          'dados descritos aqui são tratados pela equipe do projeto.',
        `Para falar sobre seus dados, escreva para ${PRIVACY_CONTACT}.`,
      ],
    },
    {
      heading: 'O que guardamos sobre você',
      paragraphs: [
        'Da sua conta: nome, e-mail e senha. A senha é guardada cifrada e ' +
          'ninguém da equipe consegue lê-la.',
        'Das suas compras: os produtos que você adiciona, as quantidades, os ' +
          'preços que você digita, os totais e o teto de gastos que você ' +
          'define. Isso forma o seu histórico de compras.',
        'Os preços que você viu na prateleira ficam guardados como ' +
          'observações suas. É esse histórico que permite ao comparador dizer ' +
          'qual embalagem compensa por medida.',
        'As listas que você cria.',
      ],
    },
    {
      heading: 'Para que usamos',
      paragraphs: [
        'Para somar o que está no carrinho e comparar com o teto que você ' +
          'definiu.',
        'Para comparar produtos por medida, usando os preços que você mesmo ' +
          'registrou.',
        'Para mostrar seu histórico e suas listas.',
        'Não vendemos seus dados e não os entregamos a anunciante nenhum.',
      ],
    },
    {
      heading: 'Leitura pela câmera',
      paragraphs: [
        'Em aparelhos onde o recurso está disponível, você pode fotografar a ' +
          'etiqueta da gôndola, a placa de preço do hortifrúti ou a própria ' +
          'fruta, verdura ou legume em vez de digitar.',
        'O texto é lido no próprio aparelho. Quando a foto tem texto, sai do ' +
          'aparelho um recorte da etiqueta ou da placa em JPEG, sem dados de ' +
          'localização e sem os metadados da foto, junto com o texto lido. ' +
          'Esse recorte vai para o nosso servidor e de lá para a API Gemini, ' +
          'do Google, que interpreta qual número é o preço e qual é a unidade. ' +
          'Se a foto mostra texto mas nenhum preço, o app tira até mais duas ' +
          'e envia o recorte só da que mostra mais; continua saindo um único ' +
          'recorte por leitura.',
        'Para reconhecer frutas, verduras e legumes, o app baixa um modelo ' +
          'de reconhecimento de imagem, uma vez por versão e só pelo Wi-Fi. ' +
          'O arquivo vem dos servidores do GitHub, sem nenhum dado da sua ' +
          'conta. O reconhecimento roda no próprio aparelho: a foto não é ' +
          'enviada para isso.',
        'Quando você adiciona um item reconhecido pela foto, enviamos junto ' +
          'qual item o modelo sugeriu e com que confiança, para medir os ' +
          'acertos. Guardamos isso sem ligar à sua conta, à compra ou à foto, ' +
          'apenas com o dia.',
        'Nenhuma foto inteira sai do aparelho. As fotos e os recortes são ' +
          'apagados assim que a leitura termina, dando certo ou não, e nada ' +
          'disso é gravado em disco nem em registro de uso.',
        'Se você não usar a leitura por câmera, nada de imagem é enviado.',
      ],
    },
    {
      heading: 'Anúncios',
      paragraphs: [
        'Quando o app exibir anúncios, eles vêm da rede AdMob, do Google, e ' +
          'aparecem apenas em telas onde você não está decidindo uma compra.',
        'Os anúncios são não personalizados: não usamos seu histórico de ' +
          'compras para escolher o que te mostrar, e não enviamos esse ' +
          'histórico para a rede. Ainda assim, para servir o anúncio, a rede ' +
          'recebe um identificador do seu aparelho.',
        'Nenhum anúncio entra em comparação, em ranking ou em sugestão de ' +
          'troca. O que o comparador diz nunca é pago.',
      ],
    },
    {
      heading: 'Notificações',
      paragraphs: [
        'Se você autorizar notificações, o app registra um identificador do ' +
          'seu aparelho no serviço Firebase Cloud Messaging, do Google, para ' +
          'conseguir enviá-las. Negar a autorização não impede o uso do app.',
      ],
    },
    {
      heading: 'Com quem compartilhamos',
      paragraphs: [
        'Google, nos casos acima: a API Gemini para a leitura de etiqueta, a ' +
          'rede AdMob para anúncios e o Firebase para notificações.',
        'Open Food Facts, base pública de produtos, quando você lê um código ' +
          'de barras que ainda não conhecemos. Enviamos apenas o código, ' +
          'nunca quem leu.',
        'Com mais ninguém.',
      ],
    },
    {
      heading: 'Por quanto tempo',
      paragraphs: ['Seus dados ficam guardados enquanto sua conta existir.'],
    },
    {
      heading: 'Seus direitos',
      paragraphs: [
        'A Lei Geral de Proteção de Dados te dá o direito de saber o que ' +
          'guardamos sobre você, corrigir o que estiver errado, pedir cópia e ' +
          'pedir exclusão.',
        `Hoje esses pedidos são atendidos por e-mail, em ${PRIVACY_CONTACT}. ` +
          'Ainda não existe botão no app para exportar ou apagar a conta.',
      ],
    },
    {
      heading: 'Mudanças nesta política',
      paragraphs: [
        'Se mudarmos o que está escrito aqui, publicamos uma versão nova e ' +
          'pedimos seu aceite de novo.',
      ],
    },
  ],
};

export const TERMS_OF_USE: LegalDocument = {
  title: 'Termos de Uso',
  summary:
    'Estas são as regras de uso do Mercadô. Ao criar uma conta, você ' +
    'concorda com elas.',
  sections: [
    {
      heading: 'O que o Mercadô faz',
      paragraphs: [
        'O Mercadô ajuda a acompanhar quanto você está gastando numa compra ' +
          'de supermercado e a comparar produtos pelo preço por medida.',
        'O app não vende nada, não processa pagamento e não tem vínculo com ' +
          'nenhum supermercado.',
      ],
    },
    {
      heading: 'Os preços são seus',
      paragraphs: [
        'Os preços que aparecem no app são os que você mesmo digitou ou ' +
          'confirmou na prateleira. Não são uma oferta, não são uma garantia ' +
          'e podem estar desatualizados.',
        'A comparação por medida é um cálculo sobre esses preços. Conferir a ' +
          'etiqueta continua sendo com você.',
      ],
    },
    {
      heading: 'Leitura por câmera',
      paragraphs: [
        'A leitura automática de etiquetas e placas e o reconhecimento de ' +
          'frutas, verduras e legumes são um apoio e podem errar. O item e o ' +
          'preço que valem são os que você confirma antes de adicionar.',
      ],
    },
    {
      heading: 'Sua conta',
      paragraphs: [
        'Você é responsável por manter sua senha em segurança e pelo que for ' +
          'feito na sua conta.',
        'Use o app para acompanhar suas próprias compras. Não tente ' +
          'sobrecarregar, invadir ou extrair dados em massa do serviço.',
      ],
    },
    {
      heading: 'Disponibilidade',
      paragraphs: [
        'O Mercadô é um projeto acadêmico em desenvolvimento. Ele pode sair ' +
          'do ar, mudar de funcionamento ou ser descontinuado.',
      ],
    },
    {
      heading: 'Mudanças nestes termos',
      paragraphs: [
        'Se as regras mudarem, publicamos uma versão nova e pedimos seu ' +
          'aceite de novo.',
      ],
    },
  ],
};
