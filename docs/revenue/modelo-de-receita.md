# Modelo de receita do Mercadô

Documento para a mesa da task #73. Não é decisão: é a análise, a recomendação e
as perguntas que precisam de resposta da equipe. A decisão vira uma seção no
fim deste arquivo, com data.

## 1. O que o Mercadô vende hoje

Vale escrever em voz alta, porque é disso que todo o resto decorre.

A pessoa define um teto, lê o código de barras na gôndola, confirma o preço que
está vendo e acompanha o total subir contra o teto. Quando hesita entre duas
embalagens, o comparador normaliza tudo para a mesma medida e diz qual compensa.

No teste de ontem, com quatro arrozes reais, o comparador disse que o pacote de
5 kg a R$ 24,90 é o mais barato da prateleira — R$ 4,98 por quilo contra R$ 7,49
do pacote de 1 kg que custava três vezes menos na etiqueta.

**Esse é o produto.** Não é a lista, não é o histórico, não é a câmera. É a
frase "o que parece mais caro é o mais barato, e eu te provo pela medida".

Duas consequências práticas:

- A base de preços é **privada de cada usuário**. A API chama de
  `private price observation`, e ela nasce do que a pessoa viu ou do que ela
  comprou. Não é uma base de mercado que a gente possa vender nem usar para
  rankear.
- O app **não tem checkout, nem estoque, nem integração com varejo**. O contexto
  do projeto já coloca pagamento dentro do app fora do objetivo.

## 2. Mercadô Ads: onde caberia e onde não cabe

### 2.1 Telas de decisão e telas de descoberta

Separar as telas por esse eixo resolve quase toda a discussão.

| Tela                               | Tipo       | Anúncio cabe? |
| ---------------------------------- | ---------- | ------------- |
| Comparador                         | decisão    | **Não**       |
| Substituição em um toque           | decisão    | **Não**       |
| Carrinho com itens                 | decisão    | Não           |
| Adicionar produto (busca, leitura) | decisão    | Não           |
| Home antes de começar a compra     | descoberta | Sim           |
| Carrinho vazio                     | descoberta | Sim           |
| Fim de compra concluída            | descoberta | Sim           |
| Listas salvas                      | descoberta | Com cuidado   |

### 2.2 Por que anúncio no comparador é vender justamente o que combatemos

Um anunciante só tem motivo para pagar por espaço no comparador numa situação:
quando ele **não** é o mais barato por medida. Se fosse, ele já ganharia de
graça.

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

### 2.3 Quem compraria, e o problema que ninguém costuma levantar

Candidatos naturais: indústria (Camil, Tio João, 3 Corações) e varejo
(supermercados regionais, redes).

O problema é **atribuição**. Mídia de varejo se vende com prova de conversão, e
hoje o Mercadô não consegue provar nada:

- não processa a compra, então não sabe se a pessoa pagou;
- não tem integração com PDV nem com o estoque da loja;
- o único sinal é "o item entrou no carrinho do app", que é auto-declarado e
  não vira nota fiscal.

Sem atribuição, o que resta vender é impressão em um público pequeno. Um
anunciante grande não compra isso, e um pequeno não paga o custo de operar.
Somando a isso que o projeto é acadêmico e não tem escala, **Ads não é um
modelo viável a curto prazo**, mesmo nas telas onde ele seria aceitável.

Isso não quer dizer que a ideia morra: quer dizer que ela depende de escala e
de uma parceria de varejo que hoje não existe.

## 3. LGPD

O que o app guarda por usuário: e-mail, tetos de gasto, itens comprados, preços
observados e histórico de compras.

Histórico de supermercado é mais revelador do que parece. Dá para inferir renda,
tamanho da família, restrição alimentar, religião e condição de saúde (diabético
compra adoçante, celíaco compra sem glúten). Isso aproxima o conjunto de dados
sensíveis do Art. 5º, II, ainda que item a item não seja.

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

### 4.2 Índice de preços agregado (B2B)

Vender ao varejo e à indústria um retrato anônimo de preço praticado por região.
Não é dado de usuário, não é espaço no app, não toca o ranking.

Depende de volume que não temos, e exige o cuidado de anonimização da seção 3.
Fica como horizonte, não como plano.

### 4.3 Indicação de varejo no fim da compra

Terminou a compra, o app oferece mandar a lista para um parceiro de entrega, e
cobra indicação. Acontece **depois** da decisão, a pessoa escolhe, e o
comparador segue intocado.

Depende de parceiro. É o complemento mais plausível para somar ao freemium.

### 4.4 Patrocínio sem ranking

Uma marca patrocina uma superfície de descoberta (o card da Home antes da
compra), sem nenhuma capacidade de entrar em comparação, ordenação ou sugestão
de troca. Receita baixa, risco baixo.

Serve mais como prova de conceito de Ads do que como receita.

## 5. Recomendação

1. **Adotar freemium como modelo principal.** É o único que alinha receita e
   confiança.
2. **Manter Ads como hipótese**, limitada a telas de descoberta e sem
   segmentação por histórico, e só depois de escala e parceria de varejo.
3. **Adotar uma regra de produto, escrita e inegociável:**

   > Nada que foi pago pode entrar em ranking, veredito ou sugestão de troca.

   Essa frase é o que separa "o app tem anúncio" de "o app mente". Ela precisa
   estar escrita em algum lugar que sobreviva à troca de equipe.

4. **Indicação de varejo no fim da compra** como complemento, quando houver
   parceiro.

## 6. Perguntas para a mesa

1. Aceitamos a regra do item 5.3 como limite de produto, ou alguém discorda?
2. Freemium como principal, ou a equipe prefere perseguir Ads mesmo com o
   problema de atribuição?
3. Se for freemium: quais funções ficam pagas? A lista da seção 4.1 é um
   palpite, não uma decisão.
4. Topamos um card patrocinado na Home antes de haver escala, só para exercitar
   o fluxo?
5. Quem leva a conversa de parceria de varejo, se é que vamos levar?

## 7. Decisão da equipe

> A preencher na reunião. Registrar data, quem estava, o que foi decidido e o
> que ficou de fora.

- **Data:**
- **Participantes:**
- **Decisão:**
- **Tasks que nascem disso:**
