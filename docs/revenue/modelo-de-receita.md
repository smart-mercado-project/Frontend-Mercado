# Modelo de receita do Mercadô

Escrevi isso pra gente discutir na reunião, é a task #73. Não tem nada decidido
aqui, é o que eu entendi mexendo no código essa semana e o que eu acho que a
gente devia fazer. No fim deixei um espaço pra anotar o que a gente decidir.

## Resumo pra quem não vai ler tudo

Nenhum modelo de receita vai dar dinheiro na escala que a gente tem hoje. Nem
anúncio nem assinatura. Fiz a conta e botei mais pra baixo.

Então a pergunta não é qual rende mais, é qual a gente consegue adotar sem
estragar o produto enquanto não rende nada. Anúncio dentro do comparador
estraga. Assinatura não. É por isso que eu recomendo assinatura.

E tem uma coisa que vem antes de tudo isso: o app coleta dado pessoal e não tem
política de privacidade nem aceite de termos em lugar nenhum. Fui procurar no
cadastro e no login e não achei nada.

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

### Quem compraria, e com que prova

Os candidatos óbvios são indústria (Camil, Tio João, 3 Corações) e supermercado.

O problema é que mídia de varejo se vende com prova de conversão e a gente não
consegue provar nada. Não processa a compra, então não sabe se a pessoa pagou.
Não tem integração com PDV nem com estoque. O único sinal que existe é "o item
entrou no carrinho do app", que a própria pessoa declarou e não vira nota
fiscal.

Sem isso sobra vender impressão pra um público pequeno. Anunciante grande não
compra e pequeno não paga o custo de operar. Então anúncio não é viável a curto
prazo nem nas telas onde ele seria aceitável.

Isso não mata a ideia, só quer dizer que ela depende de escala e de uma parceria
com varejo que hoje não existe.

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

Vender índice de preço agregado só se defende com anonimização de verdade, com
número mínimo de usuários e de lojas por recorte, senão dá pra reidentificar.

## As alternativas que eu vejo

### Assinatura

Essa é a que eu recomendo.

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
exatamente o que estaria no plano pago. Fica meio circular e eu não sei
resolver isso sozinho, por isso tô trazendo.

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

Os números abaixo são chute meu, não pesquisa. Botei só pra gente calibrar a
conversa.

Supondo assinatura a R$ 9,90 por mês e 3% dos usuários ativos assinando:

| Receita por mês | Assinantes | Usuários ativos |
| --------------- | ---------- | --------------- |
| R$ 1.000        | ~101       | ~3.400          |
| R$ 10.000       | ~1.010     | ~34.000         |

Anúncio precisa de ordem de grandeza parecida ou maior, com a desvantagem de
depender de alguém querer comprar sem prova de conversão.

Pra mim a leitura é essa: receita não é o problema que a gente resolve agora,
porque nenhum dos dois resolve agora. O que dá pra decidir hoje é qual caminho
não cobra um preço do produto enquanto a escala não chega. No caso do anúncio
no comparador, esse preço é o produto inteiro.

## O que eu recomendo

Assinatura como modelo principal, com os limites que eu admiti ali em cima.

Anúncio fica como hipótese, só em tela de descoberta, sem segmentar por
histórico, e só depois de ter escala e parceria de varejo.

E uma regra escrita, que eu acho que devia ser inegociável:

> Nada que foi pago entra em ranking, veredito ou sugestão de troca.

Essa frase é o que separa "o app tem anúncio" de "o app mente". Precisa estar
escrita em algum lugar que sobreviva à gente sair do projeto.

Indicação de varejo no fim da compra entra como complemento, quando tiver
parceiro.

E resolver privacidade antes de qualquer coisa, independente do que a gente
escolher.

## O que eu preciso que vocês respondam

1. A gente aceita a regra do "nada pago entra em ranking" como limite?
2. Assinatura como principal, mesmo com aquela tensão de o nosso público ser
   justamente quem menos quer pagar?
3. Se for assinatura, o que fica pago? A lista que eu fiz é chute.
4. A gente vira a chave do card patrocinado da Home antes de ter escala, só pra
   exercitar o fluxo?
5. Alguém topa levar conversa de parceria com varejo?
6. Quem pega a task de privacidade e termos de uso?

## Tasks que nasceriam de cada decisão

Deixei pronto pra reunião não ter que inventar na hora.

Em qualquer cenário: política de privacidade, termos de uso e tela de
consentimento no cadastro, e registrar aquela regra em algum lugar permanente.

Se for assinatura: definir o recorte grátis e pago, desenhar a tela de planos,
fazer as telas de histórico longo e aviso de preço (que são a matéria-prima do
plano pago) e escolher como cobrar.

Se for anúncio: ligar o card da Home com conteúdo real e rótulo explícito,
definir em contrato o que é vendável e o que nunca entra em ranking, e decidir
qual métrica a gente entrega já que conversão não tem.

Se for índice agregado: definir limiar de anonimização com o pessoal do backend
(tem a ver com a Backend #34) e verificar a base legal do compartilhamento.

## Decisão

Preencher na reunião.

- Data:
- Quem estava:
- O que foi decidido:
- Tasks que saíram:
