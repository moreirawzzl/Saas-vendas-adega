# Testes
`npm test` executa testes unitários locais; `npm run typecheck` valida os tipos dos módulos implementados. `npm run test:isolation` requer PostgreSQL em banco descartável, provisionamento e migração descritos no README. O teste SQL verifica isolamento de leitura e escrita em produto, ausência de contexto e privilégios do papel runtime. Ainda faltam testes de todas as tabelas, filas, cache, arquivos, rotas, sessão, e2e, carga, concorrência, segurança e acessibilidade. Consulte PROGRESS.md.

## Web v0.0.2
Execute `npm install`, `npm test`, `npm run typecheck`, `npm run build`. Após build, `npm run typecheck:web`. Teste manual: abrir a calculadora, informar custo 5, preço 10, quantidade 10, desconto 10%, taxa 2%, comissão 3%, despesas 10. Resultado esperado R$ 25,50; receita R$ 90,00; margem 28,33%. Alterne o tema, limpe o formulário, teste entradas inválidas e largura de 360 px. A validação manual e os testes E2E ainda estão pendentes.

## Auth v0.0.3
Após npm install, `npm run test:auth`. CI executa provision-auth, migration 002 e auth-isolation.sql. Teste manual obrigatório: seguir README, criar proprietário, entrar com novo TOTP, rejeitar senha incorreta, repetir código utilizado, sair e acessar /painel, confirmar redirecionamento. Testar duas adegas e credenciais com identificador errado. Os testes E2E completos ainda não foram executados.

## Operação v0.0.4
CI executa migration 003 e operations-isolation.sql; valida RLS, privilégios, reconciliação de estoque e snapshots, não o fluxo HTTP. Teste manual com duas adegas: cadastrar item custo R$ 6,00 preço R$ 10,00, entrada 30, vender 5, saldo 25 e lucro bruto R$ 20,00. Tentar 26 unidades (rejeitar); alterar preço durante carrinho (rejeitar); confirmar que histórico não muda. Testar logout e acesso direto às rotas. Teste de concorrência e E2E ainda pendentes.

## Caixa e financeiro
CI aplica 004 e valida isolamento, caixa único, saldo, integridade referencial e privilégios. Teste manual: abrir com R$50, vender R$20 em dinheiro, lançar despesa R$10 em dinheiro, conferir saldo R$60, fechar com R$59 e justificativa. Confirmar que Pix/cartão não aumentam saldo físico e que PDV exige novo caixa. Conferir balanço mensal e histórico legado. E2E ainda pendente.

## Clientes, fornecedores e estorno
CI aplica 005 e testa isolamento de contatos, FK, unicidade de estorno, imutabilidade e reconciliação de exemplo; não substitui E2E. Teste manual: cadastrar fornecedor e vincular produto, cadastrar cliente e selecioná-lo no PDV, vender 1 unidade por dinheiro, estornar no caixa aberto após devolver pagamento e produto, confirmar reposição de uma unidade e redução de receita/caixa, repetir solicitação e verificar que estoque não aumenta novamente. Arquivar contato e conferir que permanece no histórico; tentar estornar após fechar caixa (deve rejeitar).

## Equipe
CI aplica 006 e testa grants, RLS de associação, impossibilidade de promoção pelo papel runtime, versão de sessão e matriz pura. Teste manual: proprietário abre caixa; cria vendedor com CLI; vendedor entra e registra venda, confere somente histórico próprio; tenta acessar /financeiro, /produtos, /equipe e /vendas (nega); proprietário remove permissão ou bloqueia; vendedor deve perder sessão e não conseguir vender. Reativar não restaura sessão anterior. Conferir custo ausente dos dados enviados ao PDV. E2E ainda não executado.

## Browser gate
Workflow Browser operations runs Chromium against a fresh dedicated PostgreSQL 16 database with synthetic accounts only. Tests owner product/stock/cash, seller authorization/own sale, session revocation, reversal and close. Fixtures intentionally refuse other databases. Do not run against personal or commercial data. Browser test outcome pending.

Backup: em ambiente local descartável, executar db:windows:backup, verificar checksum e listar arquivo com pg_restore. Restaurar somente em banco descartável com papéis adequados e verificar contagens/dados e autenticação antes de declarar recuperação funcional. Rotação: criar conta sintética, entrar, executar db:windows:rotate-2fa e confirmar que sessão antiga e código antigo não autenticam. Não testar com dados comerciais.

## Loja virtual piloto
Migração 012 e teste SQL de isolamento na Foundation checks. Browser operations inclui ativar loja, visitante sem login, catálogo isolado, checkout, status privado, confirmação, PDV, saldo final e desativação. Verificar separadamente reenvio idempotente, concorrência com PDV, alteração de preço, tentativa de produto de outro tenant, expiração/suspensão, rate limit e LGPD. Resultado CI ainda não confirmado.
