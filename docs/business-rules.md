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

## Papéis

- Os papéis herdam permissões, nesta ordem: OPERATOR → BACK_OFFICE → BRANCH_ADMIN → ADMIN → SUPER_ADMIN.
- **SUPER_ADMIN:** gerenciar o cadastro das empresas e criar os usuários ADMIN e BRANCH_ADMIN (inclusive o primeiro ADMIN de cada empresa). Por herança, pode fazer tudo em qualquer empresa.
- **ADMIN:** gerenciar o cadastro das filiais, dos grupos de filiais, dos produtos a nível de empresa e das marcas a nível de empresa; fazer transferências entre filiais.
- **BRANCH_ADMIN:** gerenciar o cadastro de clientes, produtos, marcas e usuários da filial; definir o estoque mínimo dos produtos da filial.
- **BACK_OFFICE:** acompanhar o fluxo dos pedidos (aprovar/reprovar) e dar entrada/saída no estoque dos produtos no aplicativo.
- **OPERATOR:** criar pedido, selecionando 1 cliente, N produtos e escrevendo em um campo de observação opcional; acompanhar os pedidos criados.

## Usuários e acesso

- Usuário pode existir em mais de uma filial.
- Usuário pode ter papéis diferentes em cada filial.
- Login via e-mail.
- O OPERATOR precisa trabalhar offline.
- O usuário seleciona uma filial para usar o app e pode alternar entre filiais dentro do app. Toda operação é feita na filial selecionada.

## Cadastros

### Produtos e marcas

- Produto e marca podem ser a nível de empresa ou a nível de filial.
- Produto a nível de empresa aparece automaticamente em todas as filiais. A filial não pode desativá-lo.
- Produto a nível de filial pode usar marca a nível de empresa ou de filial.

### Clientes

- Cliente existe só a nível de filial.
- Campos: CNPJ, razão social, nome fantasia, endereço, contato.
- Dentro da mesma empresa, um CNPJ só pode estar cadastrado em uma filial. Uma filial não pode atender cliente de outra filial.
- O OPERATOR vê todos os clientes da filial, mas não pode cadastrar cliente.

## Estoque

- Cada filial tem um estoque.
- Cada produto tem um único endereço dentro do estoque de cada filial.
- As quantidades são controladas em unidades.
- **Entrada:** feita pelo BACK_OFFICE. Não registra NF, lote, validade nem custo.
- **Saída manual:** feita pelo BACK_OFFICE, com justificativa obrigatória. Motivos iniciais: perda, quebra, ajuste de inventário.
- Não haverá contagem de inventário periódica.
- **Transferência entre filiais:** feita pelo ADMIN, com justificativa obrigatória. É imediata: sai da origem e entra no destino na hora. A filial de destino não confirma o recebimento.
- **Estoque mínimo:**
  - Definido por produto e por filial, pelo BRANCH_ADMIN.
  - O alerta vai para o BRANCH_ADMIN e o BACK_OFFICE.
  - O cálculo considera a quantidade reservada.

## Pedidos

### Criação e reserva

- O pedido tem só quantidades (em unidades), sem preço ou valor.
- A criação do pedido reserva a quantidade.
- O pedido só pode ser criado com quantidade disponível para reserva.
- **Pedido criado offline:** reserva o estoque só ao sincronizar.
  - Itens sem estoque nesse momento continuam no pedido, com status "indisponível por falta de estoque". Assim o OPERATOR não pensa que esqueceu de adicioná-los.
  - Se entrar estoque antes da aprovação, o item indisponível volta a ficar disponível. O estoque é verificado no momento da aprovação.
  - Se nenhum item tiver estoque, o pedido é cancelado com justificativa automática, visível para o OPERATOR em "Meus pedidos".
- O OPERATOR pode editar o pedido antes da aprovação.

### Fluxo de status

1. **Aguardando aprovação:** pedido criado.
2. **Em separação:** aprovado pelo BACK_OFFICE. Ou **Reprovado** (fim).
3. **Em trânsito:** sinalizado pelo BACK_OFFICE.
4. **Entregue:** cliente confirma o recebimento. Ou **Retornado:** cliente cancela; exige justificativa e os produtos voltam ao estoque.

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
- O BACK_OFFICE pode cancelar a qualquer momento, exceto pedido já entregue.
- O cancelamento exige justificativa e devolve os produtos ao estoque (inclusive depois da aprovação).

### Notificações

- O OPERATOR recebe push notification a cada mudança de status do pedido.
- O BACK_OFFICE recebe push notification de pedido novo (aguardando aprovação).

## Relatórios (futuro)

- O BRANCH_ADMIN poderá acessar uma tela de relatórios com gráficos e insights. Exemplos: produto mais vendido, cliente que mais pede.
- Relatórios que cruzam filiais, como vendas por regional (grupo de filiais), são vistos só pelo ADMIN.

## Features sugeridas

- Mostrar pedido sugerido para o cliente. Exemplo: o cliente sempre pede X unidades, que não suprem o mês inteiro; então, sugerir X + 100 na criação do pedido.
