# Protótipo de UX — proposta de fluxo

Protótipo clicável da repaginada de UI/UX, feito como referência para discutir o
fluxo antes de virar task. **Não faz parte do app**: é uma página estática, sem
dependência nenhuma, que usa os mesmos tokens de `src/theme` para parecer o
produto de verdade.

## O que tem aqui

- `index.html`: o protótipo do fluxo, que é o que o `npm run prototype` abre.
- `receita.html`: onde a receita aparece no app, complemento da task #73.
  Abre em `/receita.html` com o mesmo servidor.

## Como abrir

```bash
npm run prototype
```

Ou, no Windows, dois cliques em `abrir-prototipo.cmd`.

O terminal mostra dois endereços: um para este computador e outro para abrir no
celular, no mesmo Wi-Fi. A porta padrão é 5500 — se estiver ocupada, use outra
com `PORT=5501 npm run prototype`.

Também dá para abrir o `index.html` direto no navegador; só o acesso pelo
celular é que precisa do servidor.

## O que tem dentro

20 telas, cobrindo as 31 do Figma:

| Grupo        | Telas do protótipo                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------- |
| Autenticação | Login, Criar conta, Código, Boas-vindas, Recuperar, Nova senha                                     |
| Compra       | Home, Home sem compra, Nova compra, Adicionar produto, Carrinho, Cesta vazia, Finalizar, Concluída |
| Listas       | Listas, Criar lista, Usar lista                                                                    |
| Outros       | Perfil, Histórico, Comparador                                                                      |

No computador, um painel ao lado explica o que muda em cada tela e mostra
quantas superfícies a tarefa custa hoje contra a proposta. No celular, o botão
**☰** no canto troca de tela.

O painel **Simular estado** alcança de propósito os estados que a demo precisa
mostrar: leitura com e sem catálogo, câmera negada, busca sem resultado,
estouro do teto, carregando, erro e modo offline.

## As fusões que a proposta propõe

Estas são as decisões que valem revisão, porque apagam telas que existem no
protótipo do Figma:

- **Adicionar produto**: câmera, busca e formulário viram uma tela só. Digitar
  um produto cai de 6 superfícies para 2.
- **Histórico**: as quatro telas (23 a 26) viram uma. Sem gráfico: o resumo é
  um total e três frases, cada uma com um número, para entrar, entender e sair.
  Categorias e comparação ficam como links no rodapé, para quem quiser o detalhe.
- **Perfil**: as telas 17 e 18 viram uma, com o teto padrão editável no lugar.
- **Cadastro**: as quatro etapas viram uma, e o teto inicial fica opcional.
- **Recuperar senha**: três telas viram duas, juntando código e nova senha.
