# Banco inicial
Migração SQL 001: tenant, membership, product, stock_ledger, audit_log, outbox_event, idempotency_key. Chaves compostas e RLS forçada em todas. Grants de leitura apenas para adega_app; escrita aguardará serviços de negócio transacionais. O schema Prisma, usuários globais, sessão, log encadeado, pedidos e financeiro ainda não existem.

```mermaid
erDiagram
 TENANT ||--o{ MEMBERSHIP : contains
 TENANT ||--o{ PRODUCT : owns
 PRODUCT ||--o{ STOCK_LEDGER : records
 TENANT ||--o{ AUDIT_LOG : records
 TENANT ||--o{ OUTBOX_EVENT : emits
 TENANT ||--o{ IDEMPOTENCY_KEY : scopes
```
