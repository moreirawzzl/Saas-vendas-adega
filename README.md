# Adega SaaS — fundação parcial 0.0.2
Plataforma de gestão comercial multi-tenant. **Não é uma aplicação pronta para uso**. O repositório contém código de domínio executável, políticas de autorização isoladas e SQL inicial não validado em PostgreSQL. Possui interface inicial e calculadora independente; não possui login, PDV, integrações ou deploy. RLS inicial aprovado em CI.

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
