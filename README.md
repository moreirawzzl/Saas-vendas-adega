# Adega SaaS — fundação parcial 0.0.4
Plataforma de gestão comercial multi-tenant. **Não é uma aplicação pronta para uso**. O repositório contém código de domínio executável, políticas de autorização isoladas e SQL inicial não validado em PostgreSQL. Possui interface inicial, calculadora independente e login local com segundo fator em validação. Possui PDV presencial manual, produtos e estoque em validação; sem integrações ou deploy. RLS inicial aprovado em CI.

## Verificar código disponível
Requer Node.js 22.16+ e TypeScript 5.8.3 instalado para a checagem de tipos.

```sh
npm test
npm run typecheck
```

## Banco de teste (não usar produção)
Requer PostgreSQL 16 e psql, banco descartável. Execute provision.sql como administrador local uma vez. Configure MIGRATION_DATABASE_URL e TEST_DATABASE_URL para o banco de teste. Execute `npm run db:migrate` e `npm run test:isolation` (o teste precisa de privilégios para criar e assumir role descartável). A senha do papel adega_app deve ser definida separadamente antes de uso real. O script inicial não é um gerenciador de migrações e não deve ser executado novamente em banco já migrado.

## Próxima etapa
Instalar pnpm e stack com acesso ao registro, travar versões e lockfile, validar SQL em PostgreSQL, implementar login e sessões, Prisma, serviços, interface e gates de segurança. Leia docs/SPECIFICATION.md e PROGRESS.md. Não publicar em produção.

## Abrir interface local (Windows ou Linux)
Na raiz: `npm install` e `npm run dev`. Abra http://localhost:3000. Caso a porta esteja ocupada, use `npm run dev -- --port 3001`. A calculadora não necessita de banco. Para verificar: `npm test`, `npm run typecheck`, `npm run typecheck:web` e `npm run build`. Não usar em produção. O lockfile ainda precisa ser gerado e revisado; dependências transitivas não estão travadas.

## Testar login local (opcional; PostgreSQL 16 necessário)
O site e a calculadora funcionam sem banco. Para autenticação, a opção automatizada requer Docker Compose ativo, sem custo de serviço externo. Use apenas um banco local descartável, nunca dados reais:

```sh
npm install
npm run db:local:init
docker compose -f compose.local.yml up -d --wait
npm run db:local:setup
npm run db:owner
npm run dev
```

O comando init cria .env com segredos aleatórios sem sobrescrever arquivo existente. Setup cria roles separadas e aplica 001/002 uma vez; recusa banco existente. Se falhar parcialmente, não apague volumes nem rode novamente às cegas; inspecione o estado. O comando owner solicita nome, identificador, email e senha oculta (12+ caracteres). Adicione a chave exibida manualmente a um aplicativo autenticador (TOTP/SHA1/6 dígitos/30 segundos), confirme um código e aguarde o próximo antes de entrar em http://localhost:3000/login. Não compartilhe a chave, senha ou .env. O login é permitido somente em NODE_ENV=development com ADEGA_LOCAL_AUTH=1. Em outra porta, ajuste AUTH_URL no .env antes de iniciar. Para encerrar o banco, `docker compose -f compose.local.yml stop` preserva os dados.

Sem Docker: PostgreSQL 16 local instalado e roles de runtime sem privilégios elevados; configure .env com URLs e chaves aleatórias, aplique provision.sql e 001 em banco novo, provision-auth.sql e `npm run db:auth:migrate`, então `npm run db:owner`. Não use a URL administrativa como URL de runtime. Para uma instalação anterior com 001 aplicada, aplique somente provision-auth.sql e 002. Nunca reaplique 001 sobre dados existentes.

Autenticação ainda é uma etapa de desenvolvimento: login, painel protegido, expiração e revogação implementados; sem recuperação, Google, OTP WhatsApp, passkeys, cadastro público, administração de usuários, rate limit por IP, CSP completa, auditoria encadeada ou E2E. Não fazer deploy. Auth.js usa JWT criptografado somente como transporte do identificador aleatório da sessão; o banco revalida a sessão e associação a cada acesso.

## Operação local v0.0.4
A raiz abre o painel de gestão após login. Para banco novo, siga a configuração local anterior (setup aplica 001 a 003). Se já aplicou 001 e 002, rode `npm run db:operations:migrate` uma vez. Se houver banco existente, faça backup e valide a migração antes de aplicar. Não apague volumes.

Fluxo: Produtos → cadastrar SKU, custo, preço, mínimo → Estoque → registrar entrada → PDV → selecionar produtos e confirmar pagamento presencial recebido → Vendas → conferir histórico e saldo. O registro não cobra cartão/Pix, não emite nota fiscal, não calcula tributos. Preço alterado durante o carrinho exige atualização e nova conferência. O painel mostra vendas do dia, lucro bruto e estoque baixo com dados do PostgreSQL. Histórico limitado a 100 registros e catálogo a 500 itens nesta versão.

O comerciante não deve executar comandos: provisionamento, infraestrutura, migração, configuração e suporte serão responsabilidade de quem comercializa o SaaS. Esta versão ainda permite login exclusivamente em desenvolvimento local; não é entregável comercial. CI v0.0.3 passou build, testes de credenciais e typecheck, mas falhou no npm audit. Não publicar até resolver e verificar segurança, integração, E2E, permissões e operação completa. O audit não foi desabilitado.

## PostgreSQL nativo no Windows (sem Docker)
Instale PostgreSQL 16 de 64 bits na porta padrão 5432, com usuário postgres e senha própria. Use instalação local dedicada, sem banco adega_dev nem papéis adega_app/adega_auth existentes. Na raiz: `npm install`, `npm run db:windows:setup`, `npm run db:windows:owner`, `npm run dev`. O setup solicita a senha postgres sem eco, cria banco e papéis separados, aplica 001–003, verifica conexões e atualiza apenas as variáveis gerenciadas de .env. A senha administrativa não é armazenada; o comando owner solicita novamente. O setup recusa banco ou papéis existentes; se falhar parcialmente, não apague dados, consulte o estado. Para migrações futuras use credencial administrativa temporária, não URL de runtime. Não compartilhe .env. Não é configuração de produção.

## Atualização v0.0.6 — Caixa e financeiro
Banco nativo Windows já configurado: pare o servidor, execute `git pull origin main`, `npm install`, `npm run db:windows:update`, `npm run dev`. O atualizador pede senha administrativa temporária, aplica 004 uma vez e não recria nem apaga o banco. Faça backup antes de migrar. Novas instalações executam setup normalmente. Vendas antigas permanecem no histórico e balanço mensal, sem vínculo retroativo com caixa. Novas vendas exigem turno aberto. Despesas em dinheiro são vinculadas ao turno; reversão de despesa de turno fechado bloqueada. Fechamento exige conferência e justificativa de divergência. Balanço mensal é operacional simplificado, não contabilidade fiscal ou fluxo bancário. Sem estorno de vendas, pagamentos integrados, contas a pagar, conciliação ou E2E. Produção continua bloqueada.

## Atualização v0.0.7 — Cadastros e estornos
Banco nativo Windows: pare o servidor, faça backup, execute `git pull origin main`, `npm install`, `npm run db:windows:update`, `npm run dev`. O atualizador aplica 004 e 005 quando ausentes. Cadastre clientes e fornecedores nos menus correspondentes; associe fornecedores aos produtos e clientes opcionais ao PDV. Arquivar não exclui histórico. O estorno é integral, manual e restrito ao caixa aberto original, com devolução de itens em condição de revenda e pagamento previamente devolvido pelo operador. O saldo, estoque e relatórios excluem vendas estornadas, mas o histórico preserva os registros originais. Não há estorno bancário automático, parcial ou em turno fechado. Funcionários, permissões de vendedor, recibos QR, loja, WhatsApp e hospedagem continuam pendentes. Produção bloqueada.

## Atualização v0.0.8 — Equipe
Pare o servidor, faça backup e execute `git pull origin main`, `npm install`, `npm run db:windows:update`. Para cadastrar um vendedor em adega existente, execute `npm run db:windows:seller` no CMD e informe a senha postgres, identificador da adega, nome, e-mail e senha escolhida pelo vendedor, além da configuração TOTP no autenticador pessoal do vendedor. Aguarde o próximo código para login. Não compartilhe a chave TOTP. Depois `npm run dev`. O proprietário administra bloqueio, acesso ao PDV e consulta das próprias vendas pelo menu Equipe; mudanças invalidam sessões. Vendedores não recebem custos do catálogo, financeiro, clientes completos ou vendas alheias. O caixa continua sob responsabilidade do proprietário. O provisionamento por convite web e outros cargos ainda não foram implementados; CLI é temporária para teste local. Produção bloqueada.

### Backup local e rotação do autenticador
Execute `npm run db:windows:backup` antes de uma migração. O script usa pg_dump/pg_restore do PostgreSQL 16, exige senha postgres temporária e salva um arquivo custom e checksum SHA-256 fora do repositório (padrão `%USERPROFILE%\\.adega-backups`; `ADEGA_BACKUP_DIR` e `PG_BIN_DIR` podem ser definidos no ambiente). Não envia arquivos nem salva senha administrativa. A validação por listagem não é teste de restauração. O dump contém dados pessoais e hashes de credenciais; mantenha-o em armazenamento privado, criptografado, com retenção definida. Preserve separadamente a chave ADEGA_TOTP_KEY e demais segredos necessários ao ambiente de recuperação. Para trocar TOTP comprometido, `npm run db:windows:rotate-2fa` solicita credencial administrativa e um novo código, e revoga sessões antigas somente após confirmação. Os dois comandos ainda precisam de teste no Windows. Backup automático de produção, cópia externa e ensaio de restauração continuam pendentes.

## Atualização v0.0.9 — Pedidos e central de alertas
Faça backup, pare o servidor, atualize main, execute npm install e npm run db:windows:update, depois npm run dev. A migração 007 é incremental. O proprietário pode cadastrar pedidos manuais com cliente, canal e itens, confirmar/cancelar, abrir o carrinho no PDV e registrar pagamento recebido. A conclusão do pedido e a venda ocorrem na mesma transação; pedidos pendentes não reservam estoque. Preços e disponibilidade são revalidados no caixa. A central Notificações lista estoque baixo e retornos manuais agendados, vencidos e atendidos. Não lê WhatsApp nem envia e-mail. O login continua restrito ao ambiente local. Não publicar em produção.

## v0.0.10 — Comprovante do carrinho
Migrações 008 e 009 incrementais. No PDV, abra Comprovante opcional e clique em Gerar QR / link. O link aleatório dura cinco minutos, é armazenado somente como hash, tem uso único, pode ser revogado e exige mesma conta e vínculo ao carrinho. A migração 009 adiciona os tickets e invalida o QR na venda. A foto é redimensionada, reprocessada e salva em JPEG privado; máximo 750 KB, 100 anexos/dia por estabelecimento, rascunhos antigos são removidos em novos uploads. Ao registrar venda, o anexo passa à venda na mesma transação. O histórico permite visualizar apenas recibos autorizados. QR em outro dispositivo exige ADEGA_RECEIPT_ORIGIN HTTPS realmente acessível, mesma conta no celular, e não está validado em produção. Em localhost use upload no computador. Não guardar dados desnecessários de cartão. Ainda falta política de retenção dos comprovantes definitivos e backup externo. Não fazer deploy público.

## v0.0.11 — Contratação assistida
Migração 010. Painel Meu plano, controle comercial por adega com teste/essencial/profissional, validade e suspensão. Administração técnica: configure MIGRATION_DATABASE_URL temporariamente em terminal privado, execute npm run commercial:list ou npm run commercial:set. Não compartilhe credenciais nem as configure no servidor web. Nenhuma cobrança integrada; preços e contratos são decisão do operador. Sem assinatura local, acesso anterior continua válido; ADEGA_REQUIRE_SUBSCRIPTION=1 testa exigência. Acesso de produção continua bloqueado.

## v0.0.12 — Convites de ativação
Migração 011. Operador autorizado usa npm run commercial:invite -- owner (nova adega com avaliação), seller (adega existente) ou revoke. Exige MIGRATION_DATABASE_URL temporária, ADEGA_TOTP_KEY e AUTH_URL do ambiente; não exponha no runtime web. O cliente recebe link privado de 24h, define senha própria e confirma TOTP no navegador. O token só é armazenado por hash; a ativação é atômica e de uso único. Não enviar links em canais públicos. Login de produção continua bloqueado até validação e configuração.

## v0.0.13 — Preparação de release
Dockerfile, configuração estrita de staging/produção, TLS verificável, dois papéis PostgreSQL, segredo separado, cookies seguros, preflight e readiness. Leia docs/RELEASE.md. Produção requer configuração explícita e ADEGA_COMMERCIAL_APPROVED=1 após gates; não habilite antes. Nenhum deploy ou pagamento executado.

## v0.0.14 — Loja virtual piloto
Faça backup e aplique a migração incremental 012 (`npm run db:windows:update` no banco nativo local). Acesse como proprietário → Minha loja virtual → Loja aberta ao público → Salvar loja. O endereço `/loja/<identificador>` é acessível sem login; compartilhe somente no ambiente autorizado. O visitante pode selecionar itens disponíveis, enviar pedido, escolher retirada ou entrega a combinar e acompanhar por link privado. Não há cobrança online: a preferência de pagamento é informada à loja. Pedidos são pendentes, sem reserva, e somente a finalização no PDV após recebimento atualiza estoque e financeiro. Todos os produtos com saldo positivo ficam públicos quando ativados; loja fechada por padrão. Contas de consumidor, cálculo de frete, gateway, integração WhatsApp e verificação efetiva de idade na entrega ainda precisam de implementação operacional. Não publicar em produção antes dos gates.
