# Evidências de injeção de falhas

Verificação em 07/12/2026, no horário de São Paulo, com Node.js 24.19.0, Jest 30.5.2 e PostgreSQL 17.12 no banco `agenda_test`. A API tem como base `af77bd99d8e620fd4217ef5f64249cb9c214cecf` e o ensaio incluiu a árvore BDD `9f89002c32d26719183d19eff673c496feb77edc`.

## Reprodução

```sh
docker compose -p agendafacil-fault --profile test run --rm --build checks npm run test:fault
docker compose -p agendafacil-fault --profile test down --volumes
```

O comando final remove os volumes do projeto descartável. A suíte abre a API em uma porta efêmera e prepara migrações e catálogo. Uma conexão reservada para leitura tem PID PostgreSQL diferente do executor da transação. O relógio fixo permite repetir o atendimento de barba das 10h às 10h45 de 08/12/2026. A saída `FAULT_EVIDENCE` contém as observações registradas durante a execução. [Respostas e leituras em JSON](resultados.json)

## Pontos de injeção e comportamento esperado

| Caso | Funcionalidade e ponto | Falha introduzida | Comportamento esperado |
| --- | --- | --- | --- |
| F01 | RF02 · Criação, depois do INSERT e antes do COMMIT | Erro SQL por divisão por zero na mesma transação | Responder `500` com mensagem genérica, desfazer o INSERT e manter o horário livre. A reserva só pode ser confirmada após o commit (RN07). |
| F02 | RF02 e RF05 · Criação, na pré-checagem de conflito | Atraso de 1 s, acima do limite de 250 ms | Interromper a espera no limite, responder `503` para o cliente tentar de novo e não gravar a reserva, nem depois da resposta (RN07). |
| F03 | RF04 · Cancelamento, depois do UPDATE e antes do COMMIT | Erro SQL por divisão por zero na mesma transação | Responder `500` com mensagem genérica, manter a reserva `CONFIRMED` com `cancelledAt` nulo e continuar recusando outro pedido no mesmo horário com `409` (RN04 e RN06). |

Os três casos tiveram o comportamento esperado, como mostram os resultados a seguir.

## Resultados observados

| Tarefa | Estado inicial e estímulo | Resposta e leitura independente |
| --- | --- | --- |
| G01 · Referência | Agenda vazia e horário livre. Um POST válido usa a transação sem falha. | `201` com `Location`. O leitor observou uma reserva `CONFIRMED` com `cancelledAt` nulo e o horário saiu da grade. [Teste](../../test/fault/referencia.test.cjs) |
| G02 · F01 | Agenda vazia. Depois do INSERT, o executor leu a reserva dentro da transação. O leitor ainda via zero linhas. A conexão da transação executou uma divisão por zero antes do commit. | Erro PostgreSQL `22012` e `500 INTERNAL_ERROR`. O leitor observou zero reservas após o rollback e a disponibilidade voltou livre. [Teste](../../test/fault/criacao-rollback.test.cjs) |
| G03 · F02 | Agenda vazia. A chamada SQL com atraso de 1 s foi injetada no ponto da pré-checagem, sob o `statement_timeout` de 250 ms da própria transação. | PostgreSQL cancelou em 251 ms com `57014`. A resposta `503 CONFLICT_CHECK_TIMEOUT` chegou em 269 ms. Houve zero tentativas de INSERT. O leitor observou zero linhas imediatamente e 1203 ms depois. O horário ficou livre. [Teste](../../test/fault/pre-checagem-timeout.test.cjs) |
| G04 · F03 | Reserva confirmada. O UPDATE retornou `CANCELLED` dentro da transação. O leitor ainda via `CONFIRMED`. Uma divisão por zero interrompeu a transação antes do commit. | Erro PostgreSQL `22012` e `500 INTERNAL_ERROR`. A reserva persistida manteve estado `CONFIRMED` e `cancelledAt` nulo. A grade continuou ocupada e outro POST retornou `409 SLOT_CONFLICT`. [Teste](../../test/fault/cancelamento-rollback.test.cjs) |

O Jest aprovou as quatro suítes com quatro testes. As duas mensagens de divisão por zero no console correspondem aos erros provocados nos casos F01 e F03. O ambiente temporário foi removido.

## Análise

Os casos F01 e F03 consultaram a escrita antes do erro pela mesma transação e reconferiram o estado por outro PID depois da resposta. Isso testa rollback mesmo quando INSERT ou UPDATE já foi executado. Em F02 o cancelamento da consulta aconteceu antes de qualquer tentativa de escrita. As duas leituras delimitam uma janela observada de cerca de 1,2 s após o HTTP. [Códigos de erro PostgreSQL](https://www.postgresql.org/docs/17/errcodes-appendix.html) · [Limite de execução de consultas](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-STATEMENT-TIMEOUT)

1. Registrar no servidor a etapa da transação, o SQLSTATE e um identificador da requisição ajudaria a distinguir os dois `500` observados, mantendo a resposta genérica ao cliente.
2. Medir a latência da pré-checagem e contar `57014` por operação ajudaria a identificar contenção antes de discutir ajuste do limite de 250 ms.
3. Manter a conferência do estado persistido em uma conexão independente como teste de regressão do cancelamento. Ela verifica tanto a reserva quanto a combinação entre estado, grade e tentativa posterior.

A sequência de verificações do workflow inclui `npm run test:fault` com Jest, Cucumber, OpenAPI e smoke. [Workflow](../../.github/workflows/ci.yml)
