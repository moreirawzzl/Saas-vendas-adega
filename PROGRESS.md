# Progresso — 30/11/2026
Fase 1 iniciada, **não concluída**. Nenhuma fase seguinte iniciada operacionalmente.

## Implementado e testado
- 10 testes unitários de domínio/autorização (Node 22.16.0): 10 aprovados, 0 falhas. Inclui teste puro de 30 → 20 unidades, não é uma compra real por três canais.
- Rateio de 1.000 totais em centavos; regras de reserva, conversão e limites.
- TypeScript 5.8.3 strict: `tsc --noEmit` aprovado para os módulos existentes.

## Implementado sem teste real
- SQL inicial de RLS com sete tabelas, role runtime somente leitura, migração de rollback destrutiva para banco descartável, teste SQL e workflow de CI inicial. Sem PostgreSQL/psql disponível; sem CI remoto executado.
- Tokens CSS de tema claro/escuro; sem renderização ou auditoria de acessibilidade.

## Pendências e riscos
- pnpm, Docker, psql ausentes; conexão ao registry.npmjs.org retornou EAI_AGAIN. Sem instalação ou lockfile; sem scan de dependências/secrets/SAST, lint completo ou build web.
- Next.js, Turborepo, Prisma, Auth.js, Redis, BullMQ, Argon2id, sessões e 2FA não instalados nem implementados. Política pura depende de resolver de identidade confiável ainda não criado. Não há app executável, servidor, checkout ou integração real.
- RLS não verificada em banco, auditoria sem cadeia de hash, outbox sem relay, teste de concorrência e idempotência transacional pendentes. Sem rotas, teste e2e, backup ou revisão de segurança.
- Próximo passo: configurar ambiente local com dependências e PostgreSQL descartável, executar testes de isolamento, implementar integração real de autenticação e persistência e completar gates da fase 1.

## v0.0.2 — Web e calculadora
- Implementado: Next.js, interface responsiva, tema claro/escuro, navegação real e calculadora de vendas em centavos, endpoint de saúde HTTP.
- Seis testes adicionais de domínio. Build e checagem web pendentes de CI; o ambiente local não resolve npm. Não declarar aprovação até conferir resultado.
- CI inicial v0.0.1: aprovado (run 46408378927), incluindo RLS; usuário confirmou 10 testes e typecheck no Windows.
- Pendente: Auth.js, login, 2FA, persistência, Prisma, design system completo, lockfile, CSP, acessibilidade automatizada, PDV e demais módulos. Nenhum dado comercial é armazenado pela calculadora.

## v0.0.3 — Identidade e autenticação local
- CI v0.0.2 aprovado: Foundation checks 46409550392 e Web foundation 46409550341. Build e checagem de tipos passaram.
- Implementado nesta versão: esquema identity separado, role adega_auth sem acesso comercial, Argon2id, TOTP criptografado e proteção contra replay, sessões com hash, inatividade e validade absoluta, Auth.js, login e painel protegido em desenvolvimento, comandos de criação de proprietário e PostgreSQL local. Novos testes unitários de credenciais e SQL de privilégios. Resultado desta versão pendente do CI e de teste E2E local.
- Pendente: configuração real do ambiente do usuário, validação E2E, cadastro público, recuperação, Google, OTP WhatsApp, passkeys, gerenciamento de sessões/cargos, step-up recente, rotação de chaves, bloqueio de senhas vazadas, IP limiter/Redis, limites e limpeza de buckets, auditoria completa, Prisma, estoque e PDV. Não publicar em produção.

## v0.0.4 — Aplicação operacional (escopo corrigido)
- Raiz redireciona para painel autenticado, sem landing page comercial. Navegação: painel, produtos, estoque, PDV, vendas, calculadora.
- Implementados serviços reais PostgreSQL para proprietário: cadastro/edição de produto, movimentação de estoque auditada, venda presencial manual com carrinho, registro imutável de itens/preços/custos, transação com locks, idempotência de venda, histórico, indicadores e alertas de estoque baixo. Testes SQL adicionados; E2E ainda pendente.
- v0.0.3: build, teste de credenciais, unitários e typecheck passaram, npm audit falhou no run 46410727674. Resultado v0.0.4 ainda pendente. Não contornar o gate.
- Pendente: produção e onboarding assistido, correção de dependências, E2E real, concorrência 100 compras, funcionários e RBAC granular, expedição, pagamentos integrados, cancelamentos, caixa, contabilidade, despesas, bot, e-commerce, emissão fiscal, backup/monitoramento e demais requisitos. Não é versão comercial pronta.

## v0.0.5 — Correção de inicialização
- v0.0.4: build, typecheck e testes de domínio/credenciais aprovados; Foundation checks (incluindo SQL 003) aprovado. Audit falhou com duas vulnerabilidades críticas transitivas de Auth.js, atualização para beta.32 indicada no log 46411528441.
- Alterado launcher dev para process.loadEnvFile + spawn sem flags; corrigida causa do erro Windows. Verificação no Windows do usuário ainda pendente. Auth.js atualizado; novo CI pendente.

- Redesign da área de trabalho: chrome, navegação recolhível, menu responsivo, login independente, ícones Lucide, animações CSS respeitando reduced-motion, carrinho sticky e gráfico de receita real de sete dias. Inspeção visual e E2E pendentes.

- Adicionado provisionamento PostgreSQL nativo 16 em Windows sem Docker. Reutiliza credenciais locais reconhecidas, recusa banco/papéis existentes, separa runtime, não persiste senha administrativa. Teste interativo Windows pendente.

## v0.0.6 — Financeiro e caixa
- CI v0.0.5: build, tipos, testes, SQL e audit aprovados (46413817120, 46413816974). Usuário confirmou PostgreSQL nativo e criação de proprietário; login e fluxo operacional ainda não confirmados.
- Implementado: abertura/fechamento de caixa, venda vinculada ao turno, resumo por pagamento, saldo físico, diferenças, despesas operacionais pagas por categoria, anulação auditada sem apagar histórico, balanço mensal de receita/custo/despesas, migração 004 incremental e novos testes. CI e E2E desta versão pendentes.
- Pendentes: estornos de venda, sangria/suprimento, contabilidade de partidas dobradas, custo médio/lotes, conciliação, equipe e clientes, onboarding e hospedagem, integrações e demais requisitos. Não é pronto para comercialização.

## v0.0.7 — Clientes, fornecedores e estorno
- CI v0.0.6 aprovado (46421179814 e 46421179757).
- Implementado cadastro, edição, busca e arquivamento de contatos, vínculo cliente-venda e fornecedor-produto; estorno integral auditado, transacional, idempotente e limitado a turno aberto, ajuste de estoque e exclusão da venda estornada dos indicadores e caixa. Migração 005 e testes SQL. Build e E2E desta versão pendentes.
- Pendentes: equipe/RBAC operacional, estorno em turno fechado/parcial, integração real de reembolso, step-up recente, LGPD (exportação/eliminação), paginação, fornecedores/compras completos, QR, loja, WhatsApp, hospedagem. Não comercializar.

## v0.0.8 — Equipe e permissões
- CI v0.0.7 aprovado (46428916628 e 46428915712).
- Adicionados vendedor com credenciais individuais e TOTP via CLI, gerenciamento de permissões no painel, acesso a PDV sanitizado e histórico próprio, verificação de permissão e versão de sessão na transação, bloqueio e invalidação de sessão ao alterar permissões. Migração 006, testes de política e SQL. CI da versão nova e E2E pendentes.
- Pendente: provisionamento por convite web, cargos adicionais, recuperação, step-up recente, relatórios por vendedor, QR, notificações, loja, WhatsApp, entregas, configuração de produção e backup/restore verificado. Não comercializar.

- Adicionado workflow E2E Chromium com banco sintético isolado: login TOTP, cadastro, estoque, caixa, venda, negação financeira ao vendedor, bloqueio de sessão, estorno e fechamento. Primeira execução pendente. Gate não substitui demais testes de concorrência, segurança ou produção.

- Backup local Windows implementado por pg_dump custom, verificação por pg_restore --list e checksum, fora do repo; rotação administrativa de TOTP com revogação das sessões adicionada. Testes no Windows pendentes; backup automático, criptografia/armazenamento externo e restauração ensaiada ainda pendentes. CI código e SQL de f369944 aprovado; gate browser da revisão seguinte ainda não concluído.

## v0.0.9 — Pedidos e alertas
- Corrigido ambiente do gate Chromium: Ubuntu 26.04 era incompatível com Playwright 1.58.2. Fixado Ubuntu 24.04; teste real ainda precisa passar.
- Pedidos manuais, finalização por proprietário via PDV, central de alertas e lembretes internos de retorno. Sem reserva em pedido; preço conferido na venda. Migração 007 e testes. CI pendente.
- Ainda pendentes: captura de recibo, loja pública, envio externo, bot/WhatsApp, onboarding, planos, pagamentos, produção, testes de restauração e segurança integral.

## v0.0.10 — Comprovantes
- Implementação de upload e QR autenticado, limites e isolamento de imagem, migração 008. CI e teste real em celular pendentes. QR remoto exige HTTPS e configuração futura de produção. Não há gateway de pagamento nem emissão fiscal.

- Reforço do QR e migração 009: ticket aleatório de uso único, hash, TTL de cinco minutos, revogação, invalidação na venda e atualização sharp 0.35.6. Terminal físico e antivírus/quarentena ainda não implementados; não publicar em produção.

## v0.0.11
- Build e audit da versão anterior aprovados; E2E confirmou operação até estorno, mas seletor de estoque contou histórico junto com saldo. Corrigido seletor. Adicionado controle comercial manual e migração 010; testes pendentes. Não equivale a pagamentos ou lançamento comercial.

## v0.0.12
- Convite assistido de proprietário e vendedor, com token hash, prazo, revogação, TOTP e acesso restrito. SQL e build ainda precisam passar. Nenhum deploy ou cobrança.

## v0.0.13
- Adicionada configuração de release e documentação de staging/produção. Nenhum ambiente online configurado, nenhuma aprovação comercial. Gates de segurança/backup/fluxos reais pendentes.

- Operação browser chegou a pedido confirmado, PDV e abertura do link de comprovante. Teste travou no preparo de imagem sintética. Fixture substituída por PNG gerado via sharp; input habilitado somente após hidratação React. Novos testes de convite/suspensão adicionados. Resultado ainda pendente.

## v0.0.14 — Loja virtual piloto
- Loja pública por identificador, ativação pelo proprietário, catálogo de itens disponíveis, carrinho, pedido de visitante com telefone, retirada/entrega a combinar, preferência de pagamento e acompanhamento por link privado. Pedido entra na tabela existente como pendente; estoque e financeiro só mudam na finalização pelo PDV. Migração 012, limites iniciais por loja/telefone e isolamento SQL. Sem cobrança online, reserva, contas de clientes ou cálculo de frete. CI, E2E, revisão de segurança e homologação ainda pendentes. Não liberar produção.
