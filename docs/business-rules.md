# Regras de negócio

## Contexto

- **Cenário atual:** hoje, uma empresa administra a quantidade de produtos em seus estoques, de cada filial, de forma manual, através de folhas, e-mails e mensagens no WhatsApp.
- **Ideia:** criar um aplicativo que facilite e automatize o processo de inserção e remoção de produtos no estoque.

## Modelo do SaaS

- O aplicativo será um SaaS multi-tenant white-label.
- Cada tenant é uma empresa.
- Cada empresa tem várias filiais.
- As filiais podem ser agrupadas para fins de métricas (ex.: regional).
- Uma filial pertence a no máximo um grupo.
- **White-label:**
  - Cada empresa personaliza logo, cores e nome do app. Quem configura: ADMIN.
  - Cada empresa tem um subdomínio próprio, definido pelo SUPER_ADMIN ao cadastrar a empresa.

## Papéis

- Os papéis herdam permissões, nesta ordem: OPERATOR → BACK_OFFICE → BRANCH_ADMIN → ADMIN → SUPER_ADMIN.
- **SUPER_ADMIN:** gerenciar o cadastro das empresas e criar o ADMIN de cada empresa. Por herança, pode fazer tudo em qualquer empresa.
- **ADMIN:** gerenciar o cadastro das filiais, dos grupos de filiais, dos produtos a nível de empresa e das marcas a nível de empresa; configurar o white-label; fazer transferências entre filiais.
- **BRANCH_ADMIN:** gerenciar o cadastro de clientes, produtos, marcas e usuários da filial; definir o estoque mínimo dos produtos da filial.
- **BACK_OFFICE:** acompanhar o fluxo dos pedidos (aprovar/reprovar) e dar entrada/saída no estoque dos produtos no aplicativo.
- **OPERATOR:** criar pedido, selecionando 1 cliente, N produtos e escrevendo em um campo de observação opcional; acompanhar os pedidos criados.

### Criação de usuários

- Um papel só cria usuários com papéis abaixo do seu. Nunca cria usuário do mesmo papel.
- SUPER_ADMIN cria o ADMIN de cada empresa.
- ADMIN cria BRANCH_ADMIN, BACK_OFFICE e OPERATOR.
- BRANCH_ADMIN cria BACK_OFFICE e OPERATOR, na própria filial.
- BACK_OFFICE e OPERATOR não gerenciam usuários.

## Usuários e acesso

- Campos do usuário: código, nome, e-mail e CPF.
- Usuário pode existir em mais de uma filial.
- Usuário pode ter papéis diferentes em cada filial.
- Login via e-mail e senha.
- Recuperação de senha por e-mail.
- O mesmo e-mail pode ter contas em mais de uma empresa (uma conta por empresa).
- O OPERATOR precisa trabalhar offline.
- **Seleção de filial:**
  - Toda operação de filial é feita na filial selecionada.
  - Usuário em mais de uma filial escolhe a filial e pode alternar entre elas dentro do app.
  - Usuário em uma só filial entra direto nela, sem seletor de filial.
  - O ADMIN vê todas as filiais da empresa e também trabalha no contexto da empresa, sem filial selecionada.
  - O SUPER_ADMIN vê todas as empresas e, dentro de uma empresa, age como o ADMIN.

## Cadastros

- **Código:** todo cadastro (grupo, filial, marca, produto, cliente, usuário) tem um código numérico obrigatório, escolhido pelo usuário.
  - Único dentro da empresa, por tipo de cadastro.
  - É o identificador mostrado na interface e usado na planilha de importação.
  - Renomear um cadastro não muda o código.
  - Ao cadastrar no app, o campo já vem preenchido com o próximo código livre (maior código + 1). O usuário pode trocar.

### Filiais e grupos

- Campos da filial: código, nome, endereço, CNPJ (opcional) e grupo (opcional).
- Campos do grupo: código e nome.

### Produtos e marcas

- Produto e marca podem ser a nível de empresa ou a nível de filial.
- Produto a nível de empresa aparece automaticamente em todas as filiais. A filial não pode desativá-lo.
- Produto a nível de empresa só pode usar marca a nível de empresa.
- Produto a nível de filial pode usar marca a nível de empresa ou da mesma filial.
- Campos da marca: código, nome e imagem.
- Campos do produto: código, nome, marca (obrigatória), descrição, dimensões (texto livre) e imagem.

### Clientes

- Cliente existe só a nível de filial.
- Campos: código, CNPJ, razão social, nome fantasia, endereço (CEP, logradouro, número, complemento, bairro, cidade, UF) e contato (nome, telefone, e-mail).
- Dentro da mesma empresa, um CNPJ só pode estar cadastrado em uma filial. Uma filial não pode atender cliente de outra filial.
- O OPERATOR vê todos os clientes da filial, mas não pode cadastrar cliente.

## Estoque

- Cada filial tem um estoque.
- Cada produto tem um único endereço dentro do estoque de cada filial.
- As quantidades são controladas em unidades.
- **Quantidade disponível:** saldo menos a quantidade reservada por pedidos.
- **Entrada:** feita pelo BACK_OFFICE. Não registra NF, lote, validade nem custo.
- **Saída manual:** feita pelo BACK_OFFICE, com justificativa obrigatória. Motivos iniciais: perda, quebra, ajuste de inventário. Só pode sair a quantidade disponível.
- Não haverá contagem de inventário periódica.
- **Transferência entre filiais:** feita pelo ADMIN, com justificativa obrigatória. É imediata: sai da origem e entra no destino na hora. A filial de destino não confirma o recebimento. Só pode ser transferida a quantidade disponível na origem.
- **Estoque mínimo:**
  - Definido por produto e por filial, pelo BRANCH_ADMIN.
  - O alerta dispara quando a quantidade disponível fica abaixo do mínimo.
  - O alerta dispara só no momento em que a quantidade cruza o mínimo, não a cada movimentação abaixo dele.
  - O alerta vai para o BRANCH_ADMIN e o BACK_OFFICE.

## Pedidos

### Criação e reserva

- Cada pedido tem um número legível, sequencial por filial.
- O pedido tem só quantidades (em unidades), sem preço ou valor.
- A criação do pedido reserva a quantidade.
- O pedido só pode ser criado com quantidade disponível para reserva.
- **Pedido criado offline:** reserva o estoque só ao sincronizar.
  - Itens sem estoque nesse momento continuam no pedido, sem reserva, com status "indisponível por falta de estoque". Assim o OPERATOR não pensa que esqueceu de adicioná-los.
  - Se entrar estoque antes da aprovação, o item indisponível pode ser aprovado. A aprovação verifica o estoque e reserva e baixa o item na hora.
  - Se nenhum item tiver estoque, o pedido é cancelado com justificativa automática, visível para o OPERATOR em "Meus pedidos".
- O OPERATOR pode editar o pedido antes da aprovação.
- Se o OPERATOR editar o pedido offline e ele for aprovado antes da sincronização, a edição é recusada e o OPERATOR é notificado.

### Fluxo de status

1. **Aguardando aprovação:** pedido criado.
2. **Em separação:** aprovado pelo BACK_OFFICE. Ou **Reprovado** (fim).
3. **Em trânsito:** sinalizado pelo BACK_OFFICE.
4. **Entregue** (fim): cliente confirma o recebimento. Ou **Retornado** (fim): cliente recusa o pedido; exige justificativa e os produtos voltam ao estoque.

**Cancelado** (fim): pode acontecer em qualquer status que não seja final. Regras em [Cancelamento](#cancelamento).

O cliente não usa o app. O BACK_OFFICE registra "entregue" ou "retornado".

Não existe retorno parcial: o cliente recebe ou recusa o pedido inteiro.

### Aprovação e reprovação

- O estoque é reduzido quando o BACK_OFFICE aprova o pedido.
- A aprovação pode ser parcial, item a item. Um pedido pode ser finalizado com alguns produtos que não serão entregues por algum motivo.
- Na aprovação parcial, o BACK_OFFICE também pode reduzir a quantidade de um item (ex.: de 10 para 5, se só houver 5 em estoque).
- Na aprovação parcial, os itens e as quantidades não aprovados liberam a reserva.
- A reprovação exige motivo e libera a reserva.
- Pedido reprovado não pode ser editado nem reenviado. O OPERATOR cria outro pedido.

### Cancelamento

- O OPERATOR pode cancelar até antes da aprovação.
- Se o OPERATOR cancelar o pedido offline e ele for aprovado antes da sincronização, o cancelamento é recusado e o OPERATOR é notificado.
- O BACK_OFFICE pode cancelar pedido em qualquer status que não seja final (Entregue, Retornado, Reprovado ou Cancelado).
- O cancelamento exige justificativa e devolve os produtos ao estoque (inclusive depois da aprovação).

### Notificações

- **OPERATOR** recebe push notification:
  - a cada mudança de status dos seus pedidos;
  - quando uma edição ou um cancelamento feito offline é recusado na sincronização.
- **BACK_OFFICE** recebe push notification:
  - de pedido novo (aguardando aprovação);
  - de alerta de estoque mínimo.
- **BRANCH_ADMIN** recebe push notification de alerta de estoque mínimo.

## Migração de dados

- Os dados atuais são importados no app a partir de uma planilha Excel (`.xlsx`): grupos de filiais, filiais, marcas, produtos, estoque, clientes e usuários.
- Quem importa: ADMIN.
- O template é baixado do app, com cabeçalhos fixos, uma linha de exemplo por aba e listas suspensas (Papel; UF).
- As abas são processadas nesta ordem: Grupos → Filiais → Marcas → Produtos → Estoque → Clientes → Usuários.
- As referências entre abas usam o código do cadastro. Exemplo: a coluna Marca da aba Produtos recebe o código da marca.
- Coluna Filial vazia significa cadastro a nível de empresa.
- **Tudo ou nada:** a planilha inteira é validada antes de gravar. Se houver erro, nada é gravado e o app mostra aba, linha, coluna e motivo de cada erro.
- **Upsert:** linha cujo código já existe atualiza o cadastro, inclusive o nome; senão, cria. Assim as filiais não precisam existir antes e a planilha pode ser reimportada.
- A importação nunca exclui: cadastros ausentes da planilha continuam no app.
- Imagens de produtos e marcas não vão na planilha. São enviadas depois, no app.

### Abas do template

`*` = obrigatório.

- **Grupos** (chave: código): Código*, Nome*.
- **Filiais** (chave: código): Código*, Nome*, Grupo, CNPJ, CEP, Logradouro, Número, Complemento, Bairro, Cidade, UF.
- **Marcas** (chave: código): Código*, Nome*, Filial.
- **Produtos** (chave: código): Código*, Nome*, Marca*, Filial, Descrição, Dimensões.
  - A marca precisa ser da empresa ou da mesma filial do produto. Produto da empresa só aceita marca da empresa.
- **Estoque** (chave: filial + produto): Filial*, Produto*, Quantidade*, Endereço no estoque, Estoque mínimo.
  - O produto precisa ser da empresa ou da mesma filial.
  - A quantidade importada vira o saldo do produto na filial e fica registrada no histórico de movimentações.
  - A quantidade não pode ficar abaixo da quantidade já reservada por pedidos.
- **Clientes** (chave: código): Código*, Filial*, CNPJ*, Razão social*, Nome fantasia, CEP, Logradouro, Número, Complemento, Bairro, Cidade, UF, Contato, Telefone, E-mail.
- **Usuários** (chave: código + filial): Código*, Nome*, E-mail*, CPF*, Filial*, Papel*.
  - Uma linha por filial do usuário, já que o papel pode variar por filial. Código, nome, e-mail e CPF se repetem nas linhas do mesmo usuário.
  - Papéis aceitos: BRANCH_ADMIN, BACK_OFFICE e OPERATOR. O ADMIN é criado pelo SUPER_ADMIN, fora da planilha.
  - A planilha não tem senha. Usuário novo recebe um e-mail para definir a senha (mesmo fluxo da recuperação de senha).

## Volume esperado

- Estimativa inicial: cerca de 10 filiais, 100 usuários e 30 pedidos por dia.

## LGPD

- O cliente não definiu requisitos de LGPD.

## Relatórios (futuro)

- O BRANCH_ADMIN poderá acessar uma tela de relatórios com gráficos e insights. Exemplos: produto mais vendido, cliente que mais pede.
- Relatórios que cruzam filiais, como vendas por regional (grupo de filiais), são vistos só pelo ADMIN.

## Features sugeridas

- Mostrar pedido sugerido para o cliente. Exemplo: o cliente sempre pede X unidades, que não suprem o mês inteiro; então, sugerir X + 100 na criação do pedido.
