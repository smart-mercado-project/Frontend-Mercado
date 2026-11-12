# Registro de Testes de QA: Fluxo de Compra do App

Documento-base para a regressão do code freeze.

**User stories de origem:** US01, US02, US04, US06, US08, US20, US15, US16, US12 (UC020), US17 (UC021)
**Issues relacionadas:** [Backend-Mercado #13](https://github.com/smart-mercado-project/Backend-Mercado/issues/13) (fluxo de compras da Sprint 2), [Backend-Mercado #23](https://github.com/smart-mercado-project/Backend-Mercado/issues/23) (fluxo de compra ponta a ponta da Sprint 3), [Backend-Mercado #42](https://github.com/smart-mercado-project/Backend-Mercado/issues/42) (validação exploratória, fora do escopo deste documento)

## 1. Escopo

Este documento é o **registro formal e reproduzível** dos casos de teste dos fluxos do app: o que foi testado, com qual build e dispositivo, e se foi aprovado ou reprovado. Serve de base para a regressão do code freeze.

**Inclui**
- Uma tabela por fluxo: ID, pré-condição, passos, resultado esperado, resultado obtido, status, evidência, build e dispositivo, data e issue relacionada.
- Fluxos: cadastro com código de verificação, login, recuperação de senha, perfil e orçamento padrão, listas, iniciar e retomar compra, adicionar produto (código de barras, busca, histórico, etiqueta de prateleira), comparar e substituir, revisar e concluir.
- Testes já validados nas issues #13 e #23, registrados retroativamente.
- Toda falha registrada como issue do tipo **Bug**.

**Não inclui**
- Validação exploratória com capturas de tela e relato de inconsistências (issue #42).
- Implementação de testes automatizados.
- Funcionalidades que ainda não estão na `dev`.

**Dependências:** build atual da `dev` do app e API de staging.

**Como validar:** escolha um caso registrado e reproduza-o seguindo os passos.

---

## 2. Ambiente de teste

| Item | Valor |
|---|---|
| Build do app (`dev`) | dev@990b05e |
| API de staging | http://localhost:18080 / dev@990b05e |
| Dispositivos | Moto g17, versão do SO: Android 15;  Redmi note 9S, Versão do SO: Andorid 12; Galaxy A54, Versão do SO: Andorid 17   |
| Testador(es) | Rodrigo Silva da Luz |
| Período dos testes | 04/11/2026 - 11/11/2026 |

## 3. Legenda

**Status:** `Aprovado`, `Reprovado`, `Bloqueado`, `Não executado`
**Evidência:** link para captura de tela, vídeo ou log (guardar os arquivos em `docs/qa/evidence/`)
**Issue:** link para uma issue do GitHub do tipo **Bug** (obrigatório para todo `Reprovado`)
**Retro:** caso registrado retroativamente a partir das issues #13 / #23 ou do relatório diário da sessão de teste manual
**Origem exploratória:** falhas já relatadas na issue #42 devem apenas ser referenciadas aqui; o relato das inconsistências fica lá, e este documento registra o caso reproduzível e o resultado

---

## 4. Fluxos

### 4.1 Cadastro com código de verificação

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| SU-01 | Usuário não cadastrado | 1. Abrir o cadastro. 2. Preencher dados válidos. 3. Enviar. 4. Informar o código recebido. | Conta criada e verificada | TODO | Não executado | TODO | TODO | TODO | n/a |
| SU-02 | Usuário não cadastrado | Informar um código de verificação incorreto | Mensagem de erro, conta não verificada | TODO | Não executado | TODO | TODO | TODO | n/a |
| SU-03 | Usuário não cadastrado | Solicitar um novo código | Novo código enviado, código antigo invalidado | TODO | Não executado | TODO | TODO | TODO | n/a |

### 4.2 Login

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| SI-01 | Conta verificada existente | Entrar com credenciais válidas | Usuário chega à tela inicial | Usuário chega à tela inicial | Aprovado | TODO | dev@990b05e / Galaxy A54 | 04/11/2026 - 11/11/2026 | n/a |
| SI-02 | Conta verificada existente | Entrar com senha incorreta | Mensagem de erro, sem acesso | Mensagem de erro, sem acesso | Aprovado | TODO | dev@990b05e / Galaxy A54, Moto g17 | 04/11/2026 - 11/11/2026 | n/a
### 4.3 Recuperação de senha

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| PR-01 | Conta verificada existente | Solicitar recuperação, usar o código/link, definir nova senha e entrar | Login funciona somente com a nova senha | TODO | Não executado | TODO | TODO | TODO | n/a |

### 4.4 Perfil e orçamento padrão

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| PB-01 | Usuário logado | Editar os dados do perfil e salvar | Alterações persistem após reabrir o app | Alterações persistem | Aprovado | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 09/11/2026 | n/a |
| PB-02 | Usuário logado | Definir um orçamento padrão e iniciar uma nova compra | Compra inicia com o orçamento padrão aplicado | Compra inicia com o orçamento padrão aplicado | Aprovado | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 08/11/2026 | n/a |

### 4.5 Listas

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| LS-01 | Usuário logado | Criar uma lista e adicionar itens | Lista salva com seus itens | TODO | Aprovado | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 09/11/2026 | n/a |
| LS-02 | Lista existente | Editar e excluir uma lista | Alterações refletidas; lista excluída some | TODO | Aprovado | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 09/11/2026 | n/a |

### 4.6 Iniciar e retomar uma compra

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| SP-01 (Retro) | Usuário logado | Iniciar uma nova compra | Nova compra criada e aberta | Funciona conforme o esperado (sessão manual) | Aprovado | TODO | dev@990b05e/Moto g17 | 10/11/2026 | n/a |
| SP-02 | Compra em andamento | Fechar o app e reabrir | Usuário retoma a mesma compra com os itens preservados | Usuário retoma a mesma compra com os itens preservados | Aprovado | TODO | dev@990b05e/Moto g17 | 10/11/2026 | n/a |

### 4.7 Adicionar produto

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| AP-01 (Retro) | Compra aberta | Escanear um código de barras em ambiente com pouca luz | Código lido e produto adicionado | Código de barras lido com sucesso com pouca luz | Aprovado | TODO | dev@990b05e/Moto g17 | 04/11/2026 | n/a |
| AP-02 (Retro) | Compra aberta | Inserir um produto manualmente | Produto adicionado | Funciona corretamente | Aprovado | TODO | dev@990b05e/Moto g17 | 10/11/2026 | n/a |
| AP-03 (Retro) | Compra aberta | Selecionar e adicionar produtos do catálogo | Produtos aparecem na compra | Funciona conforme o esperado | Aprovado | TODO | dev@990b05e/Moto g17 | 04/11/2026 | n/a |
| AP-04 (Retro) | Compra aberta | Escanear produtos e conferir o nome identificado | Cada produto é identificado corretamente | Alguns produtos são identificados incorretamente como "Café Pilão" | **Reprovado** | TODO | dev@990b05e/Moto g17, Redmi note 9S | 04/11/2026 | `TODO: link da issue Bug` (incluir exemplo de código de barras) |
| AP-05 (Retro) | Produto já adicionado | Editar a quantidade do produto selecionado | Quantidade atualizada e total recalculado | Não é possível editar a quantidade | **Reprovado** | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | `TODO: link da issue Bug` |
| AP-06 | Compra aberta | Adicionar um produto por busca textual | Produto encontrado e adicionado | É possível adicionar produto por busca textual  | Aprovado | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |
| AP-07 | Histórico de compras existente | Adicionar um produto pelo histórico | Produto adicionado | TODO | Não executado | TODO | TODO | TODO | n/a |
| AP-08 | Compra aberta | Adicionar um produto pela etiqueta de prateleira | Produto e preço lidos e adicionados | TODO | Aprovado | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |

### 4.8 Comparar e substituir

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| CS-01 (Retro) | Produto na compra | Comparar produtos por preço por volume | Comparação correta e ordenada | Funciona conforme o esperado | Aprovado | TODO |	dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |
| CS-02 (Retro) | Produto na compra | Substituir por uma alternativa mais vantajosa | Produto substituído e total atualizado | Substituição funciona | Aprovado | TODO | 	dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |
| CS-03 (Retro) | Alternativa exibida | Verificar se a alternativa indica qual supermercado a oferece | Supermercado exibido | Supermercado ainda não é exibido (funcionalidade em desenvolvimento) | Bloqueado, funcionalidade ainda não adicionada | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |

### 4.9 Revisar e concluir

| ID | Pré-condição | Passos | Resultado esperado | Resultado obtido | Status | Evidência | Build / Dispositivo | Data | Issue |
|---|---|---|---|---|---|---|---|---|---|
| RC-01 (Retro) | Compra com itens | Abrir a tela de revisão e concluir a compra | Revisão correta; compra encerrada e salva | Funciona como previsto | Aprovado | TODO | dev@990b05e/Moto g17, Redmi note 9S| 09/11/2026 | n/a |
| RC-02 | Compra concluída | Abrir o histórico de compras | Compra concluída aparece com o total correto | Funcionna como o esperado | Aprovado | TODO | dev@990b05e/Moto g17, Redmi note 9S | 09/11/2026 | n/a |

---

## 5. Casos retroativos das issues #13 e #23

As issues não estavam acessíveis quando este documento foi elaborado (repositório privado). Adicione uma linha para cada caso validado em cada issue, associando-o às tabelas de fluxo da seção 4.

| Issue de origem | Caso validado | ID do teste associado | Resultado | Observações |
|---|---|---|---|---|
| #13 | Criação de lista e progresso | LS-01 | Aprovado | Teste manual |
| #13 | Início de compra | SP-01 | Aprovado | Fonte: daily / sessão manual. |
| #13 | Atualização da cesta (editar quantidade) | AP-05 | Reprovado | Fonte: daily. Não é possível editar a quantidade. Bug: TODO |
| #13 | Entrada de produto por código de barras | AP-01, AP-04 | AP-01 Aprovado; AP-04 Reprovado | Fonte: daily. AP-04 identifica alguns produtos como "Café Pilão". Bug: TODO |
| #13 | Entrada manual de produto | AP-02 | Aprovado | Fonte: daily / sessão manual. Data: TODO |
| #13 | Cesta acima do orçamento | AP-09 (novo) | Não executado | Criar o caso na seção 4.7 |
| #13 | Código de barras desconhecido | AP-10 (novo) | AP-10 Reprovado | Fonte: daily. AP-04 identifica alguns produtos como "Café Pilão". Bug: TODO |
| #13 | Permissão de câmera negada | AP-11 (novo) | Aprovado | Criar o caso na seção 4.7 |
| #23 | Iniciar ou retomar compra | SP-01, SP-02 | SP-01 Aprovado; SP-02 Aprovado | SP-01, SP-02 vem do daily.  |
| #23 | Entrada por scanner ou manual | AP-01, AP-02, AP-04 | AP-01 Aprovado; AP-02 Aprovado; AP-04 Reprovado | Fonte: daily |
| #23 | Alterações de item na cesta | AP-05 | Reprovado | Fonte: daily. Mesmo bug da #13 |
| #23 | Comparação de produtos | CS-01 | Aprovado | Fonte: daily / sessão manual |
| #23 | Substituição de produto | CS-02, CS-03 | CS-02 Aprovado; CS-03 pendente | CS-03: supermercado ainda não é exibido. Bloqueado |
| #23 | Revisão e finalização | RC-01, RC-02 | RC-01 Aprovado; RC-02 Aprovado | RC-01, RC-02 Sessão manual |
| #23 | Código de barras não reconhecido | AP-10 | AP-10 Reprovado | Mesmo caso da #13 |
| #23 | Permissão de câmera negada | AP-11 | AP-11 Aprovado | Mesmo caso da #13 |
| #23 | Falha de API ou rede | AP-12 (novo) | Não executado | Criar o caso na seção 4.7 |


## 6. Resumo das falhas

Toda falha precisa de uma issue Bug. Se a falha já foi reportada na #42, vincule a Bug correspondente e cite a #42 nas observações.

| ID do teste | Descrição resumida | Issue Bug | Severidade | Status |
|---|---|---|---|---|
| AP-04 | Produtos identificados incorretamente como "Café Pilão" | TODO: link da Bug | Alta | Aberta |
| AP-05 | Não é possível editar a quantidade de um produto selecionado | TODO: link da Bug | Média | Aberta |
| AP-10 | Código de barras desconhecido: TODO descrever a falha observada | TODO: link da Bug | TODO | Aberta |

**Não é falha:** CS-03 (supermercado não exibido) está `Bloqueado`, pois a funcionalidade ainda está em desenvolvimento. Não exige Bug.


## 7. Checklist de conclusão

- [ ] Todo fluxo na `dev` tem casos registrados com resultado
  - Falta: SU-01, SU-02, SU-03, PR-01, AP-07, AP-09 e AP-12 (todos `Não executado`).
- [ ] Todo `Reprovado` está vinculado a uma issue Bug
  - Falta: Bugs de AP-04, AP-05 e AP-10, com links nas seções 4 e 6.
- [ ] Build e dispositivos preenchidos (seção 2 e em cada linha)
  - Falta: Build / Dispositivo nas linhas sem execução; confirmar a API de staging (hoje `localhost`).
- [ ] Casos das issues #13 e #23 registrados (seção 5)
  - Falta: criar AP-09 a AP-12 na seção 4.7 e corrigir a observação do AP-10.
- [ ] Um revisor reproduziu pelo menos um caso registrado a partir dos passos
  - Falta: pedir a outra pessoa que reproduza um caso e anotar quem e quando.