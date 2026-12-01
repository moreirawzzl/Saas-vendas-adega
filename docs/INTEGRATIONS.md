# Integrações externas
- Produtos: informar código de barras e consultar; nome e SKU são sugestões, custo e preço continuam manuais. Dados Open Food Facts, atribuição ODbL; revisar obrigações de licenciamento antes de distribuir banco derivado.
- Integrações: CNPJ por BrasilAPI, sem dados de sócios.
- Laboratório: somente NODE_ENV=development, ADEGA_INTEGRATIONS_LAB=1 e ADEGA_INTEGRATIONS_TENANT igual ao UUID de uma adega sintética. ADEGA_MP_TEST_TOKEN deve começar TEST- (GET /users/me, sem cobrança). ADEGA_MELHOR_ENVIO_SANDBOX_TOKEN consulta POST /api/v2/me/shipment/calculate no sandbox, sem compra.
- Produção: pendente OAuth e segredo separado por adega, autorização do recebedor, idempotência, webhook HMAC e consulta autoritativa do pagamento, conferência de moeda/valor/pedido/recebedor, conciliação, expiração e reembolso, dimensões reais, restrições de transporte de álcool e entrega com verificação de maioridade. Não marcar vendas como pagas pelo retorno do navegador. Nenhuma mudança em estoque ou financeiro nesses testes.
- Credenciais nunca entram em logs ou código. Nenhum serviço contratado.
