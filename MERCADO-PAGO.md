# Testes de acesso do Nero Cine

Usar um projeto Supabase de teste com o esquema do Nero Cine, sem usuários reais. Aplicar 20261221_access.sql e 20261227_manager_plans.sql antes de 20261231_checkout.sql. Manter o projeto de produção separado.

- Rodar npm test e npm run build na raiz.
- Com Deno instalado, rodar deno run --no-config --node-modules-dir=none --allow-env supabase/checkout-mock.mjs em processo isolado. O script substitui fetch e Deno.serve apenas nesse processo e usa dados fictícios.
- Configurar a função nero-mp com NERO_SITE_URL (origem HTTPS sem barra final), MP_MODE=test, MP_ACCESS_TOKEN, MP_COLLECTOR_ID do vendedor de teste e MP_WEBHOOK_SECRET. Guardar credenciais apenas nos segredos do Supabase. Nunca usar VITE_ para esses valores.
- Configurar notificações de pagamentos no Mercado Pago em https://<projeto>.supabase.co/functions/v1/nero-mp/webhook. Confirmar a assinatura e a consulta do pagamento. O retorno do navegador não concede acesso.
- Criar cliente Google Web com callback https://<projeto>.supabase.co/auth/v1/callback. Configurar o provedor Google no Supabase e autorizar o retorno à origem do site de teste. Conferir login comum, cancelamento e pareamento por QR.
- Apenas no banco de teste, executar UPDATE nero_private.sales_config SET enabled=true, enforced=true WHERE singleton;
- Testar os três planos com comprador de teste. Conferir pagamento pendente, recusado, aprovado, notificação duplicada, renovação, reembolso integral, VIP e expiração. Conferir avatar, player, TV e aplicativos antigos. Revisar estornos parciais manualmente.
- Para suspender vendas sem remover bloqueios, definir enabled=false. Para voltar ao acesso aberto, também definir enforced=false. Manter o webhook para pagamentos em andamento.
- Antes de produção, validar acesso aos recursos na origem. Bloqueios do cliente não protegem URLs externas públicas. Usar credenciais próprias de produção e MP_MODE=live somente após homologação.
O login Google permanece oculto por padrão. Definir VITE_GOOGLE_LOGIN=true apenas após configurar o provedor e testar o retorno.

## Checkout local com contas fictícias

Com Node 26, em tools/checkout-test, executar npm install e npm start. Abrir http://127.0.0.1:48737/ no computador. Informar apenas o Access Token de teste. O servidor temporário usa um banco em memória e termina após uma hora. Encerrar antes com Ctrl+C. Não encaminhar a porta para fora do computador.

Selecionar um plano por vez. Copiar o link do checkout para um navegador separado, entrar como comprador de teste do painel e usar somente saldo fictício. Aguardar a confirmação antes de escolher outro plano. Consultar pagamento atualiza o estado exibido. A consulta automática ocorre a cada 12 segundos até a aprovação. Não usar conta pessoal.

O laboratório usa a API de preferências sem retorno para localhost e pesquisa pagamentos por referência. Não testa o webhook público nem uma sessão real do Supabase. Em 31/12/2026 o Checkout Pro retornou live_mode true para o vendedor test_user. A função valida o vendedor em /users/me e exige correspondência com MP_COLLECTOR_ID e MP_MODE.

## Estado da homologação em 31/12/2026

No projeto NERO-CINE existem nero_qa.purchases, public.nero_qa_payment e a Edge Function nero-mp-qa. Os segredos de teste são NERO_QA_TOKEN e NERO_QA_SIGN. O webhook de teste termina em /functions/v1/nero-mp-qa. Apenas três referências de teste são aceitas. A consulta por referência foi disparada pelo teste e confirmou os 402 dias. O recebimento espontâneo da notificação não foi confirmado.


## Configuração de produção

A migração 20261231_checkout.sql foi aplicada no projeto do Nero Cine. A função nero-mp foi implantada com os cinco parâmetros de produção no cofre. O Checkout Pro está configurado para Pagamentos (legacy), com URL terminada em /functions/v1/nero-mp/webhook. A verificação de sessão e da assinatura acontece na função.

O simulador oficial confirmou HTTP 200 para um ID fictício assinado. Após duas respostas 404 da API, não houve concessão. IDs de simulação com crédito no banco real: zero. Pedidos fictícios pagos no esquema nero_qa: três. Uma falha temporária 503 na API foi simulada localmente e produziu erro para permitir reenvio.

A interface local verifica até três pedidos pendentes da conta nos últimos sete dias. O site atualizado ainda não foi publicado. A última consulta à sales_config retornou enabled=false e enforced=false. Não habilitar os bloqueios antes de conferir o fluxo completo com uma conta comum. A simulação de entrega não comprova liquidação de pagamento real ou retorno ao aplicativo. Não reutilizar as credenciais de teste.
