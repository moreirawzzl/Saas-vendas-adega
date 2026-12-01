# 0.0.1 — Fundação parcial
- Especificação e ADRs iniciais, domínio puro, política de autorização, tokens e proposta de migração RLS com teste de integração.
- Sem serviço web, autenticação, integração externa ou deploy.

## 0.0.2
- Interface local Next.js responsiva e tema persistido.
- Calculadora de vendas, taxas, comissão, resultado, margem, preço-alvo e volume de equilíbrio; seis testes de domínio.
- Endpoint de saúde e job CI de build.

## 0.0.3
- Login local Auth.js com senha Argon2id e TOTP, sessão persistente revogável, esquema de identidade e papel separado.
- CLI para provisionar proprietário e PostgreSQL local opcional; testes de credenciais e isolamento.

## 0.0.4
- Página inicial operacional, produtos, estoque, PDV manual, histórico de vendas, indicadores reais e alertas de reposição.
- Migração 003, transações de vendas, snapshots e testes SQL de isolamento.

## 0.0.5
- Inicialização compatível com Windows: carregamento de .env no processo pai sem flags propagadas ao NODE_OPTIONS.
- Auth.js atualizado para 5.0.0-beta.32, correção indicada pelo audit. Nova auditoria obrigatória.

- Redesign das telas operacionais, navegação responsiva, gráfico de faturamento real e melhoria do PDV.

- Configuração opcional do PostgreSQL nativo no Windows, sem Docker.

## 0.0.6
- Controle de caixa com abertura, fechamento, conferência por meio de pagamento e divergências.
- Despesas pagas, correção auditada e balanço operacional mensal.
- Migração incremental 004 sem reset de banco e testes financeiros.

## 0.0.7
- Cadastros de clientes e fornecedores, vínculos com PDV e produtos, arquivamento.
- Estorno integral manual com devolução de estoque e atualização de indicadores e caixa.
- Migração incremental 005 e teste SQL de isolamento.

## 0.0.8
- Vendedores individuais com login e TOTP, permissões de PDV e histórico próprio, bloqueio e invalidação de sessões.
- Painel de equipe, catálogo sanitizado para vendedor, migração incremental 006 e testes de autorização.

## 0.0.9
- Pedidos manuais com histórico, confirmação, cancelamento e conversão transacional em venda; notificações internas de reposição e retorno a clientes.
- Migração incremental 007, teste de isolamento e runner Chromium fixado em Ubuntu 24.04.

## 0.0.10
- Foto opcional do comprovante vinculada ao carrinho, QR assinado com autenticação, imagem privada reprocessada no servidor e vínculo transacional à venda.

- Reforço de QR: token aleatório de 256 bits, hash, cinco minutos, uso único, revogação e invalidação na venda; atualização sharp 0.35.6 indicada pela auditoria.

## 0.0.11
- Planos manuais, validade, suspensão, histórico administrativo, página Meu plano e isolamento. Corrigido teste de saldo para distinguir histórico.

## 0.0.12
- Ativação assistida por convite privado, senha escolhida pelo cliente, TOTP, consumo atômico e migração 011.

## 0.0.13
- Preparação de release com configuração validada, TLS, papéis separados, cookies seguros, readiness e container não-root.
