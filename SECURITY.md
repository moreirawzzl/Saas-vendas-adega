# Modelo de ameaças inicial — não certifica ASVS
| STRIDE | Risco | Controle / status |
|---|---|---|
| Spoofing | sessão falsa, OTP roubado | resolver de sessão, Argon2id/TOTP e step-up pendentes; política pura testada |
| Tampering | estoque/financeiro adulterado | CHECK e RLS propostos; testes SQL pendentes; ledger e concorrência pendentes |
| Repudiation | adulteração da auditoria | tabela append-only por grants no SQL; cadeia de hash pendente |
| Information disclosure | fuga entre tenants | RLS forçada e chaves compostas no SQL; testes de banco pendentes |
| Denial of service | spam e reservas | Redis, TTL, cotas, rate limit pendentes |
| Elevation of privilege | IDOR e escalonamento | política fail-closed testada isoladamente; integração nas rotas pendente |

Não expor o banco ou dados reais. A aplicação não está pronta para produção. Checklist ASVS completo e revisão manual são gates pendentes.
