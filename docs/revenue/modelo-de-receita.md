# Modelo de receita do Mercadô

Documento para a mesa da task #73. Não é decisão: é a análise, a recomendação e
as perguntas que precisam de resposta da equipe. A decisão vira uma seção no
fim deste arquivo, com data.

## Resumo

Nenhum dos modelos gera receita relevante na escala que temos — nem Ads nem
assinatura. Então a pergunta não é "qual rende mais", é **qual deles podemos
adotar sem destruir o produto enquanto não rende nada**.

Ads no comparador destrói. Assinatura não. É por isso que a recomendação é
freemium, com uma regra escrita: nada que foi pago entra em ranking, veredito
ou sugestão de troca.

Tem um bloqueio anterior a tudo isso: **o app coleta dado pessoal e não tem
política de privacidade nem consentimento em lugar nenhum** (seção 3.1).

## 1. O que o Mercadô vende hoje

Vale escrever em voz alta, porque é disso que todo o resto decorre.

A pessoa define um teto, lê o código de barras na gôndola, confirma o preço que
está vendo e acompanha o total subir contra o teto. Quando hesita entre duas
embalagens, o comparador normaliza tudo para a mesma medida e diz qual compensa.

No teste com quatro arrozes reais, o comparador disse que o pacote de 5 kg a
R$ 24,90 é o mais barato da prateleira — R$ 4,98 por quilo contra R$ 7,49 do
pacote de 1 kg, que na etiqueta parecia três vezes mais barato.

**Esse é o produto.** Não é a lista, não é o histórico, não é a câmera. É a
frase "o que parece mais caro é o mais barato, e eu te provo pela medida".

Três consequências práticas:

- A base de preços é **privada de cada usuário**. A API chama de
  `private price observation`, e ela nasce do que a pessoa viu ou do que ela
  comprou. Não é uma base de mercado que a gente possa vender nem usar para
  rankear.
- O app **não tem checkout, nem estoque, nem integração com varejo**.
- O contexto do projeto coloca **pagamento de compra dentro do app** fora do
  objetivo. Isso é diferente de cobrar pelo app: assinatura não é processar a
  compra do supermercado. Vale deixar claro porque a frase costuma ser usada
  para encerrar a discussão de assinatura, e ela não fala disso.

## 2. Mercadô Ads: onde caberia e onde não cabe

### 2.1 Telas de decisão e telas de descoberta

Separar as telas por esse eixo resolve quase toda a discussão.

| Tela                               | Tipo       | Anúncio cabe?                                         |
| ---------------------------------- | ---------- | ----------------------------------------------------- |
| Comparador                         | decisão    | **Não**                                               |
| Substituição em um toque           | decisão    | **Não**                                               |
| Carrinho com itens                 | decisão    | Não                                                   |
| Adicionar produto (busca, leitura) | decisão    | Não                                                   |
| Home antes de começar a compra     | descoberta | Sim                                                   |
| Carrinho vazio                     | descoberta | Sim                                                   |
| Fim de compra concluída            | descoberta | Sim                                                   |
| Listas salvas                      | decisão    | Não — a lista é o plano, mexer nela é mexer na compra |

O caso das listas é o que mais engana. Parece superfície de navegação, mas a
lista é a compra antes de acontecer: um anúncio ali muda o que a pessoa vai
comprar, com a vantagem de ela nem perceber que decidiu.

### 2.2 Por que anúncio no comparador é vender justamente o que combatemos

Um anunciante só tem motivo para pagar por espaço no comparador numa situação:
quando ele **não** é o mais barato por medida. Se fosse, já ganharia de graça.

Ou seja, a única coisa que o Mercadô teria para vender ali é a capacidade de
fazer a pessoa escolher o pior negócio. É literalmente o serviço que o produto
existe para impedir.

E não adianta rotular. O problema não é o rótulo, é o **ranking**: a ordem das
opções é o produto. Marcar um card como "Patrocinado" e ainda assim colocá-lo
em cima transforma o veredito num anúncio com aparência de conselho — que é
pior do que um anúncio assumido.

A mesma lógica, mais forte, vale para a substituição em um toque: ali o app não
está sugerindo, está **gastando o dinheiro da pessoa**. Troca paga é desvio de
finalidade.

### 2.3 Quem compraria, e com que prova

Candidatos naturais: indústria (Camil, Tio João, 3 Corações) e varejo
(supermercados regionais, redes).

O ponto fraco é **atribuição**. Mídia de varejo se vende com prova de conversão,
e hoje o Mercadô não consegue provar nada:

- não processa a compra, então não sabe se a pessoa pagou;
- não tem integração com PDV nem com o estoque da loja;
- o único sinal é "o item entrou no carrinho do app", que é auto-declarado e
  não vira nota fiscal.

Sem atribuição sobra vender impressão para um público pequeno. Anunciante grande
não compra isso, e pequeno não paga o custo de operar. **Ads não é um modelo
viável a curto prazo**, mesmo nas telas onde ele seria aceitável.

Isso não mata a ideia: ela depende de escala e de uma parceria de varejo que
hoje não existe.

### 2.4 O espaço já existe no código, desligado

A Home tem um `OfferCard` pronto, com preço antigo, preço novo e preço por
quilo, atrás de uma chave `SHOW_SAMPLE_OFFER` que está em `false` — eu desliguei
na semana passada porque era dado inventado aparecendo como real.

É a prova de conceito de Ads mais barata que existe: a superfície está
construída, é de descoberta, e não toca ranking nenhum. Se a mesa quiser
exercitar o fluxo, é virar a chave e colocar conteúdo real de um parceiro.

## 3. LGPD

### 3.1 O bloqueio que vem antes de qualquer modelo

Procurei no cadastro e no login: **não existe aceite de termos, não existe
política de privacidade, não existe tela de consentimento**. O app pede e-mail,
senha, teto de gasto e passa a guardar tudo o que a pessoa compra.

Isso é problema independente de modelo de receita, e precisa virar task por si
só. Qualquer modelo que toque dado — Ads segmentado, índice agregado — depende
de resolver isso antes.

### 3.2 O que o histórico revela

O app guarda por usuário: e-mail, tetos de gasto, itens comprados, preços
observados e histórico de compras.

Histórico de supermercado é mais revelador do que parece. Dá para inferir renda,
tamanho da família, restrição alimentar, religião e condição de saúde (diabético
compra adoçante, celíaco compra sem glúten). O item isolado não é dado sensível,
mas **a inferência é** — e é exatamente a inferência que tem valor publicitário.

Consequências, sem meias palavras:

- **Segmentar anúncio por histórico de compra exige consentimento específico e
  destacado.** Não cabe em "legítimo interesse", e não pode estar enterrado nos
  termos de uso.
- **Mandar dado para anunciante é compartilhamento**, com tudo que vem junto:
  base legal, finalidade declarada, registro.
- **Anúncio não segmentado** (o mesmo card para todo mundo, por contexto da
  tela) não tem esse problema. É menos valioso e muito mais simples.
- Vender **índice agregado de preços** só é defensável com anonimização de
  verdade — limiar mínimo de usuários e de lojas por recorte, senão dá para
  reidentificar.

## 4. Alternativas e complementos

### 4.1 Assinatura (freemium) — recomendada como principal

Grátis continua o que faz o produto ser o produto: teto, carrinho, comparador,
substituição.

Pago seria o que depende de acúmulo e de conveniência, não de distorcer conselho:
histórico longo com evolução de preço, alerta de quando um item que você compra
subiu, comparação entre compras, lista compartilhada com a família, exportar.

O incentivo fica alinhado: **quem paga é quem quer a verdade, então a verdade
continua sendo o produto.** É o único modelo da lista em que crescer a receita
e melhorar o conselho puxam para o mesmo lado.

**E agora a parte desconfortável, pelo mesmo rigor que usei contra Ads:**

- O grátis fica com a proposta de valor inteira. O que sobra para vender é
  acessório, e acessório vende mal.
- O público do Mercadô é, por definição, gente preocupada em gastar menos. **As
  pessoas mais atraídas pelo app são as menos dispostas a assinar.** Essa
  tensão é real e não some com copy bonita.
- A única resposta honesta é ancorar o preço na economia: se a assinatura custa
  menos do que a pessoa economiza numa única compra, ela se paga. Mas isso exige
  conseguir **mostrar** a economia, o que depende do histórico — que é
  justamente o que estaria no plano pago.

### 4.2 Índice de preços agregado (B2B)

Vender ao varejo e à indústria um retrato anônimo de preço praticado por região.
Não é dado de usuário, não é espaço no app, não toca o ranking.

Depende de volume que não temos, e exige o cuidado de anonimização da seção 3.2.
Fica como horizonte, não como plano.

### 4.3 Indicação de varejo no fim da compra

Terminou a compra, o app oferece mandar a lista para um parceiro de entrega, e
cobra indicação. Acontece **depois** da decisão, a pessoa escolhe, e o
comparador segue intocado.

Depende de parceiro. É o complemento mais plausível para somar ao freemium.

### 4.4 Patrocínio sem ranking

Uma marca patrocina a superfície de descoberta que já existe (seção 2.4), sem
nenhuma capacidade de entrar em comparação, ordenação ou sugestão de troca.
Receita baixa, risco baixo.

Serve mais como prova de conceito de Ads do que como receita.

## 5. A conta que vale para todos os modelos

Números abaixo são **suposição, não pesquisa**. Servem para calibrar a conversa.

Assinatura a R$ 9,90/mês, com 3% dos usuários ativos assinando:

| Receita/mês | Assinantes | Usuários ativos |
| ----------- | ---------- | --------------- |
| R$ 1.000    | ~101       | ~3.400          |
| R$ 10.000   | ~1.010     | ~34.000         |

Ads precisa de ordem de grandeza parecida ou maior, com a desvantagem de
depender de alguém querer comprar sem prova de conversão.

A leitura: **receita não é o problema a resolver agora, porque nenhum dos dois
resolve agora.** O que dá para decidir hoje é qual caminho não cobra um preço
do produto enquanto a escala não vem. Esse preço, no caso de Ads no comparador,
é o produto inteiro.

## 6. Recomendação

1. **Adotar freemium como modelo principal.** É o único que alinha receita e
   confiança, com os limites admitidos em 4.1.
2. **Manter Ads como hipótese**, limitada a telas de descoberta e sem
   segmentação por histórico, e só depois de escala e parceria de varejo.
3. **Adotar uma regra de produto, escrita e inegociável:**

   > Nada que foi pago pode entrar em ranking, veredito ou sugestão de troca.

   Essa frase é o que separa "o app tem anúncio" de "o app mente". Ela precisa
   estar escrita em algum lugar que sobreviva à troca de equipe.

4. **Indicação de varejo no fim da compra** como complemento, quando houver
   parceiro.
5. **Resolver privacidade antes de tudo** (3.1), independente do modelo
   escolhido.

## 7. Perguntas para a mesa

1. Aceitamos a regra do item 6.3 como limite de produto, ou alguém discorda?
2. Freemium como principal, mesmo com a tensão de 4.1 — nosso público é quem
   menos quer pagar?
3. Se for freemium: quais funções ficam pagas? A lista de 4.1 é palpite.
4. Topamos virar a chave do card patrocinado da Home antes de haver escala, só
   para exercitar o fluxo?
5. Quem leva a conversa de parceria de varejo, se é que vamos levar?
6. Quem assume a task de privacidade e termos de uso?

## 8. Tasks candidatas, por decisão

Para a reunião não precisar inventar na hora.

**Em qualquer cenário**

- Política de privacidade, termos de uso e tela de consentimento no cadastro.
- Registrar a regra de 6.3 onde ela sobreviva (README ou contexto do projeto).

**Se for freemium**

- Definir o recorte grátis × pago e desenhar a tela de planos.
- Telas de histórico longo e alerta de preço, que são a matéria-prima do pago.
- Escolher meio de cobrança (loja de app × gateway) e implicações.

**Se for Ads**

- Ligar o card patrocinado da Home com conteúdo real e rótulo explícito.
- Definir o que é vendável e o que nunca entra em ranking, em contrato.
- Métrica de entrega, já que conversão a gente não tem.

**Se for índice agregado**

- Definir limiar de anonimização com o backend (ver Backend #34).
- Verificar base legal do compartilhamento.

## 9. Decisão da equipe

> A preencher na reunião. Registrar data, quem estava, o que foi decidido e o
> que ficou de fora.

- **Data:**
- **Participantes:**
- **Decisão:**
- **Tasks que nascem disso:**
