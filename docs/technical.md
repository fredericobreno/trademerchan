# Decisões técnicas

As regras de negócio estão em [business-rules.md](business-rules.md).

## Decidido

### Stack

- **Monorepo:** Turborepo + pnpm workspaces, Node >= 24.
- **Lint/format:** Biome.
- **API:** NestJS (`apps/api`) com GraphQL, schema-first, driver Apollo (`@nestjs/apollo`). Vitest para testes.
- **Validação:** Zod.
- **Contrato GraphQL:**
  - Os arquivos SDL `.graphql` são a única fonte de verdade.
  - O NestJS carrega o SDL para montar o schema GraphQL em runtime.
  - O GraphQL Code Generator lê o SDL e gera, no pacote compartilhado: tipos TypeScript para os resolvers (API), operações tipadas para o web e schemas Zod para os inputs.
  - A API valida os inputs com os schemas Zod gerados.
  - Regras que o SDL não expressa (ex.: dígito verificador do CNPJ e do CPF) são refinamentos Zod escritos à mão no pacote compartilhado.
- **Código compartilhado:** pacote compartilhado no monorepo com tipos/schemas usados pela API e pelo web.
- **Banco de dados:** PostgreSQL, Prisma ORM com `@prisma/adapter-pg`. Local via `docker-compose.yml`.
- **IDs:** UUIDv7 para toda entidade que precisa de id (`@default(uuid(7))` no Prisma). Ids ordenados pelo tempo deixam os índices mais eficientes.
- **Web:** React + Vite (`apps/web`), shadcn/ui + Tailwind, Apollo Client com documentos tipados gerados pelo preset `client` do GraphQL Code Generator.
- **Testes E2E:** Playwright.

### Estrutura de pastas

- O código é organizado por feature. Cada feature junta o que é dela: SDL, schema do Prisma, módulo da API, telas e testes.
- O que não pertence a uma feature fica em `core/` (infraestrutura, sem regra de negócio) ou nas pastas compartilhadas do web.
- A mesma feature tem o mesmo nome no `packages/shared`, na API e no web.

```
apps/
  api/
    prisma/
      schema/                 # um arquivo .prisma por feature
      migrations/
    src/
      main.ts
      app.module.ts
      core/                   # config, database, graphql, mail, storage, push, realtime
      features/
        <feature>/
          <feature>.module.ts
          <feature>.resolver.ts
          <feature>.service.ts
          <feature>.service.spec.ts
    test/                     # testes de integração da API, com Postgres
  web/
    e2e/                      # Playwright
    src/
      main.tsx
      app/                    # providers, rotas, layout (menu, seletor de filial), PWA
      components/ui/          # shadcn (gerado)
      components/             # componentes usados por mais de uma feature
      lib/                    # Apollo Client, formatação, tema, utilitários
      features/
        <feature>/
          pages/
          components/
          graphql/            # operações GraphQL da feature
          routes.tsx
          index.ts            # o que outras features podem importar
packages/
  shared/
    codegen.ts
    src/
      core/                   # escalares, papéis, validadores (CNPJ, CPF, senha, subdomínio)
      <feature>/
        <feature>.graphql     # SDL: fonte da verdade do contrato
        <feature>.schemas.ts  # refinamentos Zod escritos à mão
      generated/              # saída do GraphQL Code Generator
```

- **Features:**
  - `platform`: empresas e ADMINs (SUPER_ADMIN).
  - `auth`: login, sessão, troca de filial, senha.
  - `branding`: white-label e manifest do PWA.
  - `branches`: filiais e grupos de filiais.
  - `users`: usuários e vínculos com filiais.
  - `catalog`: marcas e produtos.
  - `clients`: clientes.
  - `stock`: saldo, ledger, entradas, saídas, motivos, endereço, mínimo e transferências.
  - `orders`: pedidos, aprovação, fluxo de status e lista de separação.
  - `notifications`: central de notificações, push e tempo real.
  - `sync`: PWA offline, sync down e outbox.
  - `imports`: template e importação da planilha.
  - `audit`: tela de auditoria.
- **Fronteiras:**
  - Na API, uma feature usa outra só pelos providers que o módulo dela exporta.
  - No web, uma feature importa de outra só o que está no `index.ts` dela.
  - `core/` nunca importa de `features/`.
- Arquivos levam o nome da feature como prefixo (`orders.service.ts`). Testes ficam ao lado do arquivo testado (`*.spec.ts`).

### Apps cliente

- Um único app web responsivo, instalável como PWA. Todo layout precisa funcionar no web e no mobile.
- O OPERATOR usa principalmente no mobile. SUPER_ADMIN, ADMIN, BRANCH_ADMIN e BACK_OFFICE usam principalmente no web.
- O BACK_OFFICE recebe notificações só no web. Sem requisito de mobile.
- **Idioma:** só pt-BR.
- **Datas:**
  - Colunas de data/hora usam `timestamptz`, que guarda o instante exato.
  - Cálculos que dependem de onde o dia vira (filtro de pedidos por data, relatórios por dia) usam `America/Sao_Paulo`.
  - O web exibe datas no fuso do aparelho.

### White-label

- Cada tenant personaliza logo, nome do app, cor primária, cor secundária, favicon e ícone do PWA. Quem configura: ADMIN.
- Um único app compartilhado, com tema aplicado em runtime.
- **Modo escuro:** as cores são geradas a partir das cores escolhidas.
  - A cor é convertida para OKLCH: o matiz se mantém e a luminosidade é ajustada para fundo escuro.
  - A cor do texto sobre cada cor (preto ou branco) é calculada automaticamente, nos dois modos.
- **PWA:** o `manifest.webmanifest` é gerado por tenant (nome, ícones, cores) e servido no subdomínio do tenant.
- Os e-mails usam o logo e o nome do app do tenant.
- Um subdomínio por tenant, definido pelo SUPER_ADMIN ao criar o tenant.
  - Não pode ser alterado: a origem mudaria, e o PWA instalado, as assinaturas de push e a outbox (IndexedDB) ficariam presas na origem antiga.
  - Formato: `^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$`.
- Subdomínios reservados, que não podem ser de tenant: `admin`, `www`, `api`.

### Multi-tenancy

- Tabelas compartilhadas com uma coluna `tenantId`.
- Resolução do tenant:
  - Antes do login, o subdomínio identifica o tenant (tema da página de login e o próprio login).
  - Depois do login, `tenantId` é uma claim do JWT e é a fonte de verdade em toda requisição.
  - A API rejeita requisições cujo subdomínio não bate com o `tenantId` do token.
- **Isolamento: Row Level Security (RLS) no Postgres.**
  - Toda tabela com `tenant_id` tem RLS ligado e forçado, com uma policy por tenant:

    ```sql
    ALTER TABLE products ENABLE ROW LEVEL SECURITY;
    ALTER TABLE products FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON products
      USING (tenant_id = current_setting('app.tenant_id')::uuid);
    ```
  - Uma extensão do Prisma Client (`$extends`) abre uma transação por requisição e chama `set_config('app.tenant_id', $1, true)` antes das queries. Ela não injeta `where`: quem filtra é o banco, inclusive em `$queryRaw`/`$executeRaw`.
  - Nos inserts, a coluna `tenant_id` tem default `app_current_tenant()` (o valor de `app.tenant_id`).
  - Cada migration que cria tabela com `tenant_id` chama `SELECT app_enable_tenant_rls('<tabela>')`, que liga e força o RLS, cria a policy, o default e a FK para `tenants`.
  - A API conecta com um role do Postgres que não é dono das tabelas nem superuser (`trademerchan_app`, `DATABASE_URL`). As migrations e os scripts rodam com o dono das tabelas (`MIGRATION_DATABASE_URL`).
  - `pnpm db:setup` cria (ou atualiza a senha de) o role da API a partir de `DATABASE_URL` e o banco de testes (`<banco>_test`). Idempotente. Falha se o role não se chamar `trademerchan_app` (as migrations dão grant a ele pelo nome) ou se tiver `SUPERUSER`, `BYPASSRLS`, `CREATEROLE` ou `CREATEDB`.
  - Fora de uma transação, cada query roda numa transação curta que define o tenant. Os resolvers raiz (Query/Mutation) rodam numa transação por resolver.
  - No login, `app.tenant_id` vem do subdomínio.
  - O que não pertence a um tenant (tabela de empresas, usuário SUPER_ADMIN) fica fora do RLS.
- Usuários são únicos por `(tenantId, email)`: o mesmo e-mail pode ter uma conta em cada tenant.
- Excluir tenant é soft delete (`deletedAt` na tabela de empresas). Dados e imagens no S3 são mantidos, e a API trata o tenant excluído como inexistente.
- O SUPER_ADMIN é criado por script e usa o subdomínio `admin.`. Na tela de tenants, abre um tenant por um link que redireciona para o subdomínio do tenant.
  - O link leva um código de uso único e curta duração, que o subdomínio do tenant troca por uma sessão.
- O ADMIN faz login no subdomínio do tenant (`admin.` é o portal da plataforma, só para SUPER_ADMIN).
  - Depois do login, o ADMIN cai no contexto da empresa (`branchId = null`): filiais, grupos de filiais, produtos e marcas a nível de empresa, transferências, relatórios entre filiais.
  - O seletor de filial lista todas as filiais do tenant. Ao escolher uma, a API emite um novo token com aquele `branchId`, e o ADMIN atua nela com as permissões herdadas (aprovar pedidos, entradas de estoque etc.).
  - Uma opção "Empresa" no seletor volta para `branchId = null`.
  - O SUPER_ADMIN segue o mesmo fluxo depois de ser redirecionado para um tenant.
- Demais papéis:
  - Usuário com uma só filial recebe, no login, um token já com o `branchId` dela. O seletor de filial não aparece.
  - Usuário com mais de uma filial escolhe a filial depois do login e vê o seletor para alternar.

### Autenticação e autorização

- E-mail + senha.
- Autenticação própria: NestJS + JWT.
- Senhas com hash argon2id, via `@node-rs/argon2`.
- Política de senha: mínimo de 8 caracteres, com pelo menos 1 letra maiúscula, 1 minúscula e 1 número.
- Depois de 5 tentativas de login erradas, a conta fica bloqueada para login por 5 min.
- Access token: 15 min. Refresh token: 7 dias, rotacionado a cada uso.
  - Janela de tolerância: o refresh token anterior continua aceito por 30 s depois da rotação. Assim duas abas renovando ao mesmo tempo não derrubam a sessão.
- Payload do JWT: `{ sub, tenantId, branchId, role }`.
  - `branchId` é `null` no contexto da empresa (ADMIN e SUPER_ADMIN) e tem o id da filial quando uma filial está selecionada.
  - `role` é o papel do usuário na filial selecionada; no contexto da empresa, ADMIN ou SUPER_ADMIN. Serve só para a interface.
- **Checagem a cada requisição:** na mesma transação do RLS, a API lê do banco se usuário, filial e empresa estão ativos e qual o papel atual do usuário na filial. A autorização usa esse papel, não o do token.
  - Assim desativação e troca de papel valem na próxima requisição.
  - Custo: uma consulta indexada, menos de 1 ms. Se pesar no futuro, dá para guardar o resultado em cache na memória da API por alguns segundos.
  - Desativar usuário, filial ou empresa também revoga os refresh tokens afetados.
- Refresh token guardado em cookie `httpOnly`, host-only por subdomínio de tenant.
  - Uma única API atende todos os tenants. Cada subdomínio de tenant encaminha `/graphql` para ela (localmente, o proxy de dev do Vite), então o browser vê a API na própria origem.
  - Sessões de tenants diferentes nunca colidem no mesmo browser. Sem necessidade de CORS.
  - Os cookies usam `SameSite=Lax`; a proteção contra CSRF do Apollo Server continua ligada.
- Recuperação de senha por e-mail. O link de recuperação vale 1 h; o de primeiro acesso, 72 h. Cada link vale uma vez só, e pedir um novo invalida o anterior.
- Trocar de filial chama a API, que emite um novo token para a filial selecionada.
- RBAC com herança de papéis por filial, via guards customizados do NestJS.
- Ao criar ou editar usuário, a API só aceita papéis abaixo do papel de quem executa a ação.

### Auditoria

- As ações de todos os usuários são auditadas, inclusive do SUPER_ADMIN.
- Movimentações de estoque são auditadas pelo ledger de estoque.
- Todas as outras ações (cadastros, aprovações, mudanças de papel, mudanças de status de pedido) vão para uma tabela separada `audit_log`.
- O ADMIN consulta o `audit_log` em uma tela do app.
- Ledger e `audit_log` nunca são apagados. O volume esperado é baixo (~450 linhas de ledger por dia, ~165 mil por ano).

### Sincronização offline

- **Armazenamento local:** IndexedDB via Dexie.js.
- **App shell:** um service worker faz cache de HTML, JS e CSS para o app abrir offline.
- **Sync down:**
  - Ao selecionar a filial, baixa todos os dados dela: produtos, marcas, clientes, estoque disponível.
  - Depois, baixa só o que mudou desde o último sync (`updatedAt > lastSyncedAt`).
  - Desativações atualizam `updatedAt`, então chegam aos dispositivos pelo sync. Exclusões usam soft delete (`deletedAt`) pelo mesmo motivo.
  - Pedidos ("Meus pedidos") e imagens não ficam disponíveis offline.
- **Sync up:**
  - Criar, editar e cancelar pedido vão para uma fila local (outbox), identificadas pelo UUID do pedido gerado no cliente.
  - Quando online, a fila é enviada em ordem. O servidor aceita ou rejeita cada ação.
  - A criação de pedido é idempotente: o UUID gerado no cliente é a chave de idempotência.
  - O pedido leva a data de criação do aparelho, que é a data mostrada no pedido.
  - O servidor aceita pedido com produto ou cliente desativado nesse meio-tempo. A aprovação é que bloqueia.
  - O sync roda quando o app abre e no evento `online` (iOS não tem background sync).
- **Sessão:**
  - O app funciona offline enquanto o refresh token for válido. Se expirar, o OPERATOR faz login de novo; as ações pendentes da outbox ficam no dispositivo e sincronizam depois do login.
  - No logout com outbox pendente, o app avisa quantas ações faltam enviar. A outbox fica no aparelho, vinculada ao usuário, e sincroniza no próximo login dele.
  - A troca de filial exige conexão.
- **Conflito:** se o OPERATOR editar ou cancelar um pedido offline e o pedido tiver sido aprovado nesse meio-tempo, a ação é descartada e o OPERATOR é notificado de que o pedido já tinha sido aprovado.
- **Número do pedido:** legível, sequencial por filial, atribuído pelo servidor. Um pedido criado offline só recebe o número ao sincronizar.
  - Contador por filial (`lastOrderNumber` na filial), incrementado de forma atômica na mesma transação do insert do pedido:

    ```sql
    UPDATE branches SET last_order_number = last_order_number + 1
    WHERE id = $b RETURNING last_order_number
    ```

- **Eviction:** chamar `navigator.storage.persist()` e incentivar a instalação do PWA, para reduzir o risco de o browser apagar os dados offline.

### Estoque

- Ledger de movimentações de estoque + tabela de saldo, atualizados na mesma transação.
- O ledger registra toda mudança de `on_hand` e de `reserved`, com a variação de cada um. Tipos de movimentação:
  - `ENTRY`: entrada.
  - `MANUAL_EXIT`: saída manual (motivo configurável pelo ADMIN).
  - `TRANSFER_OUT` / `TRANSFER_IN`: transferência entre filiais.
  - `RESERVE` / `RELEASE`: reserva e liberação de reserva por pedido.
  - `ORDER_OUT`: baixa na aprovação do pedido.
  - `ORDER_RETURN`: devolução ao estoque (cancelamento depois da aprovação ou pedido retornado).
  - `IMPORT`: importação da planilha.
- Desfazer a aprovação (Em separação → Aguardando aprovação) grava `ORDER_RETURN` e `RESERVE` para as quantidades aprovadas.
- Saída manual e transferência usam o mesmo `UPDATE` condicional abaixo, sobre a quantidade disponível (`on_hand - reserved`).
- Prevenção de venda acima do estoque (overselling):
  - `UPDATE` atômico condicional na tabela de saldo:

    ```sql
    UPDATE stock_balances
    SET reserved = reserved + $qty
    WHERE branch_id = $b AND product_id = $p AND on_hand - reserved >= $qty
    ```

    0 linhas afetadas significa estoque insuficiente.
  - Constraint `CHECK (reserved <= on_hand)` como rede de segurança.
  - Todos os itens de um pedido são reservados em uma transação, ordenados por id do produto para evitar deadlocks.
  - O Prisma não expressa essa condição no `updateMany`, então essa query usa `$executeRaw`.
- Alerta de estoque mínimo:
  - A cada movimentação, a transação compara a quantidade disponível antes e depois com o mínimo.
  - Só gera alerta quando a quantidade cruza o mínimo (antes >= mínimo, depois < mínimo).
  - Na alteração do mínimo, a comparação é da quantidade disponível com o mínimo antigo e o novo.
  - A importação segue a mesma regra.
  - O push é enviado depois do commit.

### Notificações

- Web Push (VAPID), enviado pela API com a biblioteca `web-push`. Sem fornecedor terceiro.
- Push é enviado para:
  - Alertas de estoque mínimo, para BRANCH_ADMIN e BACK_OFFICE.
  - Toda mudança de status do pedido, para o OPERATOR que criou o pedido.
  - Pedidos novos (aguardando aprovação), para o BACK_OFFICE.
  - Edições ou cancelamentos offline descartados no sync, para o OPERATOR.
- **Central de notificações:** toda notificação também é gravada numa tabela `notifications`, mostrada no app.
- O usuário recebe notificações de todas as suas filiais. O payload leva o `branchId`; ao abrir uma notificação de outra filial, o web troca de filial.
- Sem retry: falha no envio de push ou e-mail é registrada no log e descartada.
- No iOS, web push só funciona com o PWA instalado na tela de início (iOS 16.4+).
- As chaves VAPID vêm de `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` (`pnpm --filter api vapid-keys` gera um par). Sem elas, o push fica desligado e só a central de notificações funciona.
- O link do push leva `?branch=<id>`; o web troca para essa filial antes de abrir a tela.

### Tempo real

- GraphQL subscriptions via `graphql-ws`, suportado por `@nestjs/apollo` e pelo Apollo Client.
- Usado na lista de pedidos do BACK_OFFICE e na central de notificações.
- Com uma instância da API, PubSub em memória. Com mais de uma, Postgres `LISTEN/NOTIFY`, sem adicionar Redis.
- O proxy do subdomínio do tenant precisa encaminhar WebSocket.
- A autenticação vai no `connectionParams`. Quando o access token de 15 min expira, a API fecha o socket com o código `4000` e o cliente reconecta com um token renovado. Não use `4401`: o cliente `graphql-ws` trata esse código como fatal e não reconecta.

### Arquivos

- Imagens de marcas/produtos guardadas no S3. O banco guarda só a chave do objeto no S3.
- As imagens são públicas para leitura e servidas por CDN.
- O upload vai direto para o S3 via presigned POST, não pelo GraphQL.
  - A policy do POST tem uma condição `content-length-range` (máx. 4 MB) e uma condição de `Content-Type`. O S3 rejeita arquivos fora delas.
  - O SeaweedFS respeita `content-length-range` (coberto por teste de integração).
  - O web valida formato e tamanho antes do upload, para dar retorno rápido.
  - Imagem maior que 1680x1050 é redimensionada no web antes do upload.
- Formatos: jpg, jpeg, png. Dimensões máximas: 1680x1050. Tamanho máximo: 4 MB.
- Sem miniaturas por enquanto.

### Importação de dados

- Regras de negócio e abas do template: ver "Migração de dados" em [business-rules.md](business-rules.md).
- O template é um `.xlsx` estático servido pelo web. As listas suspensas (Papel, UF) são fixas, então não é preciso gerar um template por tenant.
- Arquivo de no máximo 5 MB. A importação é síncrona: quem importa espera o resultado na tela.
- O envio é `POST /imports` (multipart, campo `file`), com a mesma autenticação do GraphQL. REST em vez de upload GraphQL: sem dependência extra e sem o header de preflight do CSRF.
- O template é gerado por `pnpm --filter api import-template` a partir das definições das abas em `packages/shared` (o mesmo código lê a planilha) e fica em `apps/web/public/templates/importacao.xlsx`. A linha de exemplo do template é ignorada se não for alterada.
- A API lê o arquivo enviado com ExcelJS, valida cada linha com Zod e grava tudo em uma única transação no banco.
  - ExcelJS em vez de SheetJS (`xlsx`): o ExcelJS tem mais downloads semanais no npm (~28M contra ~15M em nov/2026), e o pacote `xlsx` no npm parou na 0.18.5; as versões novas do SheetJS só são publicadas no CDN do SheetJS.
- Upsert pelo `code` de cada entidade; a importação nunca exclui registros existentes.
- Os códigos na planilha só servem para encontrar os UUIDs durante a importação. As relações no banco sempre usam chaves estrangeiras UUID.
- Linhas de estoque gravam uma movimentação no ledger do tipo `IMPORT`, com a diferença para o `on_hand` atual. Uma linha cujo novo `on_hand` fique abaixo de `reserved` falha na validação.
- Usuários novos recebem um e-mail para definir a senha, reaproveitando o fluxo de token da recuperação de senha. Os e-mails são enviados só depois do commit da transação.

### Código (`code`)

- Grupos, filiais, marcas, produtos, clientes e usuários têm uma coluna `code` (inteiro), única por `(tenantId, code)` em cada tabela, contando os registros desativados.
- O código de um registro desativado nunca é reaproveitado.
- O `code` é o identificador mostrado na interface e usado na importação. Internamente, tudo se relaciona pelo UUID.
- No formulário de cadastro, o web sugere o próximo código livre (`max(code) + 1`). Se dois usuários salvarem o mesmo código ao mesmo tempo, a constraint única rejeita o segundo, que escolhe outro.

### Relatórios (futuro)

- Os relatórios rodam no banco principal.

### Produção

- Um único ambiente: produção.
- **Domínio:** `trademerchanbr.com.br`. Tenants em `<subdomínio>.trademerchanbr.com.br`, portal em `admin.trademerchanbr.com.br`. O domínio raiz não é servido.
- **Hospedagem:** AWS, região `us-east-2` (Ohio), numa conta só do TradeMerchan. Ohio em vez de São Paulo pelo custo (cerca de 40% menor), ao preço de ~120-150 ms de latência por requisição a partir do Brasil; as imagens saem do CloudFront, perto do usuário.
  - Uma VPS (EC2 `t3.micro`, Ubuntu 24.04, x86 porque o CI gera imagens amd64, IP fixo) com Docker Compose rodando o Caddy (com o build do web) e a API, em uma única instância (o PubSub do tempo real fica em memória). CPU credits `standard`, para não haver cobrança extra por CPU.
  - O primeiro boot roda `deploy/vps-init.sh` (user data): Docker e o plugin compose, usuário `deploy` (grupo `docker`, sem sudo), SSH só por chave e sem root, atualizações de segurança automáticas (reboot às 07:00 UTC se preciso) e 2 GB de swap. O usuário `ubuntu` é o admin (sudo).
  - Firewall (security group `trademerchan-vps`): só 22, 80 e 443 (TCP e UDP, para HTTP/3).
  - Todo recurso leva a tag `Project=trademerchan` e nome com prefixo `trademerchan-`.
- **Banco:** RDS PostgreSQL 18 (`trademerchan-db`, `db.t4g.micro`, 20 GB gp3 criptografados), na mesma região, com backup diário e recuperação para um ponto no tempo, e proteção contra exclusão.
  - Sem IP público: o security group `trademerchan-db` aceita a porta 5432 só da VPS. O RDS exige TLS (`rds.force_ssl`), por isso o `sslmode=require`.
  - O `pg` trata `sslmode=require` como `verify-full` e confere o certificado. As CAs raiz do RDS da região ficam em `deploy/rds-ca.pem` (do `truststore.pki.rds.amazonaws.com`), montadas na API com `NODE_EXTRA_CA_CERTS`. A instância usa a CA `rds-ca-rsa2048-g1`.
  - Usuário admin `dbadmin`, com a senha gerada e trocada pelo RDS no Secrets Manager (console › Secrets Manager › o segredo `rds!db-…`).
  - Retenção do backup: 1 dia, o máximo do Free plan da AWS. Ao passar para o plano pago, subir para 7 dias.
  - O usuário admin do provedor não é superuser. Com ele, crie o role de migração (`trademerchan`, `LOGIN CREATEROLE`) e o banco com esse role como dono, para que ele seja dono das tabelas e do schema `public`.
  - Role da API, caminho 1: `db:setup --production` (ou com `NODE_ENV=production`), com `MIGRATION_DATABASE_URL` e `DATABASE_URL` de produção. Cria `trademerchan_app` com só `LOGIN` e senha, dá `CONNECT` e não cria o banco de testes.
  - Caminho 2, se o provedor não permitir `CREATEROLE`: crie `trademerchan_app` no console do provedor, sem nenhum outro atributo, e rode `db:setup --production` do mesmo jeito: ele só atualiza a senha, confere os atributos e dá o `CONNECT`.
  - Ordem: `db:setup --production`, depois `prisma migrate deploy` (com `MIGRATION_DATABASE_URL`), porque as migrations dão grant ao role da API. O deploy roda os dois, nessa ordem, antes de subir a nova API; o `db-setup` é idempotente.
  - `db:seed` recusa rodar com `NODE_ENV=production`.
  - O role de migração não é superuser, então o `FORCE ROW LEVEL SECURITY` vale para ele também: uma migration que mexe em dados de tabela com `tenant_id` precisa definir `app.tenant_id` para cada tenant.
  - SUPER_ADMIN: no container da API, `node dist/scripts/create-super-admin.js --name "<nome>" --email <e-mail>`. A senha é pedida no terminal; não passe `SUPER_ADMIN_PASSWORD` na linha de comando, que fica no histórico do shell.
- **Proxy:** Caddy atende `*.<domínio>` com certificado curinga por DNS-01 (Cloudflare), mantém o header `Host`, encaminha `/graphql` (HTTP e WebSocket), `/manifest.webmanifest`, `/imports` e `/healthz` para a API e serve o web na mesma origem.
  - Imagem `deploy/proxy/Dockerfile`: builda o web (build args `VITE_SENTRY_DSN` e `VITE_APP_RELEASE`) e o Caddy com `xcaddy` e os módulos `caddy-dns/cloudflare` e `mholt/caddy-ratelimit`. Configuração em `deploy/proxy/Caddyfile`.
  - `TLS_MODE=cloudflare` (padrão) usa DNS-01; `TLS_MODE=internal` usa a CA local do Caddy, para testar com `APP_BASE_DOMAIN=localhost`.
  - Cache: `/assets/*` por um ano (`immutable`); todo o resto (`index.html`, `sw.js`, `/templates/*`, rotas da SPA) com `no-cache`.
  - Headers: HSTS, `nosniff`, `Referrer-Policy` e CSP. As origens extras da CSP (CloudFront, endpoint de upload do S3, GlitchTip) vêm de `CSP_IMG_SRC` e `CSP_CONNECT_SRC`.
  - Rate limit de 300 requisições por minuto por IP em `/graphql` (`GRAPHQL_RATE_LIMIT`); o bloqueio de 5 senhas erradas por conta continua na API. O DNS na Cloudflare fica sem proxy (nuvem cinza), para o Caddy ver o IP do cliente.
  - Limite de corpo de 6 MB.
- **Compose:** `deploy/compose.yml` com `proxy` e `api`, `restart: unless-stopped`, volumes do Caddy para os certificados e rotação de log (10 MB × 5). As imagens vêm de `PROXY_IMAGE`/`API_IMAGE` com a tag `IMAGE_TAG`, que também vira `APP_RELEASE` da API.
  - Variáveis em dois arquivos fora do repositório, um por serviço, para a API não ver o token da Cloudflare: `deploy/api.env` e `deploy/proxy.env` (modelos `*.env.example`).
- **Segredos:** nenhum fica no repositório (que é público). Onde vive cada um e quem lê:
  - Na VPS, `~deploy/trademerchan/api.env` e `proxy.env` (modo 600, dono `deploy`). Leem só o `deploy` e o admin `ubuntu` (sudo). O `api.env` tem as URLs do banco (senhas do role de migração e do `trademerchan_app`), `JWT_SECRET`, o par VAPID e `SMTP_PASS`; o `proxy.env` tem o `CLOUDFLARE_API_TOKEN`.
  - No gerenciador de senhas do dono: a senha do role `trademerchan`, o token da Cloudflare e a chave SMTP do Resend. A senha do `trademerchan_app`, o `JWT_SECRET` e o par VAPID são gerados direto no `api.env` e não têm outra cópia.
  - No GitHub, environment `production` (aprovação obrigatória do dono, só a branch `main`): secrets `SSH_PRIVATE_KEY` (chave só de deploy, `restrict` no `authorized_keys` do `deploy`), `SSH_KNOWN_HOSTS` e `SSH_HOST`; variáveis `APP_BASE_DOMAIN` e `VITE_SENTRY_DSN`. Sem token do GHCR: a VPS faz `docker login` com o `GITHUB_TOKEN` do job, que expira no fim dele, e `docker logout` logo após o pull.
  - O DSN do GlitchTip não é segredo (o do web vai no bundle).
  - Trocar o `JWT_SECRET`: editar o `api.env` e `docker compose up -d api`. Todos os tokens deixam de valer, então todo mundo faz login de novo.
  - Trocar o par VAPID: gerar com `node scripts/vapid-keys.ts` no container da API, editar o `api.env` e reiniciar a API. As inscrições de push antigas param de funcionar; cada aparelho precisa ativar as notificações de novo.
  - Trocar a senha do `trademerchan_app`: editar a `DATABASE_URL` e rodar `node scripts/db-setup.ts --production` no container da API, que aplica a nova senha, e reiniciar a API.
- **DNS:** Cloudflare.
- E-mail: Resend, por SMTP (`smtp.resend.com`).
- Imagens: AWS S3 com CloudFront. O S3 aceita presigned POST com `content-length-range`, que limita o upload a 4 MB; um provedor sem presigned POST não serve.
  - Bucket privado (`trademerchan-uploads-<conta>`), com versionamento e CORS de `POST` para `https://*.trademerchanbr.com.br`. A leitura pública passa só pelo CloudFront (Origin Access Control).
  - Sem access key: a API usa o IAM role da VPS (`trademerchan-vps`, só `s3:PutObject` no bucket), lido pelo metadata da instância (IMDSv2, hop limit 2 para alcançar o container). Por isso, sem `S3_ENDPOINT` e sem `AWS_ACCESS_KEY_ID`, o `StorageService` usa a cadeia padrão de credenciais da AWS.
  - O presigned POST vai para `https://s3.us-east-2.amazonaws.com/<bucket>` (path style), que é o host em `CSP_CONNECT_SRC`.
- **Imagens:** construídas da raiz do repositório.
  - API: `apps/api/Dockerfile`. Node 24 slim, usuário `node`, `HEALTHCHECK` em `/healthz`. Leva `prisma/`, o Prisma CLI e `scripts/`, então a mesma imagem roda `npx prisma migrate deploy`, `node scripts/db-setup.ts --production`, `node dist/scripts/create-super-admin.js` e `node scripts/vapid-keys.ts`.
  - Web: buildado dentro da imagem do proxy (`deploy/proxy/Dockerfile`).
  - O pacote `shared` publica `dist` e os `.graphql` de `src` (a API lê o schema em tempo de execução).
- **Deploy:** imagens no GHCR; o GitHub Actions publica após o CI e aprovação manual, roda `db-setup --production` e `prisma migrate deploy` antes de subir a nova API e faz rollback reimplantando o SHA anterior. As migrations precisam ser compatíveis com a versão anterior (adicionar, nunca remover ou renomear na mesma release).
- Tarefas de publicação: [tasks/release](tasks/README.md#execution-order).
- Rastreio de erros: GlitchTip (protocolo do Sentry). A API usa `@sentry/node` e o web `@sentry/react`, ligados só com `SENTRY_DSN` (API) e `VITE_SENTRY_DSN` (web). Vão só erros inesperados, com a tag do subdomínio; sem dados pessoais, tracing ou replay. O GlitchTip é o plano hospedado (glitchtip.com), com um projeto para a API e outro para o web.

### Desenvolvimento local

- Por enquanto, o projeto roda só localmente.
- Postgres, SeaweedFS e Mailpit rodam no Docker, via `docker-compose.yml` (`pnpm db:up`).
- API e web rodam no host com `pnpm dev`.
- Os subdomínios de tenant usam `*.localhost` (ex.: `acme.localhost:5173`), que resolve para a máquina local nos browsers modernos.
- **S3 local:** SeaweedFS (`chrislusf/seaweedfs`), API S3 em `http://localhost:8333`.
  - Escolhido em vez do MinIO porque o repositório do MinIO Community Edition foi arquivado em 2026 e parou de publicar imagens Docker oficiais em 2025.
  - As credenciais vêm de `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` em `apps/api/.env`. Sem elas, o SeaweedFS aceita requisições anônimas.
  - `pnpm --filter api s3:setup` cria o bucket (`S3_BUCKET`) com leitura pública e CORS. Idempotente.
  - Com `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` definidos, o SeaweedFS valida as assinaturas do presigned POST (sem elas, rejeita requisições assinadas).
- **E-mail local:** o Mailpit captura todo e-mail que a API envia (ex.: recuperação de senha). SMTP em `localhost:1025`, interface web em `http://localhost:8025`. Nada é entregue em caixas de entrada reais.

## Em aberto

- Nada no momento.
