# ADR-001 — Fundação isolada
Contexto: nenhum repositório de adega foi localizado e a rede do ambiente não resolve registry.npmjs.org; Docker, psql e pnpm ausentes.
Decisão: criar repositório local independente, manter arquitetura e stack propostas, iniciar domínio puro e SQL explícito de RLS antes do framework. Não publicar ou criar repositório remoto sem destino definido.
Alternativas: editar repositórios existentes (rejeitado por serem outros produtos); instalar stack imediatamente (bloqueado).
Consequências: sem lockfile, Prisma, login ou aplicação web até instalar dependências e executar integração.

# ADR-002 — Dinheiro e estoque
Usar bigint em centavos e quantidades inteiras na primeira camada de domínio. Regras de arredondamento half-away-from-zero, rateio por maiores restos. Quantidades fracionárias e custo de quatro casas serão modelados separadamente antes da operação comercial. Regras puras não substituem transações e locks no banco.

# ADR-003 — Escopo RLS
Papel de execução sem BYPASSRLS, políticas fail-closed, tenant configurado em transação pelo futuro servidor após validar sessão. UUIDs devem ser UUIDv7 gerados pelo servidor na aplicação futura; fixtures SQL são sintéticas. RLS protege contra filtros omitidos, não contra execução arbitrária de SQL pelo próprio papel de aplicação. Não conceder ao cliente acesso SQL.

# ADR-004 — Primeira interface executável
Next.js App Router com dependências diretas fixadas, React e CSS com tokens já existentes. Tailwind/shadcn e lockfile pendentes devido à indisponibilidade do registro npm no ambiente de autoria. A primeira tela e calculadora são públicas, sem dados ou mutações; servidor de desenvolvimento limitado a loopback. Não simular login nem habilitar módulos de dados antes de validar autenticação e banco. Preço-alvo e ponto de equilíbrio conservadores para compensar arredondamentos de centavos.

# ADR-005 — Identidade separada e login local
Auth.js Credentials com JWT criptografado como transporte de token aleatório, cuja hash reside em identity.session. Sessão é consultada no PostgreSQL, e associação ativa do estabelecimento é revalidada por conexão comercial com RLS. Nenhum cadastro administrativo público: CLI com TOTP obrigatório. Role adega_auth possui escopo identity e não acessa app; role adega_app permanece somente leitura. PostgreSQL direto nesta camada inicial para garantir mesma transação de tenant e SQL parametrizado; Prisma permanece planejado para camada de persistência comercial. Login restrito ao servidor de desenvolvimento em loopback enquanto não houver testes E2E e gates de produção. Argon2id 64 MiB/3/1; TOTP AES-GCM com chave única local e AAD por conta (envelope por tenant e rotação pendentes). Limite global e por conta no banco, cinco minutos; Redis, IP e cooldown progressivo ainda pendentes. UUID v4 provisório nas contas; migração para UUIDv7 planejada. Sem modo de produção ou bypass.

# ADR-006 — Aplicação operacional, não landing page
A raiz deve encaminhar ao painel ou login. Operação inicial exclusiva de proprietário, com escopo autenticado em todas as ações e RLS em todas as tabelas comerciais novas. PDV registra somente recebimento confirmado manualmente, com preço conferido contra o carrinho e snapshots no servidor; não é integração de pagamentos. Serviço transacional usa locks ordenados e chave de requisição única por adega, com auditoria e outbox. Limites temporários de catálogo/histórico e ausência de estorno/financeiro completo impedem uso comercial. Provisionamento será responsabilidade da plataforma, jamais do cliente final. Produção bloqueada enquanto gates de segurança e E2E não estiverem completos.

# ADR-007 — Redesign de aplicação operacional
Referências consultadas: https://linear.app/now/behind-the-latest-design-refresh (hierarquia e alinhamento), https://help.shopify.com/en/manual/sell-in-person/getting-started/smart-grid (PDV e acesso a itens), https://motion.dev/docs/react-use-reduced-motion (acessibilidade). Identidade própria, amarelo como acento, navegação compacta, superfícies neutras e transições CSS leves sem nova dependência de animação. Lucide para ícones. Gráfico apenas de vendas reais; estados vazios não simulam receita. Não copiar telas, imagens ou marcas. Testes visuais pendentes.

# ADR-008 — Caixa e resumo financeiro inicial
Um turno aberto por adega, serializado por advisory lock também utilizado na venda e despesa. Vendas legadas permanecem sem turno. Despesas pagas em dinheiro exigem turno aberto e data corrente; anulações preservam histórico e não modificam turno fechado. Balanço usa custo histórico de vendas, exclui despesas anuladas e não duplica compra de mercadoria. Não é contabilidade de partidas dobradas. Sem estorno de vendas ou conciliação nesta etapa. Migração incremental preserva dados existentes.

# ADR-009 — Contatos e estorno integral
Contato segregado por tenant e tipo; aplicação valida tipo e estado ativo antes de novo vínculo. Arquivamento mantém vínculos históricos; não equivale a exclusão LGPD. Estorno apenas pelo proprietário e no caixa aberto original; operador confirma devolução integral do pagamento e de mercadoria revendável. Um evento imutável por venda, com lock de caixa, ajustes de estoque, auditoria e outbox na mesma transação. Não executar reembolso externo; exclusão do agregado pela data original, sem contabilidade de partidas dobradas. Step-up recente e estorno pós-fechamento pendentes.

# ADR-010 — Acesso de vendedor
Concessões explícitas can_sell e can_view_own_sales; proprietário continua com acesso integral, demais cargos negados. Verificação server-side no resolver e novamente em transação com lock de associação, versão de sessão invalida permissões anteriores inclusive após reativação. A consulta de PDV retorna preço e saldo, não custo; histórico filtra actor_id no servidor. Provisionamento via CLI administrativa temporária, nunca pelo cliente comercial. Convite web, outros cargos, step-up e E2E pendentes. Nenhuma liberação para produção.

# ADR-011 — Contratação assistida
Planos manuais por estabelecimento com validade e situação; nenhuma cobrança automática, nenhum preço inventado. Runtime não altera planos. Operador comercial usa CLI administrativa separada, confirma identificador e registra motivo. Revalidação por sessão e transação; ambiente local sem assinatura permanece utilizável. Produção exige plano explícito. Solicitações já em andamento podem terminar após suspensão; gate de produção, convites e cobranças continuam pendentes.

# ADR-012 — Ativação assistida
Convite aleatório privado de 24 horas, hash no banco, segredo TOTP criptografado e consumo em função SQL de escopo fixo, com search_path pg_catalog e EXECUTE apenas adega_auth. O operador provisiona convite, nunca recebe senha do cliente. Cadastro aberto e automação de cobrança não habilitados. Revisão de segurança das funções, teste E2E e recuperação de conta continuam obrigatórios.

# ADR-013 — Release controlada
Homologação com HTTPS, TLS verificado no PostgreSQL, credenciais separadas, preflight e container não-root. Produção opt-in após revisão e aceite. Não expor credencial administrativa no runtime. Operação com planos ativos obrigatória no release. Não presumir disponibilidade gratuita ou contratar infraestrutura.
