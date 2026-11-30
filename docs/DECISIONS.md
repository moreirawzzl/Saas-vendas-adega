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
