# PROJETO — PLATAFORMA SaaS DE GESTÃO, VENDAS E AUTOMAÇÃO PARA ADEGAS (v2)

## 0. PAPEL, MISSÃO E MODO DE TRABALHO

Atue simultaneamente como: engenheiro de software sênior, arquiteto de sistemas, especialista em AppSec (segurança de aplicações), engenheiro de dados, product designer sênior (UI/UX) e especialista em operações de varejo brasileiro.

**Missão:** construir um produto SaaS comercial, multi-tenant, para gestão completa de adegas (ERP + CRM + PDV + e-commerce + financeiro + estoque + atendimento via WhatsApp + bot + entregas + inteligência comercial), com uma única fonte de verdade de dados.

**Este produto será vendido.** São proibidos: protótipos, telas decorativas, botões sem função, dados fictícios apresentados como reais, retornos simulados em produção, "TODO" em fluxos críticos e funcionalidades que apenas pareçam integradas.

### 0.1 Regras de conduta (inegociáveis)

1. **Implemente de verdade nos arquivos do repositório.** Não entregue apenas explicações ou trechos soltos.
2. **Autonomia técnica:** decida detalhes pequenos sozinho e registre a decisão em `docs/DECISIONS.md` (ADR curto: contexto, decisão, alternativas, consequências). Pergunte somente quando a decisão for comercial, financeira, legal ou irreversível.
3. **Segurança tem precedência sobre velocidade e sobre estética.** Nunca afrouxe um controle de segurança para fazer algo funcionar; se houver conflito, pare e documente.
4. **Honestidade de status:** diferencie sempre `implementado e testado`, `implementado sem teste real (depende de credencial externa)` e `pendente`. Nunca declare algo concluído sem ter executado os comandos de verificação.
5. **Não invente credenciais**, não contrate serviços pagos, não execute operações financeiras reais, não envie mensagens reais a terceiros e não faça deploy em produção sem autorização explícita.
6. **Preserve o que já existe e está correto.** Antes de escrever código, analise o ambiente e o repositório; se houver projeto iniciado, evolua-o em vez de recriá-lo.
7. **Não sobrescreva nem apague** arquivos do usuário, migrações já aplicadas ou dados sem confirmação.
8. **Commits pequenos e semânticos** (Conventional Commits), um por unidade lógica de trabalho.
9. Comece lendo o ambiente (`ls`, `git status`, `package.json`, versões de Node/pnpm/Docker) e só então planeje.

### 0.2 Idioma e localização

- Interface, mensagens de erro, e-mails, notificações e documentação de usuário em **português do Brasil**. Código, nomes de variáveis, commits e comentários técnicos em **inglês**.
- Estrutura de i18n desde o início (`next-intl` ou equivalente), com pt-BR como padrão, para permitir expansão.
- Moeda BRL formatada com `Intl.NumberFormat`; datas no formato `dd/MM/yyyy`; fuso padrão `America/Sao_Paulo`, configurável por estabelecimento. Persistir timestamps em UTC.
- Validação real de **CPF, CNPJ, CEP, telefone (E.164)** e máscaras de entrada. Busca de CEP via serviço configurável.

---

## 1. STACK E ARQUITETURA

### 1.1 Stack-base

Next.js (App Router) + React + TypeScript em modo `strict` · Tailwind CSS · shadcn/ui (Radix) · Lucide · Framer Motion (`motion`) · PostgreSQL · Prisma · Auth.js · Redis · BullMQ · SSE/WebSocket · Recharts · armazenamento S3-compatível (MinIO em dev, S3/R2 em produção) · Zod · WhatsApp Business Cloud API · e-mail transacional (Resend/SES/Gmail API) · Docker/Docker Compose · Vitest + Playwright + Testing Library.

Se existir alternativa tecnicamente superior (ex.: Better Auth no lugar de Auth.js, Drizzle no lugar de Prisma, pgvector/pg-boss), apresente a justificativa **antes** de trocar uma tecnologia estrutural e registre em ADR.

### 1.2 Estrutura sugerida (monorepo pnpm + Turborepo)

```
apps/
  web/            # Next.js: painel admin, PDV, loja, área do cliente, PWA
  worker/         # BullMQ: automações, notificações, relatórios, outbox relay
  bot/            # Serviço do bot WhatsApp + camada de IA (independente do web)
packages/
  db/             # Prisma schema, migrations, seeds, RLS SQL, extensões
  core/           # Domínio: regras de estoque, preço, financeiro, pedidos (puro, testável)
  auth/           # RBAC/ABAC, políticas, sessões, 2FA
  ui/             # Design system (tokens + componentes)
  config/         # tsconfig, eslint, prettier, env schema (Zod)
  observability/  # logger estruturado, tracing, métricas
docs/             # ARCHITECTURE, SECURITY, DATABASE, ADRs, runbooks
infra/            # Docker, compose, scripts de backup/restore, CI
```

Regras de arquitetura:

- **Domínio isolado de framework:** regras de negócio (estoque, custo médio, descontos, comissões, caixa) vivem em `packages/core` como funções/serviços puros, com testes unitários extensivos. Rotas e Server Actions são camadas finas.
- Toda mutação passa por uma **camada de serviço** única (nunca regra de negócio dentro de componente ou rota).
- **Transactional outbox** para eventos de domínio (`order.paid`, `stock.low`, `cash.diverged`…), com relay no `worker`, entrega *at-least-once* e consumidores **idempotentes** (tabela de chaves de idempotência com constraint única).
- O site, o PDV e a loja **continuam funcionando com o bot offline** (acoplamento apenas via fila/eventos/API interna).
- Healthchecks (`/healthz`, `/readyz`), *graceful shutdown* e timeouts em todas as chamadas externas, com *circuit breaker* e *retry* com *backoff exponencial + jitter*.
- Config por variáveis de ambiente validadas com Zod na inicialização (a aplicação **falha ao subir** se faltar ou estiver inválida uma variável obrigatória). Separação rigorosa `development` / `test` / `staging` / `production`.

---

## 2. SEGURANÇA — ESPECIFICAÇÃO DETALHADA (SECURITY-FIRST)

Padrão de referência: **OWASP ASVS 4.0 nível 2** (nível 3 para autenticação, tenant isolation e financeiro), OWASP Top 10 e OWASP API Security Top 10. Crie `SECURITY.md` com **modelo de ameaças (STRIDE)** por módulo, matriz de riscos e checklist ASVS marcado com evidências (arquivo/teste que comprova cada controle).

### 2.1 Autenticação e sessões

- Senhas: **Argon2id** (parâmetros documentados, ex.: m=19–64 MiB, t≥2, p=1), *pepper* opcional via secret, política NIST 800-63B (mínimo 12 caracteres, sem regras de composição absurdas, bloqueio de senhas vazadas via verificação k-anonymity do HIBP, medidor de força).
- **2FA obrigatório** para superadmin, proprietário, administrador e funcionários com acesso financeiro. TOTP (RFC 6238) + **passkeys/WebAuthn** como opção; códigos de recuperação de uso único armazenados com hash.
- Login por WhatsApp (OTP): código de 6 dígitos, validade de 5 min, uso único, hash no banco, no máximo 5 tentativas, *cooldown* progressivo, limite por número/IP/dispositivo, comparação em tempo constante. Proteção contra *SIM-swap*: OTP por WhatsApp **não** é suficiente para ações de alto risco (exigir 2FA forte).
- Login com Google via OIDC com PKCE, validação de `state`/`nonce`, `email_verified` obrigatório. **Nunca** vincular contas só por nome ou e-mail não verificado (prevenção de *account takeover* por pré-cadastro).
- Sessões: cookies `HttpOnly`, `Secure`, `SameSite=Lax` (ou `Strict` no painel), prefixo `__Host-`; **rotação do ID da sessão** após login e elevação de privilégio; expiração absoluta e por inatividade (mais curtas para staff); lista de sessões ativas com revogação individual e "sair de todos os dispositivos"; revogação imediata ao trocar senha/2FA/cargo.
- **Step-up authentication** (reautenticação recente) para: alterar permissões, exportar dados, estornar/cancelar vendas acima de limite, alterar chave de integração, fechar mês, excluir dados.
- Proteção contra *credential stuffing*: limite por conta e por IP, resposta uniforme (sem enumeração de usuários, mesmo tempo de resposta), CAPTCHA/Turnstile adaptativo após falhas, alerta ao titular em login de novo dispositivo/localização.
- Recuperação de acesso: token aleatório de ≥256 bits, armazenado com hash, uso único, validade curta, invalida sessões ao concluir.

### 2.2 Autorização (RBAC + ABAC + tenant)

- Modelo **RBAC com permissões granulares** (`recurso:ação`, ex.: `order:refund`, `price:update`, `report:export`) + atributos (ABAC): limite de desconto por cargo, teto de estorno, horário, terminal/caixa, "apenas próprios registros".
- **Negar por padrão.** Toda rota, Server Action, endpoint de API, consulta em tempo real (SSE/WS), job e arquivo passa por uma função central `authorize(actor, action, resource)`. Teste automatizado que **varre todas as rotas** e falha se alguma não declarar política.
- Proteção contra **IDOR/BOLA** (identificadores não adivinháveis — UUIDv7/ULID — **e** checagem de propriedade/tenant em toda leitura e escrita), **BFLA** e **mass assignment** (schemas Zod de allowlist; nunca repassar o body direto ao ORM).
- Anti-escalonamento: ninguém concede cargo ≥ ao próprio; ninguém edita permissões acima das suas; último proprietário não pode ser removido; trocas de cargo exigem step-up e geram auditoria + notificação ao proprietário.
- Acesso do superadmin a dados de um tenant: **modo de suporte (impersonation)** com justificativa obrigatória, tempo limitado, banner visível, somente leitura por padrão, notificação ao proprietário e auditoria imutável.

### 2.3 Isolamento multi-tenant (defesa em profundidade)

1. `tenant_id` obrigatório (NOT NULL, indexado, parte de chaves únicas compostas) em todas as tabelas de negócio.
2. **Row-Level Security do PostgreSQL** habilitada e *forced*, com `SET LOCAL app.tenant_id` por transação; aplicação conecta com um papel **sem** `BYPASSRLS` e sem ser dono das tabelas. Papel separado e restrito para migrações e para tarefas de superadmin.
3. Extensão do Prisma/camada de repositório que injeta o tenant automaticamente; consultas *raw* proibidas fora de módulos revisados.
4. Namespace por tenant em **cache Redis** (`t:{tenantId}:…`), **filas** (jobs carregam `tenantId` e são revalidados), **S3** (prefixo por tenant + URLs assinadas), **canais SSE/WS**, logs e métricas.
5. Subdomínio/domínio → tenant resolvido no servidor; domínios personalizados validados por DNS (TXT) antes de ativar; proteção contra *host header injection* e *subdomain takeover*.
6. **Suíte de testes de isolamento** obrigatória: usuário do tenant A tenta ler/escrever/enumerar dados, arquivos, cache, fila e eventos em tempo real do tenant B por todos os caminhos — todos devem falhar. Roda no CI a cada PR.

### 2.4 Validação, injeção e hardening da aplicação

- Validação com Zod **no servidor** para toda entrada (body, query, params, headers, webhooks, uploads); *output encoding* por padrão; proibido `dangerouslySetInnerHTML` sem sanitização (DOMPurify com config restritiva) e proibido `eval`/`new Function`.
- SQL: somente consultas parametrizadas; lint que bloqueia `$queryRawUnsafe`.
- **CSRF:** tokens/`SameSite` + verificação de `Origin`/`Host` em todas as mutações (inclusive Server Actions e rotas de API).
- **SSRF:** qualquer requisição a URL fornecida por usuário passa por allowlist, bloqueio de IPs privados/link-local/metadata, resolução DNS validada e limites de tamanho/tempo/redirecionamentos.
- **Cabeçalhos de segurança:** CSP estrita com **nonce** (sem `unsafe-inline`/`unsafe-eval`), `Strict-Transport-Security` (preload), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima (câmera só nas páginas de captura de comprovante), `frame-ancestors 'none'`, COOP/CORP, `Cache-Control: no-store` em páginas autenticadas. CORS restrito por allowlist.
- **Rate limiting** distribuído (Redis, janela deslizante) por IP, usuário, tenant e rota; limites próprios para login, OTP, busca, checkout, upload, webhooks e endpoints do bot; resposta 429 com `Retry-After`. Proteção contra *scraping* do catálogo e *cart-hoarding* (reservas de estoque com TTL).
- Limites de payload, paginação obrigatória com teto, *timeouts* e proteção contra ReDoS/consultas caras (`statement_timeout`).
- Mensagens de erro ao usuário genéricas; detalhes apenas em log interno com ID de correlação. Nunca vazar stack trace, SQL, IDs internos ou existência de registros.

### 2.5 Dados sensíveis, criptografia e secrets

- TLS 1.2+ em tudo (1.3 preferencial); criptografia em repouso (disco/banco/S3).
- **Criptografia em nível de aplicação** (envelope encryption, AES-256-GCM, chaves por tenant, rotação suportada) para: tokens de integração (WhatsApp, provedor de pagamento, fiscal), segredos TOTP, CPF/CNPJ de clientes, documentos de identidade e chaves de API. Busca por CPF via *blind index* (HMAC).
- **Nunca** armazenar PAN/CVV de cartão: pagamentos via provedor com tokenização/checkout hospedado (escopo PCI SAQ-A).
- Secrets só em variáveis de ambiente/secret manager; **nunca** em código, logs, front-end, imagens Docker ou histórico git. `gitleaks`/`trufflehog` em *pre-commit* e CI. Prefixo `NEXT_PUBLIC_` auditado por teste automatizado.
- Logs com **redação automática** de PII e segredos (CPF, telefone, e-mail, tokens, senhas, cabeçalhos `Authorization`/`Cookie`).
- Mascaramento na interface (ex.: `***.456.789-**`) com revelação explícita auditada.

### 2.6 Uploads e comprovantes (QR Code pelo celular)

- Token do QR: ≥256 bits aleatórios (CSPRNG), armazenado **com hash**, validade ≤ 5 min, **uso único** (consumo atômico), vinculado a `tenant + cart + usuário + terminal`, revogável pelo PDV e invalidado ao concluir/cancelar o carrinho.
- Upload via **URL pré-assinada** com condições (tamanho máx., `Content-Type`, prefixo) **ou** proxy do servidor; limite (ex.: 8 MB), tipos permitidos (JPEG/PNG/WebP/PDF), validação por **magic bytes** (não confiar em extensão/MIME do cliente), reprocessamento da imagem (re-encode com `sharp`, remoção de EXIF/GPS), nome de arquivo gerado pelo servidor, proibição de SVG/HTML/executáveis, varredura antivírus (ClamAV) em fila antes de liberar o arquivo, quarentena em caso de suspeita.
- Download apenas por **URL assinada de curta duração** após checagem de permissão e tenant; `Content-Disposition` e `nosniff`; bucket sem acesso público.
- Rate limit por token e por IP; auditoria de criação, consumo e visualização. OCR é apenas assistivo e **nunca** confirma pagamento.

### 2.7 Webhooks e integrações externas

- Verificação de **assinatura HMAC** com comparação em tempo constante e janela de tolerância de tempo (anti-replay); `X-Hub-Signature-256` do WhatsApp; segredo por tenant/integração.
- **Idempotência** por `event_id` com constraint única; resposta rápida (2xx) e processamento assíncrono; reprocessamento seguro; *dead-letter queue* com alerta.
- Pagamento só é considerado confirmado após **evento autenticado do provedor** e/ou consulta direta à API do provedor (nunca por redirecionamento do navegador ou por dado vindo do cliente). Conferir valor, moeda, referência e tenant; tratar *chargeback*, estorno parcial e pagamento duplicado.
- Isolamento de credenciais por tenant; rotação e revogação suportadas; escopos mínimos nas APIs externas.

### 2.8 Segurança do bot e da IA (anti prompt-injection)

- Mensagens de clientes são **dados não confiáveis**, nunca instruções. Separar rigidamente *system prompt*, contexto do tenant e conteúdo do usuário; marcar entradas de terceiros como não confiáveis.
- A IA só atua por **ferramentas tipadas** (function calling) expostas pelo back-end, com schemas Zod, **escopo do cliente e do tenant injetado pelo servidor** (a IA jamais fornece `tenantId`/`customerId`), permissões mínimas, limites de quantidade/valor e confirmação explícita do cliente antes de criar pedido.
- Ferramentas disponíveis ao bot **não incluem**: alterar preço, criar/alterar desconto, ler dados de outros clientes, confirmar pagamento, acessar credenciais, executar comandos administrativos, alterar permissões. Preços, estoque e descontos sempre vêm do banco; a resposta final é **validada contra os dados** (um verificador determinístico confere itens, preços e totais citados antes do envio).
- Defesas: filtro de entrada/saída, detecção de tentativas de *jailbreak*, limite de tokens/custo por conversa e por tenant, bloqueio de vazamento do *system prompt*, logs de ferramentas chamadas com argumentos e resultados, rate limit por número, *kill switch* por tenant e global.
- Fallback determinístico (menus, busca de produtos, status de pedido) quando a IA estiver indisponível; handoff para humano interrompe imediatamente as respostas automáticas naquela conversa (com *lock* para evitar resposta dupla).
- Camada de abstração de provedores de IA (interface única, troca por configuração), sem enviar PII desnecessária ao provedor.

### 2.9 Auditoria imutável

- Tabela `AuditLog` **append-only** (sem UPDATE/DELETE via permissões do banco e gatilho de bloqueio), com: ator, papel, tenant, ação, entidade, antes/depois (diff), IP, user-agent, dispositivo, `correlation_id`, motivo e timestamp.
- **Encadeamento por hash** (cada registro inclui hash do anterior) para detecção de adulteração, com verificação periódica e alerta.
- Eventos obrigatórios: login/falha/2FA, alteração de preço, desconto, cancelamento, estorno, ajuste de estoque, despesas, permissões, cargos, fechamento/reabertura de caixa e de mês, exportações, impersonation, mudanças de integração, acessos a dados sensíveis revelados.
- Detecção de anomalias com alertas: muitos descontos/estornos por vendedor, ajustes de estoque fora do padrão, acessos fora do horário, múltiplos logins falhos, exportações em massa.

### 2.10 LGPD e privacidade

- Papéis definidos: tenant = **controlador**, plataforma = **operador** (contrato/DPA modelo em `docs/legal/`).
- Base legal por finalidade; **consentimento granular e registrado** (versão do texto, data, canal, IP) para marketing, WhatsApp promocional e cookies; *opt-out* em um comando ("SAIR"/"PARAR") respeitado imediatamente em todos os canais.
- Direitos do titular: exportação (portabilidade), correção, **anonimização/exclusão** com política de retenção (dados fiscais/financeiros mantidos pelo prazo legal, demais anonimizados), registro de solicitações com prazo.
- Minimização, política de retenção por tipo de dado, *privacy by default*, RIPD/DPIA modelo, plano de resposta a incidentes (notificação à ANPD e aos titulares), página de política de privacidade e termos geradas por tenant.
- Dados de menores: venda de bebidas alcoólicas apenas a maiores de 18 anos (ver 9.4).

### 2.11 Cadeia de suprimentos, CI/CD e infraestrutura

- Dependências com versões travadas (lockfile), `pnpm audit`/`osv-scanner`, Dependabot/Renovate, SBOM (CycloneDX), verificação de licenças, mínimo de dependências e revisão de pacotes novos.
- Pipeline de CI **bloqueante**: lint → typecheck → testes unitários → integração → isolamento de tenant → e2e → SAST (CodeQL/Semgrep) → scan de secrets → scan de dependências → scan de imagem (Trivy) → build. Branches protegidas, revisão obrigatória, commits assinados quando possível.
- Docker: imagens *multi-stage*, base mínima, usuário **não-root**, filesystem somente leitura quando possível, sem secrets na imagem, `HEALTHCHECK`, rede interna isolada (banco/Redis **nunca** expostos publicamente), Redis com senha/TLS, Postgres com TLS.
- Backups automáticos (PITR do Postgres + snapshots), criptografados, em região separada, **teste de restauração agendado** documentado em runbook, com metas de RPO/RTO. Plano de continuidade e recuperação de desastres.
- Observabilidade: logs JSON estruturados com `correlation_id`, métricas (RED/USE), tracing (OpenTelemetry), monitoramento de erros (Sentry ou self-hosted), alertas de segurança e disponibilidade, painel de status por serviço para o superadmin.
- Ambientes separados com dados distintos; **proibido** usar dados reais de clientes em dev/teste (usar *seed* sintético, marcado claramente como tal).

### 2.12 Segurança no front-end e PWA

- Nenhum token ou segredo no bundle; storage local sem dados sensíveis; *service worker* sem cache de respostas autenticadas sensíveis; limpeza de dados locais no logout.
- Fila offline do PDV com **ID de idempotência gerado no cliente**, reconciliação no servidor e bloqueio de venda offline de itens com estoque crítico; sem vendas duplicadas ou estoque inconsistente após reconexão.
- Proteção contra *clickjacking*, *open redirect* (allowlist de destinos), *tabnabbing* (`rel="noopener noreferrer"`) e vazamento por `Referer`.

### 2.13 Critérios de aceite de segurança (gates da Fase 8)

Antes de qualquer "concluído": zero vulnerabilidades críticas/altas abertas; testes de autorização e isolamento 100% verdes; teste de *race condition* de estoque (≥100 compras concorrentes da última unidade → exatamente 1 sucesso); testes de abuso (rate limit, replay de webhook, token de QR reutilizado/expirado, IDOR, mass assignment, upload malicioso, prompt injection); restauração de backup comprovada; revisão manual dos fluxos de dinheiro.

---

## 3. IDENTIDADE VISUAL E DESIGN SYSTEM

**Direção de arte:** "Software premium de varejo": limpo, confiante, rápido, caloroso. Referências de *qualidade* (não copiar identidades): Stripe, Linear, Vercel, Shopify POS, Square, Mercado Pago. **Anti-metas:** aparência de template gratuito, gradientes roxos genéricos, glassmorphism excessivo, sombras pesadas, emojis como ícones, cards idênticos repetidos sem hierarquia, texto cinza ilegível, animações gratuitas.

### 3.1 Design tokens (fonte única em `packages/ui`)

Defina tokens semânticos em CSS variables + Tailwind (nunca cores "soltas" nos componentes):

**Marca (padrão, sobrescrevível por tenant):**
- `--brand-50 #FEF9C3` · `--brand-400 #FACC15` · `--brand-500 #EAB308` · hover/pressed derivados (≈ -8%/-14% de luminosidade)
- Superfícies: `--bg #FFFFFF`, `--bg-subtle #F8FAFC`, `--surface`, `--surface-raised`, `--border`, `--ring`
- Texto: `--fg #18181B`, `--fg-muted #71717A` (garantir contraste ≥ 4.5:1 sobre as superfícies reais; usar tom mais escuro de cinza para texto pequeno)
- Semânticas: `success` (verde), `warning` (âmbar distinto do amarelo da marca), `danger` (vermelho), `info` (azul) — cada uma com `bg/fg/border` em claro e escuro
- **Regra crítica:** amarelo da marca **nunca** como cor de texto sobre branco; sobre fundo amarelo usar texto `#18181B`. Estados de foco com anel de alto contraste (≥3:1) além do amarelo.
- **Modo escuro** com paleta própria (fundo `#0B0B0D`–`#111113`, superfícies elevadas por luminosidade, não por sombra; amarelo levemente dessaturado para evitar vibração). Respeitar `prefers-color-scheme` + alternância manual persistida; sem *flash* de tema (script inline com nonce).
- **Branding por tenant:** cor primária, logotipo e favicon customizáveis; o sistema calcula automaticamente variações e **valida contraste** (rejeita ou ajusta cores que reprovem WCAG AA).

**Tipografia:** uma família sans de alta qualidade para UI (ex.: Inter/Geist, com `font-feature-settings` de números tabulares) e opcionalmente uma de destaque para títulos da loja; **`tabular-nums` obrigatório** em valores monetários, tabelas e KPIs. Escala modular (12/13/14/16/18/20/24/30/36/48), pesos 400/500/600, `line-height` e *tracking* definidos por nível. Carregar fontes com `next/font` (sem CLS).

**Espaçamento e forma:** grade base de 4 px; raios consistentes (6/8/12/16); bordas finas `1px` com baixa opacidade preferidas a sombras; elevação em 3 níveis, sombras sutis e difusas; densidade configurável (confortável/compacta) — **compacta por padrão no PDV e tabelas**.

**Iconografia:** Lucide com espessura única (1.75), tamanhos 16/20/24, sempre com rótulo acessível.

**Movimento (Framer Motion):** durações 120–240 ms, *easing* `cubic-bezier(.2,.8,.2,1)`, molas suaves apenas para elementos que "entram"; transições de página discretas; animação de sucesso da venda (check desenhado + confete mínimo opcional, ≤1,2 s, **desligável**); gráficos animam na entrada uma vez. **Respeitar `prefers-reduced-motion`** em 100% das animações. Nada de animação que atrase uma tarefa repetitiva (PDV deve parecer instantâneo: resposta visual < 100 ms, *optimistic UI* onde seguro).

### 3.2 Componentes e padrões obrigatórios

Biblioteca interna sobre shadcn/Radix, documentada (Storybook ou página `/design` interna) com todos os estados (default, hover, focus, active, disabled, loading, error, empty):

Button (primário/secundário/ghost/destrutivo, com *loading* e confirmação), Input/Select/Combobox/DatePicker/CurrencyInput/PhoneInput/CPF-CNPJInput, Form com validação em tempo real e mensagens claras, DataTable (ordenação, filtros salvos, colunas configuráveis, seleção em lote, paginação por cursor, virtualização para listas grandes, exportação), Cards/KPIs com *sparklines* e variação vs. período anterior, Tabs, Drawer/Sheet, Modal, Command Palette (Ctrl/⌘+K), Toast (empilhável, com ação "desfazer"), Tooltip, Skeletons fiéis ao layout final, Badges de status com cor **e** ícone/texto, Stepper, Timeline (histórico de pedido/estoque), Empty States ilustrados com chamada para ação, Banners de aviso (assinatura, integração offline), Charts padronizados.

**Dados:** gráficos com paleta acessível (distinguível por daltonismo), rótulos diretos, tooltips ricos, estados vazio/erro/carregando, comparação de períodos, legenda clicável; valores sempre com unidade e período explícitos.

**Padrões de UX:**
- Hierarquia clara: 1 ação primária por tela; ações destrutivas separadas, com confirmação descritiva e "desfazer" quando possível.
- **Feedback imediato para toda ação** (loading → sucesso/erro), erros em linguagem humana com o que fazer a seguir.
- Navegação: sidebar recolhível com grupos, ícones e *tooltips* no modo recolhido, *breadcrumbs*, header com busca global, seletor de loja/caixa, notificações, tema e menu do usuário. Itens do menu aparecem **somente** se o usuário tem permissão.
- Atalhos de teclado documentados (painel `?`): Ctrl/⌘+K busca, `F2` novo atendimento, `F4` pagamento, `F8` finalizar, `Esc` voltar/fechar, `/` focar busca, `N` novo item — configuráveis e sem conflito com leitores de tela.
- Microcopy consistente (tom profissional e próximo, sem jargão, sem exclamação excessiva), terminologia única em todo o sistema.
- Páginas de erro 404/403/500/offline desenhadas; página de manutenção; estados de "sem permissão" explicativos.

### 3.3 PDV — especificação de experiência

Layout em duas colunas (catálogo/busca à esquerda, carrinho e pagamento à direita; tela cheia), foco **automático no campo de busca/leitor**, tolerância a *scanner* USB (entrada rápida + Enter), alvos de toque ≥ 44 px, botões de quantidade grandes, teclado numérico para pagamento, *teclas de atalho visíveis nos botões*, total sempre fixo e legível a 1 m de distância, troco destacado, indicação de estoque em tempo real por item, bloqueio visual de item sem estoque, modo escuro para ambientes de baixa luz, indicação clara de **estado de conexão** e de fila offline, e nenhuma modal bloqueante desnecessária durante a venda.

### 3.4 Loja virtual (e-commerce)

Visual de marca forte e premium, **mobile-first**: fotos consistentes (proporção fixa, fundo limpo, `next/image` com `blur` placeholder), cartões de produto com preço, preço promocional, selo de disponibilidade e botão rápido de adicionar; página de produto com galeria, informações de volume/teor/validade, produtos relacionados e "comprar novamente"; carrinho lateral (drawer) persistente; checkout em poucos passos, com barra de progresso, endereço com validação de CEP, cálculo de frete antes do pagamento, Pix com QR e "copia e cola" e estado de espera com *polling*/SSE; **gate de maioridade** elegante e persistente (ver 9.4); SEO técnico (metadados, `schema.org/Product`, sitemap, Open Graph), Core Web Vitals "bons" (LCP < 2,5 s, INP < 200 ms, CLS < 0,1) como meta mensurada em CI (Lighthouse CI).

### 3.5 Acessibilidade (WCAG 2.2 AA — requisito, não "nice to have")

Contraste mínimo 4.5:1 (texto) e 3:1 (componentes/gráficos); navegação 100% por teclado com ordem lógica e foco visível; *skip links*; semântica HTML correta e ARIA apenas quando necessário; `aria-live` para toasts e atualizações em tempo real; rótulos e descrições em todos os campos; erros associados aos campos; alvos de toque ≥ 24 px (≥ 44 px no PDV); não depender só de cor para transmitir estado; textos redimensionáveis até 200%; legendas/alternativas textuais; testes com `axe-core` no CI (falha o build em violações sérias) e roteiro manual com leitor de tela (NVDA/VoiceOver).

### 3.6 Responsividade e desempenho percebido

Breakpoints definidos (mobile 360+, tablet, desktop, balcão 1366×768 e telas touch 10"); tabelas viram listas/cards no mobile; *skeletons* e *streaming* (Suspense) em vez de spinners longos; *code splitting* por rota; orçamento de desempenho (JS inicial por rota e tamanho de imagens) verificado no CI; PWA instalável com ícones maskable, *splash*, tela offline útil e atualização de versão com aviso.

---

## 4. HIERARQUIA DE CONTAS E PERMISSÕES

Papéis-base (cada um com permissões granulares configuráveis pelo proprietário, **exceto os limites rígidos da plataforma**):

- **Superadmin da plataforma:** cadastrar/suspender/reativar adegas; planos, limites e *feature flags* por plano; assinaturas e cobrança; saúde dos serviços, erros e filas; impersonation auditado (ver 2.2). Não vê dados comerciais dos tenants por padrão.
- **Proprietário:** acesso total ao próprio tenant: faturamento, lucro, funcionários, cargos, permissões, despesas, estoque, relatórios, automações, bot, auditoria, comissões, descontos concedidos, exportações.
- **Administrador:** permissões configuráveis (estoque, vendas, produtos, pedidos, clientes, funcionários).
- **Vendedor:** painel operacional: buscar produtos, ler código de barras, carrinhos, clientes, vendas presenciais e pedidos de WhatsApp, descontos **dentro do seu limite**, anexar recibos, ver **apenas** suas vendas/metas/comissões, abrir/fechar caixa se autorizado.
- **Estoquista:** entradas, saídas, conferência, inventário, validade, perdas, avarias, solicitação de reposição.
- **Entregador:** apenas entregas atribuídas, endereço necessário, status e comprovante; **sem** acesso a dados do cliente além do necessário e por tempo limitado após a entrega.
- **Cliente:** compras, pedidos, entregas, recibos, notificações, preferências, cupons, fidelidade, privacidade.

Regras: proprietário atribui cargo a conta existente; toda alteração de permissão é auditada; ninguém promove a si mesmo ou altera permissões acima das suas; vendedor não vê dados financeiros sensíveis sem permissão explícita; custo/margem de produtos é permissão separada.

---

## 5. LOGIN E CADASTRO

Google (nome, e-mail, foto), WhatsApp + código, e-mail + senha, recuperação, 2FA — conforme 2.1. Cliente pode vincular WhatsApp depois; vinculação a histórico de compras presenciais **somente após verificação segura de identidade** (OTP no telefone cadastrado na venda). Prevenção de duplicidade por chaves únicas normalizadas (e-mail em minúsculas, telefone E.164), com fluxo de **mesclagem manual auditada**. Funcionários: proteção reforçada, sessões controladas, 2FA obrigatório, convite por link de uso único com expiração.

---

## 6. DASHBOARD EXECUTIVO

Tempo real (SSE) e filtrável por período/canal/vendedor, com comparação ao período anterior e cards clicáveis que levam ao relatório de origem. Indicadores: faturamento (dia/semana/mês), lucro bruto e líquido, despesas, valor investido em estoque e valor potencial, itens vendidos, pedidos (pendentes/concluídos/cancelados), clientes aguardando, estoque baixo/zerado, vencimentos próximos, ticket médio, crescimento, vendas por canal (presencial/WhatsApp/site), desempenho de vendedores.

Gráficos: faturamento por período, lucro × despesas, vendas por categoria/funcionário/canal, mapa de calor de horários, mais vendidos, evolução do estoque, formas de pagamento, crescimento da base de clientes. Definições de cada indicador documentadas (tooltip "como é calculado"). Dashboard filtrado por permissão (vendedor vê o próprio). Valores calculados **no servidor** com agregações otimizadas/materializadas.

---

## 7. ESTOQUE

**Produto:** nome, descrição, categoria, marca, SKU, código de barras (EAN-13 validado), imagens, preço de compra, venda e promocional, margem, quantidades (estoque/reservada/disponível), mínimo/máximo, fornecedor, lote, validade, volume, peso, unidade, localização, status. **Variantes e embalagens:** unidade, caixa, fardo, pacote e combos, com **fator de conversão** — vender 1 fardo baixa exatamente N unidades; combos baixam seus componentes.

**Movimentações** (entrada, saída, compra, venda, devolução, perda, quebra, vencido, ajuste, transferência, reserva, cancelamento) com: produto, quantidade, saldo anterior/posterior, responsável, data/hora, motivo e pedido relacionado. O saldo é **derivado e reconciliável** do livro de movimentações (ledger imutável; correção por lançamento de ajuste, nunca por edição).

**Consistência:** sem estoque negativo por padrão; transações `SERIALIZABLE` ou `SELECT … FOR UPDATE`/*advisory locks* e atualização atômica condicional (`UPDATE … WHERE available >= qty`); **reservas com TTL** para carrinhos/checkout/WhatsApp, liberadas automaticamente por job idempotente; baixa definitiva na confirmação. Teste de concorrência obrigatório (ver 2.13). **FEFO** (first-expired-first-out) por lote para produtos com validade; alertas de estoque mínimo, ruptura, vencimento, excesso e sem giro; **sugestão de reposição** baseada no consumo histórico e no *lead time* do fornecedor.

---

## 8. FORNECEDORES E COMPRAS

Cadastro (CNPJ validado, contatos), histórico, comparação de preços, pedidos de reposição, previsão de entrega, recebimento (parcial ou total) com conferência, anexos (NF/comprovantes), contas a pagar, compras parceladas, histórico de variação de custo. Ao confirmar o recebimento: atualiza estoque, **custo médio ponderado** (documentado, com testes) e gera efeitos financeiros **uma única vez** (idempotência). Compra de mercadoria **não** é despesa de resultado no momento da compra (entra em estoque; o custo é reconhecido como CMV na venda).

---

## 9. PDV, RECIBOS POR QR CODE E VENDA DE ÁLCOOL

### 9.1 PDV

Fluxo completo: atendimento → busca (nome/categoria/SKU/código de barras) → carrinho → quantidades → cliente (opcional) → descontos autorizados → pagamento (dinheiro, Pix, crédito, débito, vale, misto, outros configuráveis) → observações → anexos → confirmação → baixa de estoque → efeitos financeiros → histórico do cliente → desempenho do vendedor → comprovante/confirmação. Carrinhos simultâneos, suspender/retomar, histórico de carrinhos, troco automático, desconto em R$ ou %, divisão e pagamento misto, impressão (térmica 58/80 mm via ESC/POS ou impressão do navegador) e recibo digital, cancelamento/devolução/estorno com autorização e motivo, tela cheia e atalhos. A confirmação da venda é **atômica** (estoque + pedido + pagamento + financeiro + outbox em uma transação) e **idempotente**.

### 9.2 Pagamentos

Pagamento online só é "confirmado" por evento autenticado do provedor (ver 2.7). Pix com expiração, conciliação e tratamento de pagamento tardio/duplicado. Taxas de cartão/Pix calculadas por configuração e refletidas no financeiro.

### 9.3 Anexar recibo pelo celular via QR Code

Fluxo: carrinho → "Anexar comprovante pelo celular" → QR exclusivo → celular abre página leve responsiva (sem login completo, escopo restrito ao token) → câmera → recortar/girar/ajustar → enviar → PDV recebe em tempo real (SSE) e exibe a miniatura no carrinho → comprovante fica vinculado ao pedido. Segurança conforme 2.6. Anexo direto pelo computador também. OCR opcional **assistivo**, claramente rotulado como "extraído automaticamente — conferir".

### 9.4 Bebidas alcoólicas (obrigações e controles)

- Venda proibida a menores de 18 anos (ECA, art. 243). **Autodeclaração no site não é suficiente** como único controle: exigir data de nascimento validada + verificação reforçada (ex.: verificação documental/provedor de KYC configurável no checkout ou **conferência de documento com foto na entrega/retirada**, com registro de quem conferiu e quando).
- Entregador/vendedor vê um **checklist obrigatório** de verificação de idade antes de concluir a entrega; recusa registrada como ocorrência (sem baixa de pagamento indevida).
- Regras de horário/local de venda configuráveis por tenant para respeitar legislação municipal/estadual; textos legais de advertência ("Beba com moderação", "Venda proibida para menores de 18 anos") no rodapé e nas páginas de produto, conforme normas de publicidade aplicáveis.
- Registro de aceite e de verificação em auditoria; relatório de conformidade.
- Documente que o sistema **auxilia** a conformidade e que o estabelecimento permanece responsável legal; sem prometer garantia jurídica.

---

## 10. PEDIDOS

Estrutura única para todos os canais (presencial, WhatsApp, e-commerce, manual, delivery, retirada). Status: carrinho → aguardando confirmação → aguardando pagamento → pagamento confirmado → em preparação → pronto para retirada → saiu para entrega → entregue → concluído → cancelado → reembolsado — modelados como **máquina de estados** com transições válidas, permissões por transição e eventos.

Cada pedido guarda **snapshots imutáveis** (preço unitário, custo, descontos, taxas, margem, lucro bruto) no momento da venda — alterar preço depois **nunca** muda vendas passadas. Registra quem criou, alterou, recebeu e finalizou; canal; vendedor responsável (automático pela sessão; reatribuição exige autorização e auditoria; vendas do bot distintas das de vendedores); comprovantes; histórico completo de versões.

---

## 11. FINANCEIRO

**Receitas e despesas** auditadas (categorias, vencimento, pagamento, responsável, recorrência automática, parcelamento, comprovante). **Todo valor monetário em `Decimal`/inteiros de centavos**, com regras de arredondamento explícitas e testes (incluindo divisão de pagamentos e rateio de descontos sem perder centavos). **Lançamentos contábeis simplificados em partidas dobradas** (livro-razão) para garantir consistência e rastreabilidade.

Distinguir claramente: faturamento (competência), recebimento (caixa), lucro e patrimônio em estoque; CMV; margem de contribuição; fluxo de caixa; contas a pagar/receber. **Não contar a compra de mercadoria duas vezes** na apuração do lucro.

**Calculadora financeira** (margem, markup, preço ideal, custo unitário, caixa/fardo, descontos, taxas de pagamento, comissões, lucro estimado, ponto de equilíbrio, ROI, projeção mensal) com **simulação sem alterar o produto**, salvando cenários.

**Caixa:** abertura (valor inicial), movimentos (vendas, suprimentos, sangrias, cancelamentos, estornos), fechamento com esperado × informado por forma de pagamento, diferenças com justificativa obrigatória e alerta ao proprietário; caixa por funcionário/terminal; **fechamento imutável** (reabertura somente com permissão, motivo e auditoria).

**Fechamento mensal automático** (job idempotente) com relatório completo: faturamento, lucros, despesas, estoque inicial/final, compras, CMV, perdas/vencidos, cancelamentos, comparativos, vendedores, melhores/piores produtos, clientes recorrentes, pagamentos, canais, metas e projeções. Exportar PDF/Excel/CSV, imprimir, enviar por e-mail/WhatsApp; histórico preservado; reaberturas e correções registradas. Exportações com marca d'água/identificação do solicitante e auditoria.

---

## 12. VENDEDORES, METAS E COMISSÕES

Perfil por funcionário (foto, cargo, status, permissões, vendas, metas, comissões, caixas). Indicadores: vendas, faturamento, lucro bruto, descontos concedidos, pedidos, ticket médio, horários, itens, cancelamentos, comissões, metas. Ranking e comparativos. Regras de comissão configuráveis (por venda, categoria, meta, faixa), com cálculo versionado e reprodutível. Alertas de anomalia (descontos/cancelamentos atípicos).

---

## 13. WHATSAPP, ATENDIMENTO E BOT

**Integração oficial** (WhatsApp Business Cloud API) como canal do sistema central — nunca um sistema separado. Respeitar janela de 24 h, **templates aprovados** para mensagens fora da janela, consentimento/opt-out, limites de qualidade e políticas do WhatsApp. Webhook seguro (2.7).

**Central de atendimento:** lista de conversas, mensagens (texto, áudio, imagem, documento), cliente e pedidos vinculados, não lidas, tempo de espera, responsável, etiquetas, notas internas, busca, respostas rápidas, transferência entre vendedores; status: novo, aguardando atendimento, automático, humano, aguardando cliente, resolvido, arquivado. Tempo real via SSE/WS com reconexão automática e recuperação de mensagens perdidas.

**Bot:** consulta produtos/estoque/preços/promoções/horários/taxas/catálogo, recomenda itens disponíveis, monta e altera carrinho, aplica cupons válidos, coleta dados de entrega, gera pedido, envia link de pagamento, consulta status, envia recibo e transfere para humano. Fluxo "5 Heineken + 2 gelos": consulta → disponibilidade → desambiguação → carrinho → subtotal → retirada/entrega e taxa → resumo → **confirmação explícita** → pedido → painel → acompanhamento do pagamento → reserva/baixa → notificações. Segurança conforme 2.8. Não inventa preço, produto ou condição.

**Handoff:** humano assume a qualquer momento (bot silencia com *lock*), e devolve depois; sem respostas duplicadas.

**SLA de atendimento:** alertas configuráveis (2/5/10/20 min → alerta inicial/vendedor/admin/proprietário) com escalonamento, mensagem de espera automática **sem** marcar a conversa como resolvida, métricas (primeira resposta, resolução, abandono, conversão, pedidos originados, atendimentos por vendedor), horário comercial considerado no cálculo.

---

## 14. NOTIFICAÇÕES, AUTOMAÇÕES E PESQUISA GLOBAL

- **Notificações multicanal** (WhatsApp, e-mail, in-app, push) para clientes e para a operação (listas do escopo original: pedido recebido/pago/pronto/saiu/entregue, recibo, cupom, estoque baixo, vencimento, cliente sem resposta, falha do bot, divergência de caixa, despesa a vencer, meta, relatório, atividade suspeita). Central in-app com contador, filtros, lidas/não lidas e preferências. Registro de tentativas, falhas, reenvios e status de entrega; **deduplicação**, *quiet hours*, limites de frequência anti-spam, respeito a consentimento e opt-out.
- **Automações** (gatilho, condições, ações, status, histórico, último resultado, erros, teste em modo simulação): filas persistentes, tentativas controladas, idempotência, prevenção de execução duplicada, limites por tenant para evitar *loops* e abuso, e *kill switch*.
- **Pesquisa global (Ctrl+K):** produtos, clientes, pedidos, vendedores, fornecedores, despesas, recibos, conversas, relatórios, configurações — com **filtragem por permissão e tenant no servidor**, busca tolerante a acento/erros (`pg_trgm`/`unaccent`/full-text), resultados agrupados, ações rápidas e navegação por teclado.

---

## 15. E-COMMERCE, CRM, FIDELIDADE, ENTREGAS

- **Loja:** conforme 3.4; catálogo configurável, favoritos, carrinho persistente, cupons, histórico, recomprar, relacionados, checkout (retirada/entrega), acompanhamento, pagamentos integrados, avaliações **verificadas** (somente compradores). Estoque sincronizado em tempo real com PDV e WhatsApp; **a última unidade nunca é vendida duas vezes**.
- **CRM:** perfil completo, segmentação (novos, recorrentes, VIP, inativos, carrinho abandonado, aceitam promoções), campanhas **somente** com consentimento, limites de frequência, auditoria de envios, anotações internas restritas.
- **Fidelidade e cupons:** pontos, cashback, recompensas, cupons individuais/promocionais, primeira compra, indicação; validade, limites (global/por cliente), valor mínimo, produtos/categorias elegíveis, empilhamento e cancelamento; **anti-fraude** (consumo atômico de cupom, limites por CPF/telefone/dispositivo, detecção de auto-indicação e contas múltiplas), razão de pontos **imutável** (ledger).
- **Entregas:** bairros, raio, taxas, pedido mínimo, horários, atribuição de entregadores, status, tentativas, comprovante, previsão (não exibir rastreamento em tempo real sem integração real), retirada no balcão; atualizações automáticas ao cliente.

---

## 16. SaaS / MULTI-TENANT COMERCIAL

Tenant com identidade visual, logotipo, domínio/subdomínio, WhatsApp, integrações e configurações próprias. **Planos configuráveis pelo superadmin** (limites de usuários, produtos, pedidos/mês, mensagens e *feature flags* aplicadas no servidor, nunca só na interface): Básico (estoque, PDV, financeiro básico), Profissional (+ e-commerce, CRM, relatórios avançados, vendedores, notificações), Premium (+ bot, automação avançada, IA). Cobrança mensal recorrente (provedor configurável, ex.: Stripe/Asaas/Pagar.me), trial, upgrade/downgrade com *proration*, régua de inadimplência (aviso → restrição → suspensão **sem apagar dados**), onboarding guiado, exportação de dados do tenant ao encerrar, e cotas com alertas. Prevenção de *noisy neighbor* (limites de uso de filas/IA por tenant).

---

## 17. DOCUMENTOS FISCAIS

Preparar integração com provedores fiscais (NFC-e, NF-e, XML, status, cancelamento autorizado, vínculo ao pedido, envio ao cliente, histórico). **Nunca simular documento fiscal como válido** (marcar ambientes de homologação visivelmente). Diferenciar recibo comercial, comprovante de pagamento e documento fiscal. Considerar regime tributário, ST/ICMS e CFOP configuráveis por produto/tenant; documentar a necessidade de certificado digital A1 e credenciamento do estabelecimento.

---

## 18. MODELO DE DADOS

Entidades mínimas (as do escopo original) **mais**: `OutboxEvent`, `IdempotencyKey`, `LedgerEntry`/`Account` (partidas dobradas), `ConsentRecord`, `DataSubjectRequest`, `SupportAccessGrant` (impersonation), `ApiKey`, `DeviceSession`, `RateLimitEvent` (se aplicável), `AgeVerification`, `StockLedger`, `PriceHistory`, `CostHistory`, `FeatureFlag`, `UsageMeter`.

Requisitos: UUIDv7/ULID como PK; `tenant_id` + índices compostos; *constraints* `CHECK`/`UNIQUE`/FK com política de `ON DELETE` explícita (preferir *soft delete* + anonimização); `Decimal(14,4)`/centavos para dinheiro; `created_at/updated_at/deleted_at`, `version` para controle otimista; índices para consultas críticas (verificados com `EXPLAIN`); particionamento planejado para tabelas de alto volume (mensagens, movimentações, auditoria); migrações reversíveis e testadas; *seeds* sintéticos claramente marcados. Documentar em `DATABASE.md` com diagrama ER (Mermaid).

---

## 19. SINCRONIZAÇÃO TOTAL (CRITÉRIO DE ACEITE ESTRUTURAL)

Cenário obrigatório e automatizado: Heineken com 30 un. → 5 vendidas no PDV, 3 pelo WhatsApp, 2 pelo site → estoque final **20** (considerando reservas); as 3 vendas aparecem **sem recadastro** em dashboard, financeiro, histórico de estoque, pedidos, relatório de vendas, histórico dos clientes identificados, indicadores por canal e desempenho dos vendedores envolvidos. Uma só fonte de verdade, transações, idempotência, eventos de domínio e *outbox*. Incluir teste de reconciliação (soma de movimentações = saldo; soma de pedidos = receitas = lançamentos).

---

## 20. TESTES E QUALIDADE

- **Pirâmide:** unitários (domínio: estoque, custo médio, preço, comissão, caixa, arredondamento) → integração (banco real em container, filas, webhooks) → e2e Playwright (fluxos críticos em desktop e mobile) → carga (k6: PDV, checkout, webhooks) → segurança (seção 2.13) → acessibilidade (axe) → visual regression nos componentes-chave.
- **Property-based testing** (fast-check) para cálculos financeiros e fatores de conversão.
- Cobertura mínima: 90% em `packages/core`, 80% global; **cenários obrigatórios** do escopo original (cadastro, login, Google, OTP, cargos, produtos, entrada, vendas por canal, reservas, concorrência, cancelamento, estorno, descontos, pagamentos, cálculos, caixa, relatório mensal, notificações, QR, tempo real, handoff, falhas e reconexão, webhooks duplicados, permissões, acesso indevido, isolamento, responsividade, acessibilidade).
- Testes simulados (mocks/sandbox) **claramente rotulados** e separados dos testes reais com credenciais; integrações que dependem de credenciais externas devem ter a estrutura real implementada, documentada em `INTEGRATIONS.md` e um modo *sandbox* oficial do provedor.
- Todo botão, formulário, filtro e menu deve ter teste ou verificação manual registrada; **nenhum elemento decorativo**.

---

## 21. FASES E DEFINIÇÃO DE PRONTO

Fases: **1** Fundação (arquitetura, banco, auth, multi-tenancy + RLS, permissões, design system, layout, segurança base, CI) → **2** Operação (produtos, estoque, fornecedores, compras, PDV, pedidos, QR de recibos) → **3** Financeiro (receitas, despesas, calculadora, fluxo de caixa, caixa, relatórios, vendedores, comissões) → **4** E-commerce (catálogo, carrinho, checkout, contas, pagamentos, entregas, verificação de idade) → **5** WhatsApp e automação (central, API oficial, bot, notificações, automações, SLA) → **6** Inteligência comercial (CRM, fidelidade, metas, relatórios avançados, reposição, projeções) → **7** Comercialização (planos, assinaturas, superadmin, personalização, onboarding, fiscal) → **8** Qualidade e produção (testes completos, revisão de segurança, otimização, docs, backups, monitoramento, deploy).

**Definition of Done de cada fase** (não avance sem cumprir):
1. Testes (unit + integração + e2e relevantes) verdes.
2. `lint`, `typecheck` e `build` sem erros/avisos relevantes.
3. Testes de autorização e de isolamento de tenant verdes para tudo que foi criado.
4. Scans de segurança (SAST, secrets, dependências) sem achados críticos/altos.
5. Acessibilidade (axe) e responsividade verificadas nas telas novas; estados loading/vazio/erro implementados.
6. Migrações aplicadas e reversíveis; *seed* sintético atualizado.
7. Auditoria registrada para toda ação sensível criada na fase.
8. Documentação e `PROGRESS.md` atualizados; ADRs registrados.
9. Commits organizados (Conventional Commits) e `CHANGELOG.md` atualizado.
10. Relatório objetivo ao usuário: o que foi feito, como verificar, o que depende de credenciais, riscos conhecidos e próximos passos.

---

## 22. DOCUMENTAÇÃO E CONTINUIDADE

Criar: `README.md`, `ARCHITECTURE.md`, `DATABASE.md`, `SECURITY.md` (com modelo de ameaças e checklist ASVS), `API.md` (OpenAPI), `ROADMAP.md`, `TESTING.md`, `DEPLOYMENT.md`, `INTEGRATIONS.md`, `PROGRESS.md`, `CHANGELOG.md`, `CLAUDE.md`, `.env.example`, `docs/DECISIONS.md`, `docs/runbooks/` (incidente de segurança, restauração de backup, rotação de chaves, vazamento de dados, falha do bot/WhatsApp) e `docs/legal/` (modelos de termos, política de privacidade, DPA, RIPD — sinalizando que exigem revisão por advogado).

- `CLAUDE.md`: regras permanentes (as de 0.1 e a seção de segurança resumida como **checklist de PR**), convenções de código, comandos (`dev`, `test`, `lint`, `typecheck`, `build`, `db:migrate`, `db:seed`, `test:isolation`, `test:e2e`), estrutura do monorepo e armadilhas conhecidas.
- `PROGRESS.md`: concluído, em andamento, pendente, problemas conhecidos, testes realizados (com data e resultado), decisões técnicas e próximos passos — de forma que qualquer sessão futura retome sem perder contexto.

---

## 23. EXECUÇÃO

Comece agora, nesta ordem: (1) analisar o ambiente e o repositório; (2) registrar plano, ADRs iniciais e o modelo de ameaças; (3) configurar monorepo, CI, lint, tipos e *pre-commit* com scan de secrets; (4) modelar o banco com RLS e escrever os testes de isolamento **antes** das funcionalidades; (5) autenticação, 2FA, RBAC e auditoria; (6) design system e layout administrativo; (7) seguir as fases na ordem.

Ao final de cada fase, apresente um resumo curto e verificável. Se algo depender de decisão comercial, legal ou de credencial externa, **registre e siga adiante com configuração personalizável** em vez de bloquear o desenvolvimento.

Priorize soluções gratuitas no ambiente de desenvolvimento e documente custos e limitações de produção (WhatsApp por conversa, IA por token, SMS/OTP, armazenamento, provedor fiscal, provedor de pagamento).

O objetivo final: uma plataforma segura, bonita, rápida e confiável que um proprietário de adega usa todos os dias para administrar praticamente toda a operação — e que você, como engenheiro responsável, assinaria como pronta para produção.
