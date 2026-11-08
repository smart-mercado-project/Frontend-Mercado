# Regras do Mercadô

Coisas que valem para qualquer um que mexa neste repositório, pessoa ou
ferramenta, e que não dá para deduzir lendo o código.

## Nada pago entra em ranking, veredito ou sugestão de troca

O produto é dizer qual embalagem compensa por medida, e provar. Um anunciante
só tem motivo para pagar por espaço no comparador quando ele **não** é o mais
barato: a única coisa que haveria para vender ali é a capacidade de fazer a
pessoa escolher pior.

Selo de "Patrocinado" não resolve, porque o problema não é o selo, é a ordem.
Um card pago em cima, mesmo marcado, transforma o veredito em anúncio com cara
de conselho.

Na prática:

- Anúncio só em tela de descoberta: início antes da compra, carrinho vazio e
  compra concluída.
- Nunca no comparador, na substituição, no carrinho com itens, no adicionar
  produto, na revisão nem nas listas salvas.
- `src/components/ui/ads/adPlacement.test.ts` quebra o build se isso for
  desrespeitado. Se o teste te atrapalhar, a conversa é aqui, não no teste.

A íntegra do raciocínio está em [`docs/revenue/modelo-de-receita.md`](docs/revenue/modelo-de-receita.md).

## Anúncio não é personalizado

Nenhum anúncio usa o histórico de compras para segmentar, e esse histórico
nunca vai para a rede. É o que a política de privacidade promete em
`src/content/legal.ts`, e é cumprido no `AdSlot` com
`requestNonPersonalizedAdsOnly`.

## Identificador real de anúncio não entra no repositório

O padrão em todo lugar é a unidade de teste pública do Google. As reais
chegam por variável de ambiente no build de release. Unidade real commitada
serve anúncio de verdade para quem roda o app do código-fonte e conta os
toques como receita, que é como uma conta do AdMob é encerrada.

## A política descreve o que o código faz

Se o comportamento mudar, o texto em `src/content/legal.ts` muda junto e o
`LEGAL_VERSION` sobe. Política que descreve errado é pior do que não ter.
