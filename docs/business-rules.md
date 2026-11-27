# Regras de negócio

## Contexto

- **Cenário atual:** hoje, uma empresa administra a quantidade de produtos em seus estoques, de cada filial, de forma manual, através de folhas, e-mails e mensagens no WhatsApp.
- **Ideia:** criar um aplicativo que facilite e automatize o processo de inserção e remoção de produtos no estoque.

## Modelo do SaaS

- O aplicativo será um SaaS multi-tenant white-label.
- Cada tenant é uma empresa.
- Campos da empresa: razão social, nome fantasia, CNPJ, subdomínio e status (ativa ou suspensa).
- Cada empresa tem várias filiais.
- As filiais podem ser agrupadas para fins de métricas (ex.: regional).
- Uma filial pertence a no máximo um grupo.
- **Subdomínio:**
  - Cada empresa tem um subdomínio próprio, definido pelo SUPER_ADMIN ao cadastrar a empresa.
  - O subdomínio não pode ser alterado depois. A troca mudaria a origem do app: o PWA instalado, o push e os pedidos offline ainda não enviados se perderiam.
  - Formato: letras minúsculas, números e hífen; de 3 a 63 caracteres; sem hífen no início nem no fim.
- **White-label:**
  - Cada empresa personaliza logo, nome do app, cor primária, cor secundária, favicon e ícone do PWA. Quem configura: ADMIN.
  - As cores do modo escuro são geradas automaticamente a partir das cores escolhidas.
  - Os e-mails (primeiro acesso, recuperação de senha) saem com o logo e o nome do app da empresa.
- **Suspensão e exclusão:** o SUPER_ADMIN pode suspender ou excluir uma empresa.
  - Com a empresa suspensa, ninguém faz login e quem já está logado não consegue operar.
  - A exclusão é lógica (soft delete): a empresa some do app, mas os dados e as imagens são mantidos.
- Cobrança e planos estão fora de escopo.

## Papéis

- Os papéis herdam permissões, nesta ordem: OPERATOR → BACK_OFFICE → BRANCH_ADMIN → ADMIN → SUPER_ADMIN.
- **SUPER_ADMIN:** gerenciar o cadastro das empresas e os ADMINs de cada empresa. Por herança, pode fazer tudo em qualquer empresa.
- **ADMIN:** gerenciar o cadastro das filiais, dos grupos de filiais, dos produtos a nível de empresa e das marcas a nível de empresa; configurar o white-label; fazer transferências entre filiais; gerenciar os motivos de saída manual; importar a planilha; consultar a auditoria.
- **BRANCH_ADMIN:** gerenciar o cadastro de clientes, produtos, marcas e usuários da filial; definir o estoque mínimo dos produtos da filial.
- **BACK_OFFICE:** acompanhar o fluxo dos pedidos (aprovar/reprovar, avançar e desfazer status); dar entrada/saída no estoque dos produtos no aplicativo; definir o endereço dos produtos no estoque; consultar o histórico de movimentações e os produtos abaixo do mínimo.
- **OPERATOR:** criar pedido, selecionando 1 cliente, N produtos e escrevendo em um campo de observação opcional; acompanhar os próprios pedidos; consultar o histórico de pedidos de um cliente.

### Gestão de usuários

- Um papel só gerencia usuários com papéis abaixo do seu. Nunca gerencia usuário do mesmo papel.
- Gerenciar é criar, editar (nome, e-mail, CPF e papel), remover da filial, desativar e reativar.
- SUPER_ADMIN gerencia os ADMINs de cada empresa.
  - Uma empresa pode ter mais de um ADMIN.
  - A empresa precisa ter sempre pelo menos 1 ADMIN ativo.
- ADMIN gerencia BRANCH_ADMIN, BACK_OFFICE e OPERATOR.
- BRANCH_ADMIN gerencia BACK_OFFICE e OPERATOR, na própria filial:
  - Ao cadastrar um e-mail que já existe na empresa, o usuário existente é vinculado à filial.
  - Só altera o papel do usuário na própria filial.
  - Nome, e-mail e CPF são da conta, não da filial. O BRANCH_ADMIN só os edita, ou desativa a conta, se o usuário tiver papel abaixo de BRANCH_ADMIN em todas as filiais.
- BACK_OFFICE e OPERATOR não gerenciam usuários.
- Usuário removido de todas as filiais não consegue fazer login.
- O SUPER_ADMIN é criado por script, fora do app. Existe um só.

## Usuários e acesso

- Campos do usuário: código, nome, e-mail e CPF (com dígito verificador validado).
- Usuário pode existir em mais de uma filial.
- Usuário pode ter papéis diferentes em cada filial.
- O mesmo e-mail pode ter contas em mais de uma empresa (uma conta por empresa).
- O usuário troca a própria senha logado, mas não edita o próprio nome.
- O OPERATOR precisa trabalhar offline.
- **Login e senha:**
  - Login via e-mail e senha.
  - Senha com no mínimo 8 caracteres, pelo menos 1 letra maiúscula, 1 minúscula e 1 número.
  - Depois de 5 tentativas erradas, o login fica bloqueado por 5 min.
  - Recuperação de senha por e-mail. O link vale 1 h.
  - Usuário novo recebe um e-mail para definir a senha. O link vale 72 h. Se expirar, o usuário usa a recuperação de senha.
  - Cada link vale uma vez só. Pedir um link novo invalida o anterior.
- **Bloqueio na hora:** desativar usuário, filial ou empresa, ou trocar o papel de um usuário, vale a partir da próxima ação do usuário afetado.
- **Seleção de filial:**
  - Toda operação de filial é feita na filial selecionada.
  - Usuário em mais de uma filial escolhe a filial e pode alternar entre elas dentro do app.
  - Usuário em uma só filial entra direto nela, sem seletor de filial.
  - O ADMIN vê todas as filiais da empresa e também trabalha no contexto da empresa, sem filial selecionada.
  - O SUPER_ADMIN vê todas as empresas e, dentro de uma empresa, age como o ADMIN.
  - Filial desativada só pode ser acessada pelo ADMIN e pelo SUPER_ADMIN.

## Cadastros

- **Código:** todo cadastro (grupo, filial, marca, produto, cliente, usuário) tem um código numérico obrigatório, escolhido pelo usuário.
  - Único dentro da empresa, por tipo de cadastro.
  - É o identificador mostrado na interface e usado na planilha de importação.
  - Renomear um cadastro não muda o código.
  - O código de um cadastro desativado continua ocupado. Nunca é reaproveitado.
  - Ao cadastrar no app, o campo já vem preenchido com o próximo código livre (maior código + 1, contando os desativados). O usuário pode trocar.

### Desativação

- Filiais, marcas, produtos, clientes e usuários não são excluídos: são desativados e podem ser reativados.
- Produto, marca ou cliente desativado deixa de aparecer para o OPERATOR criar pedidos. Desativar uma marca esconde também os produtos dela.
- Desativar produto ou marca com saldo, reserva ou pedido aberto é permitido. O saldo continua como está.
- O ADMIN pode desativar produto a nível de empresa. O saldo nas filiais continua como está.
- Desativar cliente com pedido aberto é permitido. Ver [Aprovação e reprovação](#aprovação-e-reprovação).
- Filial desativada: só o ADMIN e o SUPER_ADMIN entram nela. Pedidos e reservas ficam como estão.
- Grupo de filiais pode ser excluído. As filiais dele ficam sem grupo.

### Filiais e grupos

- Campos da filial: código, nome, endereço, CNPJ (opcional, com dígito verificador validado) e grupo (opcional).
- Campos do grupo: código e nome.

### Produtos e marcas

- Produto e marca podem ser a nível de empresa ou a nível de filial.
- Produto a nível de empresa aparece automaticamente em todas as filiais. A filial não pode desativá-lo.
- Produto a nível de empresa só pode usar marca a nível de empresa.
- Produto a nível de filial pode usar marca a nível de empresa ou da mesma filial.
- Campos da marca: código, nome e imagem.
- Campos do produto: código, nome, marca (obrigatória), descrição, dimensões (texto livre) e imagem.
- **Produto de filial que outra filial também precisa:** o produto de filial não é transferido. Ele vira produto de empresa, nesta ordem:
  1. O ADMIN cria o produto a nível de empresa.
  2. O BACK_OFFICE da filial passa o saldo: saída manual (motivo "ajuste de inventário") no produto da filial e entrada no produto da empresa.
  3. Os pedidos abertos com o produto da filial são finalizados ou cancelados.
  4. O produto da filial é desativado.

### Clientes

- Cliente existe só a nível de filial.
- Só pessoa jurídica: o cliente tem CNPJ, com dígito verificador validado.
- Campos: código, CNPJ, razão social, nome fantasia, endereço (CEP, logradouro, número, complemento, bairro, cidade, UF) e contato (nome, telefone, e-mail).
- Ao informar o CEP, o endereço é preenchido automaticamente.
- Dentro da mesma empresa, um CNPJ só pode estar cadastrado em uma filial. Uma filial não pode atender cliente de outra filial.
- O cliente não muda de filial.
- O OPERATOR vê todos os clientes da filial, mas não pode cadastrar cliente.

## Estoque

- Cada filial tem um estoque.
- Cada produto tem um único endereço dentro do estoque de cada filial. O endereço é texto livre, definido pelo BACK_OFFICE.
- As quantidades são controladas em unidades.
- **Quantidade disponível:** saldo menos a quantidade reservada por pedidos. O OPERATOR vê a quantidade disponível de cada produto.
- **Entrada:** feita pelo BACK_OFFICE, com observação opcional. Não registra NF, lote, validade nem custo.
- **Saída manual:** feita pelo BACK_OFFICE, com motivo e justificativa obrigatórios. Só pode sair a quantidade disponível.
  - Os motivos são uma lista única da empresa, gerenciada pelo ADMIN. A lista começa com perda, quebra e ajuste de inventário.
  - Entrada lançada errada é corrigida com saída manual, motivo "ajuste de inventário".
- Não haverá contagem de inventário periódica.
- **Transferência entre filiais:** feita pelo ADMIN, com justificativa obrigatória.
  - Só produtos a nível de empresa podem ser transferidos.
  - É imediata: sai da origem e entra no destino na hora. A filial de destino não confirma o recebimento.
  - Só pode ser transferida a quantidade disponível na origem.
- **Estoque mínimo:**
  - Definido por produto e por filial, pelo BRANCH_ADMIN.
  - O alerta dispara quando a quantidade disponível fica abaixo do mínimo.
  - O alerta dispara só no momento em que a quantidade cruza o mínimo, não a cada movimentação abaixo dele.
  - Também dispara quando a importação ou a alteração do mínimo deixa a quantidade disponível abaixo do mínimo.
  - O alerta vai para o BRANCH_ADMIN e o BACK_OFFICE.
- **Consultas do BACK_OFFICE:**
  - Histórico de movimentações por produto.
  - Produtos abaixo do estoque mínimo.

## Pedidos

### Criação e reserva

- Cada pedido tem um número legível, sequencial por filial.
- O pedido tem só quantidades (em unidades), sem preço ou valor e sem data de entrega desejada.
- O mesmo produto não se repete no pedido: adicionar o produto de novo soma a quantidade.
- A criação do pedido reserva a quantidade.
- O pedido só pode ser criado com quantidade disponível para reserva.
- A reserva não expira. Ela segura o estoque até o pedido ser aprovado, reprovado ou cancelado.
- **Pedido criado offline:** reserva o estoque só ao sincronizar.
  - A data do pedido é a data de criação no aparelho.
  - Itens sem estoque nesse momento continuam no pedido, sem reserva, com status "indisponível por falta de estoque". Assim o OPERATOR não pensa que esqueceu de adicioná-los.
  - Se entrar estoque antes da aprovação, o item indisponível pode ser aprovado. A aprovação verifica o estoque e reserva e baixa o item na hora.
  - Se nenhum item tiver estoque, o pedido é cancelado com justificativa automática, visível para o OPERATOR em "Meus pedidos".
  - Pedido com produto ou cliente desativado nesse meio-tempo é aceito. Ver [Aprovação e reprovação](#aprovação-e-reprovação).
- **Edição:** o OPERATOR pode editar o pedido antes da aprovação.
  - Ao salvar, as quantidades são validadas. Sem quantidade disponível, a edição é recusada.
  - Edição feita offline segue a regra do pedido offline: item sem estoque ao sincronizar fica "indisponível por falta de estoque".
  - Se o OPERATOR editar o pedido offline e ele for aprovado antes da sincronização, a edição é recusada e o OPERATOR é notificado.

### Fluxo de status

1. **Aguardando aprovação:** pedido criado.
2. **Em separação:** aprovado pelo BACK_OFFICE. Ou **Reprovado** (fim).
3. **Em trânsito:** sinalizado pelo BACK_OFFICE.
4. **Entregue** (fim): cliente confirma o recebimento. Ou **Retornado** (fim): cliente recusa o pedido; exige justificativa e os produtos voltam ao estoque.

**Cancelado** (fim): pode acontecer em qualquer status que não seja final. Regras em [Cancelamento](#cancelamento).

O cliente não usa o app. O BACK_OFFICE registra "entregue" ou "retornado", sem comprovante de entrega.

Não existe retorno parcial: o cliente recebe ou recusa o pedido inteiro.

**Desfazer status:** o BACK_OFFICE pode voltar um passo, só entre status que não são finais:

- Em trânsito → Em separação.
- Em separação → Aguardando aprovação: a baixa do estoque é desfeita e as quantidades aprovadas voltam a ficar reservadas.

Status final nunca é desfeito.

### Aprovação e reprovação

- O estoque é reduzido quando o BACK_OFFICE aprova o pedido.
- A aprovação pode ser parcial, item a item. Um pedido pode ser finalizado com alguns produtos que não serão entregues por algum motivo.
- Na aprovação parcial, o BACK_OFFICE também pode reduzir a quantidade de um item (ex.: de 10 para 5, se só houver 5 em estoque).
- Na aprovação parcial, os itens e as quantidades não aprovados liberam a reserva.
- A aprovação exige pelo menos 1 item aprovado. Para recusar o pedido inteiro, o BACK_OFFICE reprova.
- Só pode ser aprovado pedido com cliente ativo, e só itens de produtos ativos. Pedido com cliente desativado fica aguardando até o cliente ser reativado ou o pedido ser reprovado ou cancelado.
- A reprovação exige motivo e libera a reserva.
- Pedido reprovado não pode ser editado nem reenviado. O OPERATOR cria outro pedido.
- O BACK_OFFICE imprime a lista de separação do pedido, com o endereço de cada produto no estoque.

### Cancelamento

- O OPERATOR pode cancelar até antes da aprovação.
- Se o OPERATOR cancelar o pedido offline e ele for aprovado antes da sincronização, o cancelamento é recusado e o OPERATOR é notificado.
- O BACK_OFFICE pode cancelar pedido em qualquer status que não seja final (Entregue, Retornado, Reprovado ou Cancelado).
- O cancelamento exige justificativa e devolve os produtos ao estoque na hora, inclusive depois da aprovação e em trânsito.

### Consulta de pedidos

- O OPERATOR vê só os próprios pedidos, em "Meus pedidos". "Meus pedidos" precisa de conexão.
- O OPERATOR vê o histórico de pedidos de um cliente: todos os pedidos do cliente na filial, com status e itens. Ele só abre o detalhe dos próprios pedidos.
- Filtros da lista de pedidos: status, cliente, data, número e OPERATOR.
- A lista de pedidos do BACK_OFFICE atualiza em tempo real.

### Notificações

- **OPERATOR** recebe notificação:
  - a cada mudança de status dos seus pedidos;
  - quando uma edição ou um cancelamento feito offline é recusado na sincronização.
- **BACK_OFFICE** recebe notificação:
  - de pedido novo (aguardando aprovação);
  - de alerta de estoque mínimo.
- **BRANCH_ADMIN** recebe notificação de alerta de estoque mínimo.
- Toda notificação vai por push e também fica na central de notificações do app.
- Usuário em várias filiais recebe notificações de todas. Abrir uma notificação de outra filial troca para ela.
- O usuário não pode desligar tipos de notificação. Não há notificação por e-mail.

## Auditoria

- As ações de todos os usuários são auditadas, inclusive do SUPER_ADMIN.
- O ADMIN consulta a auditoria em uma tela do app.
- A auditoria e o histórico de movimentações de estoque são guardados sem prazo de exclusão.

## Migração de dados

- Os dados atuais são importados no app a partir de uma planilha Excel (`.xlsx`): grupos de filiais, filiais, marcas, produtos, estoque, clientes e usuários.
- Quem importa: ADMIN e SUPER_ADMIN.
- O arquivo tem no máximo 5 MB. Quem importa espera o resultado na tela.
- O histórico de pedidos não é importado.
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
  - A importação dispara o alerta de estoque mínimo, pelas mesmas regras de [Estoque](#estoque).
- **Clientes** (chave: código): Código*, Filial*, CNPJ*, Razão social*, Nome fantasia, CEP, Logradouro, Número, Complemento, Bairro, Cidade, UF, Contato, Telefone, E-mail.
- **Usuários** (chave: código + filial): Código*, Nome*, E-mail*, CPF*, Filial*, Papel*.
  - Uma linha por filial do usuário, já que o papel pode variar por filial. Código, nome, e-mail e CPF se repetem nas linhas do mesmo usuário.
  - Linhas do mesmo usuário com nome, e-mail ou CPF diferentes são erro.
  - Papéis aceitos: BRANCH_ADMIN, BACK_OFFICE e OPERATOR. O ADMIN é criado pelo SUPER_ADMIN, fora da planilha.
  - A planilha não tem senha. Usuário novo recebe um e-mail para definir a senha (mesmo fluxo da recuperação de senha).

## Volume esperado

- Estimativa inicial: cerca de 10 filiais, 100 usuários e 30 pedidos por dia.

## LGPD

- O cliente não definiu requisitos de LGPD.
- O app não terá política de privacidade, termos de uso nem exclusão ou anonimização de dados a pedido do usuário.

## Relatórios (futuro)

- O BRANCH_ADMIN poderá acessar uma tela de relatórios com gráficos e insights. Exemplos: produto mais vendido, cliente que mais pede.
- Relatórios que cruzam filiais, como vendas por regional (grupo de filiais), são vistos só pelo ADMIN.

## Features sugeridas

- Mostrar pedido sugerido para o cliente. Exemplo: o cliente sempre pede X unidades, que não suprem o mês inteiro; então, sugerir X + 100 na criação do pedido.

## Fora de escopo

- Cobrança e planos.
- Código de barras (EAN) e leitura pela câmera.
- Solicitação de transferência pela filial.
- Exportar listas para Excel.
- Repetir o último pedido do cliente.
- Comprovante de entrega.
- Importação do histórico de pedidos.
