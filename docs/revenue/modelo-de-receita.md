# Modelo de receita do Mercadô

Escrevi isso pra gente discutir na reunião, é a task #73. Não tem nada decidido
aqui, é o que eu entendi mexendo no código essa semana e o que eu acho que a
gente devia fazer. No fim deixei um espaço pra anotar o que a gente decidir.

> Versão 2. A primeira versão descartava anúncio e o pessoal me cobrou o
> porquê, com razão. Eu tinha analisado só venda direta de mídia e esqueci
> rede de anúncio, que é como app pequeno monetiza de verdade. Refiz a conta
> e mudei a recomendação. Deixei registrado porque a discordância foi o que
> consertou o documento.

## Resumo pra quem não vai ler tudo

Anúncio em tela de descoberta é o caminho mais fácil e eu recomendo começar
por ele. Assinatura entra depois, quando existir o que vender no plano pago.

O que eu continuo achando que não dá é anúncio dentro do comparador e da
substituição. Ali a ordem das opções é o produto, e vender a ordem é vender a
única coisa que a gente tem.

E tem uma coisa que vem antes de tudo isso, e que agora virou bloqueio de
verdade: o app coleta dado pessoal e não tem política de privacidade nem aceite
de termos em lugar nenhum. Fui procurar no cadastro e no login e não achei
nada. Com anúncio isso deixa de ser pendência e vira impedimento, porque o SDK
já começa a mandar identificador de aparelho pro Google no primeiro open.

## O que a gente vende hoje

Vale escrever porque todo o resto vem daqui.

A pessoa põe um teto, lê o código de barras na gôndola, confirma o preço que tá
vendo e acompanha o total subir. Quando fica na dúvida entre duas embalagens, o
comparador normaliza por medida e diz qual compensa.

No teste que fiz hoje com quatro arrozes de verdade, ele disse que o pacote de
5 kg a R$ 24,90 era o mais barato da prateleira. R$ 4,98 o quilo contra R$ 7,49
do pacote de 1 kg, que na etiqueta parecia três vezes mais barato.

Isso é o produto. Não é a lista, não é o histórico, não é a câmera. É dizer "o
que parece caro é o mais barato e eu te provo".

Três coisas que vêm junto disso:

A base de preço é privada de cada usuário. A API chama de "private price
observation" e ela nasce do que a pessoa viu ou comprou. Não é base de mercado,
a gente não pode vender nem usar pra rankear.

O app não tem checkout, não tem estoque e não conversa com varejo nenhum.

O contexto do projeto diz que pagamento da compra dentro do app tá fora do
objetivo. Isso é outra coisa, não tem a ver com cobrar pelo app. Tô falando
porque essa frase costuma ser usada pra encerrar discussão de assinatura, e ela
não fala disso.

## Sobre o Mercadô Ads

### Onde cabe e onde não cabe

O que resolveu quase tudo pra mim foi separar as telas em dois tipos: tela onde
a pessoa decide e tela onde ela só tá olhando.

Nas de decisão não cabe anúncio. Comparador, substituição, carrinho com itens,
adicionar produto.

Nas de descoberta cabe. Home antes de começar a compra, carrinho vazio e o fim
de uma compra concluída.

A que me enganou foi lista salva. Parece tela de navegação, mas lista é a
compra antes de acontecer. Anúncio ali muda o que a pessoa vai comprar e ela
nem percebe que decidiu. Então eu botaria lista como tela de decisão também.

### Por que anúncio no comparador não dá

Pensa em quem compraria esse espaço. Um anunciante só tem motivo pra pagar pra
aparecer no comparador quando ele não é o mais barato por medida. Se fosse, já
ia aparecer em cima de graça.

Ou seja, a única coisa que a gente teria pra vender ali é a capacidade de fazer
a pessoa escolher pior, que é exatamente o que o app existe pra evitar.

Alguém vai sugerir botar o selo "Patrocinado" e resolver. Eu acho que não
resolve, porque o problema não é o selo, é a ordem. A ordem das opções é o
produto. Se um card pago fica em cima mesmo marcado, o veredito vira anúncio
com cara de conselho, e isso é pior que anúncio assumido.

Na substituição em um toque é pior ainda, porque ali o app não tá sugerindo, tá
gastando o dinheiro da pessoa.

### Venda direta não dá, rede de anúncio dá

Essa parte eu tinha errado na primeira versão, então vou com calma.

Se a ideia for vender espaço direto pra Camil ou pro supermercado da esquina,
não funciona. Mídia de varejo se vende com prova de conversão e a gente não
prova nada: não processa a compra, não sabe se a pessoa pagou, não tem
integração com PDV. O único sinal que existe é "o item entrou no carrinho", que
a própria pessoa declarou. Fora que daria trabalho de time comercial que a
gente não tem.

Só que ninguém monetiza app pequeno assim. Monetiza plugando uma rede, AdMob na
prática. Aí some tudo o que eu listei como problema: não precisa vender, não
precisa provar conversão, não precisa parceiro, não precisa de ninguém no
comercial. Instala o SDK, escolhe onde o anúncio aparece e recebe por mil
impressões.

Era isso que eu não tinha considerado quando escrevi que anúncio não era
viável. Era venda direta que não é viável, e eu tratei como se fosse a mesma
coisa.

### O espaço já tá pronto no código

Descobri isso agora. A Home tem um `OfferCard` inteiro, com preço antigo, preço
novo e preço por quilo, atrás de uma chave `SHOW_SAMPLE_OFFER` que tá em
`false`. Fui eu que desliguei semana passada, porque era dado inventado
aparecendo como se fosse real.

Se a mesa quiser testar anúncio, é a forma mais barata que existe. A tela já
tá feita, é de descoberta e não mexe em ranking nenhum. Era só virar a chave e
pôr conteúdo de um parceiro de verdade.

## LGPD

### Isso vem antes de qualquer modelo

Procurei no cadastro e no login e não tem aceite de termos, não tem política de
privacidade, não tem tela de consentimento. O app pede e-mail, senha e teto de
gasto, e passa a guardar tudo o que a pessoa compra.

Isso é problema independente de receita e devia virar task sozinho. E qualquer
modelo que mexa com dado depende de resolver isso antes.

### O que o histórico entrega

O app guarda e-mail, teto, itens comprados, preços vistos e histórico de compra.

Histórico de supermercado fala mais da pessoa do que parece. Dá pra deduzir
renda, tamanho da família, restrição alimentar, religião e até condição de
saúde. Quem compra adoçante toda semana provavelmente é diabético, quem compra
sem glúten provavelmente é celíaco. O item sozinho não é dado sensível, mas a
dedução é, e a dedução é justamente a parte que tem valor pra anúncio.

Daí sai o seguinte.

Segmentar anúncio por histórico de compra precisa de consentimento específico e
destacado. Não dá pra enquadrar em legítimo interesse nem enfiar no meio dos
termos de uso.

Mandar dado pra anunciante é compartilhamento, com base legal, finalidade
declarada e registro.

Anúncio sem segmentação, o mesmo card pra todo mundo, não tem esse problema.
Vale menos e é bem mais simples.

E tem a parte da rede, que é onde isso deixa de ser teoria. AdMob serve anúncio
personalizado por padrão e manda identificador de aparelho pro Google. No
Brasil isso pede tela de consentimento antes do primeiro anúncio, com a opção
de recusar personalização e continuar usando o app. Dá pra configurar pra
servir só anúncio não personalizado, que é mais simples e rende menos.
Qualquer um dos dois caminhos precisa da política de privacidade que a gente
não tem.

Vender índice de preço agregado só se defende com anonimização de verdade, com
número mínimo de usuários e de lojas por recorte, senão dá pra reidentificar.

## As alternativas que eu vejo

### Assinatura

Era a minha recomendação na primeira versão. Continuo achando boa, só que
depois do anúncio, pelos motivos da seção da conta.

O grátis continua sendo o que faz o produto ser o produto: teto, carrinho,
comparador e substituição.

O pago seria o que depende de acumular dado e de conveniência. Histórico longo
com evolução de preço, aviso quando um item que você sempre compra subiu,
comparação entre compras, lista compartilhada com a família, exportar.

O que me convence é o incentivo. Quem paga é quem quer a verdade, então a
verdade continua sendo o produto. É o único modelo em que ganhar mais dinheiro
e dar um conselho melhor puxam pro mesmo lado.

Agora a parte chata, porque seria sacanagem eu detonar o anúncio e passar pano
pra minha própria sugestão.

O grátis fica com a proposta de valor inteira, então o que sobra pra vender é
acessório, e acessório vende mal.

Pior que isso: o público do Mercadô é gente preocupada em gastar menos. As
pessoas que mais querem o app são as que menos querem pagar por ele. Isso é
real e não some com texto bonito.

A única resposta honesta que eu consegui pensar é ancorar o preço na economia.
Se a assinatura custa menos do que a pessoa economiza numa compra só, ela se
paga. Só que pra mostrar a economia você precisa do histórico, que é
exatamente o que estaria no plano pago.

Essa circularidade era o que me travava. Com anúncio primeiro ela se resolve:
o anúncio paga enquanto a gente constrói o histórico, e aí o histórico passa a
ser argumento de venda da assinatura.

### Índice de preço agregado

Vender pro varejo e pra indústria um retrato anônimo de preço praticado por
região. Não é dado de usuário, não é espaço no app, não mexe no ranking.

Depende de um volume que a gente não tem e dos cuidados de anonimização que
falei em cima. Eu deixaria como horizonte, não como plano.

### Indicação de varejo no fim da compra

Acabou a compra, o app oferece mandar a lista pra um parceiro de entrega e cobra
indicação. É depois da decisão, a pessoa escolhe e o comparador continua
intocado.

Depende de parceiro, mas é o complemento mais plausível pra somar com a
assinatura.

### Patrocínio sem ranking

Uma marca patrocina aquele card da Home que já existe, sem nenhum poder de
entrar em comparação, ordenação ou sugestão de troca. Dá pouca receita e tem
pouco risco.

Serve mais como experimento do que como receita de verdade.

## A conta

Os valores de eCPM eu procurei, o resto é estimativa minha. Brasil fica entre
Tier 2 e Tier 3: intersticial por volta de US$ 2 a US$ 3,67, banner na faixa de
US$ 0,08 a US$ 0,80. Usei US$ 2,50 e US$ 0,30, dólar a R$ 5,40.

Supondo que a pessoa abre o app 4 vezes por mês (compra de supermercado é mais
ou menos semanal) e vê 2 anúncios por abertura:

| Usuários | Impressões/mês | Só banner | Com intersticial |
| -------- | -------------- | --------- | ---------------- |
| 3.400    | 27.200         | R$ 44     | R$ 367           |
| 34.000   | 272.000        | R$ 441    | R$ 3.672         |

E assinatura, supondo R$ 9,90 e 3% assinando:

| Usuários | Assinantes | Receita/mês |
| -------- | ---------- | ----------- |
| 3.400    | ~101       | R$ 1.000    |
| 34.000   | ~1.010     | R$ 10.000   |

No papel assinatura rende mais na mesma base. Mas tem três coisas que a tabela
não mostra e que pesam pro outro lado.

Anúncio monetiza todo mundo, assinatura monetiza 3%. E esses 3% são chute
otimista meu, ainda mais num público que entrou no app pra gastar menos.

Anúncio não precisa que a gente construa nada antes. A tela de descoberta já
existe, o card já existe. Assinatura precisa primeiro das funções pagas, que
não existem: histórico longo, aviso de preço, compartilhar lista. Só depois
disso dá pra cobrar, e aí ainda falta tela de planos e meio de cobrança.

Anúncio não tem atrito. Assinatura tem paywall, cartão e cancelamento.

Então a leitura mudou em relação ao que eu tinha escrito. Anúncio em tela de
descoberta é o que dá pra ligar primeiro e o que começa a render antes, mesmo
rendendo menos no teto.

## O que eu recomendo

Anúncio por rede, em tela de descoberta, como primeiro passo. É o que dá pra
ligar agora, não depende de ninguém de fora e monetiza todo mundo em vez de 3%.

Começar por banner nas telas de descoberta. Intersticial rende dez vezes mais e
eu não descartaria, mas ele para a pessoa no meio do caminho, então eu só
colocaria num ponto onde a tarefa já acabou, tipo depois de fechar a compra.
Nunca entre ler um produto e o próximo.

Assinatura continua fazendo sentido, só que depois. Ela precisa que existam as
funções pagas pra vender, e hoje não existem. Quando o histórico longo e o
aviso de preço estiverem prontos, a conversa volta, e aí os dois convivem: quem
assina para de ver anúncio.

Isso, aliás, resolve a circularidade que eu tinha achado na primeira versão. O
anúncio paga enquanto a gente constrói o histórico, e o histórico é o que
permite mostrar a economia que justifica a assinatura depois.

E a regra que eu mantenho inteira:

> Nada que foi pago entra em ranking, veredito ou sugestão de troca.

Essa frase é o que separa "o app tem anúncio" de "o app mente". Precisa estar
escrita em algum lugar que sobreviva à gente sair do projeto.

Indicação de varejo no fim da compra entra como complemento, quando tiver
parceiro.

E privacidade antes de tudo, que agora não é mais conselho e sim pré-requisito
técnico.

## Dá pra ver na tela

Montei um protótipo clicável junto, em `docs/prototype/receita.html`. Roda com
`npm run prototype` e abre em <http://localhost:5500/receita.html>, ou pelo IP
da rede se quiser ver no celular.

Tem as cinco telas que importam pra essa discussão e um botão pra alternar
entre "com anúncio" e "sem anúncio", que é o jeito mais rápido de cada um
julgar se incomoda ou não. O comparador está lá de propósito, sem anúncio
nenhum, pra ficar claro lado a lado onde eu estou dizendo que não entra.

## O que eu preciso que vocês respondam

1. A gente aceita a regra do "nada pago entra em ranking" como limite? Pra mim
   é o único ponto que eu brigaria pra manter.
2. Começa só com banner ou já põe intersticial depois de fechar a compra?
3. Lista salva entra como tela de anúncio? Eu acho que não, pelo motivo que
   escrevi, mas é discutível e eu posso estar sendo purista.
4. Assinatura fica pra quando? Depois do histórico longo, ou nem entra no
   escopo do semestre?
5. Quem pega a task de privacidade e termos de uso? Sem isso o anúncio não
   sobe.

## Tasks que nasceriam de cada decisão

Deixei pronto pra reunião não ter que inventar na hora.

Primeiro, e vale pra qualquer cenário: política de privacidade, termos de uso
e tela de consentimento no cadastro, com a parte de anúncio personalizado
separada do resto. E registrar aquela regra em algum lugar permanente.

Pro anúncio: escolher a rede, colocar o SDK, definir as telas de descoberta que
recebem o slot e marcar cada uma como publicidade. Dá pra aproveitar o
card de oferta que já existe no lugar de inventar componente novo.

Pra assinatura, quando chegar a hora: histórico longo e aviso de preço primeiro,
que são o que a gente venderia, depois o recorte grátis e pago, a tela de
planos e o meio de cobrança.

Se um dia for índice agregado: definir limiar de anonimização com o pessoal do
backend (tem a ver com a Backend #34) e verificar a base legal.

## Onde a regra está escrita

A regra do item acima saiu do papel e está em dois lugares que sobrevivem à
gente sair do projeto:

- [`AGENTS.md`](../../AGENTS.md), na raiz, que é o primeiro arquivo que
  alguém novo lê.
- `src/components/ui/ads/adPlacement.test.ts`, que quebra o build se um
  anúncio aparecer no comparador, na substituição, no adicionar produto, na
  revisão ou nas listas.

O teste lê o código-fonte das telas em vez de renderizá-las. Teste de render
passa no dia em que alguém põe o anúncio atrás de uma condição que por acaso
é falsa no teste; esse não.

## Decisão

Preencher na reunião.

- Data:
- Quem estava:
- O que foi decidido:
- Tasks que saíram:
