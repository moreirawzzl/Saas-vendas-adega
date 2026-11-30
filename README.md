# Adega SaaS — fundação parcial 0.0.1
Plataforma de gestão comercial multi-tenant. **Não é uma aplicação pronta para uso**. O repositório contém código de domínio executável, políticas de autorização isoladas e SQL inicial não validado em PostgreSQL. Não possui interface, login, PDV, integrações ou deploy.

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
