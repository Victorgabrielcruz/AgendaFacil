# Evidências BDD

Verificações executadas em 07/12/2026, no horário de São Paulo. Base da API `af77bd99d8e620fd4217ef5f64249cb9c214cecf`. Cucumber.js 12.9.0, Node.js 24.19.0 e PostgreSQL 17.12 no banco `agenda_test` do Docker Compose.

## Execuções registradas

| Execução | Cenários aprovados | Passos aprovados | Saída original do Cucumber |
| --- | --- | --- | --- |
| M02 · Catálogo e reserva consultável | 2/2 | 6/6 | [Mensagens da M02](M02.ndjson) |
| M03 · Conflito, adjacência e cancelamento | 3/3 | 17/17 | [Mensagens da M03](M03.ndjson) |
| M04 · Validações, expediente e concorrência | 18/18 | 60/60 | [Mensagens da M04](M04.ndjson) |
| Suíte completa 1 · Ordem definida | 25/25 | 93/93 | [Relatório 1](execucao-1.ndjson) |
| Suíte completa 2 · Ordem aleatória com semente 42 | 25/25 | 93/93 | [Relatório 2](execucao-2.ndjson) |

As duas execuções completas tiveram o mesmo conjunto de cenários, em ordens diferentes. Cada cenário usa HTTP e começa com a tabela de agendamentos vazia. A data do sistema sob teste fica em 07/12/2026 às 10h no fuso da barbearia. As saídas usam o formato Cucumber Messages. [Formato de relatórios](https://github.com/cucumber/cucumber-js/blob/v12.9.0/docs/formatters.md#message)

A corrida retornou `201`, `409 SLOT_CONFLICT` e uma única reserva ativa na execução da M04 e nas duas execuções completas. Os anexos `application/json` de cada relatório registram os códigos HTTP, o estado observado e a quantidade de linhas.

## Reproduzir com Docker

Em um projeto Compose descartável, execute os comandos abaixo. A opção `--tags` permite rodar M02, M03 ou M04 separadamente.

```sh
docker compose -p agendafacil-bdd --profile test run --rm --build checks npm run test:bdd
docker compose -p agendafacil-bdd --profile test run --rm checks sh -ec 'npm run build && ./node_modules/.bin/cucumber-js --tags @M04'
docker compose -p agendafacil-bdd --profile test run --rm checks sh -ec 'npm run build && ./node_modules/.bin/cucumber-js --order random:42'
docker compose -p agendafacil-bdd --profile test down --volumes
```

O comando final remove os volumes desse projeto. Para manter um relatório fora do contêiner, use um contêiner nomeado e copie a saída antes da limpeza.

```sh
docker compose -p agendafacil-bdd --profile test run --name agendafacil-bdd-relatorio checks sh -ec 'npm run build && ./node_modules/.bin/cucumber-js --format message:/tmp/execucao.ndjson'
docker cp agendafacil-bdd-relatorio:/tmp/execucao.ndjson ./execucao.ndjson
docker rm agendafacil-bdd-relatorio
docker compose -p agendafacil-bdd --profile test down --volumes
```

## Cenários e resultados

| Cenário | Exemplo executado | Fonte Gherkin | Resultado nos relatórios |
| --- | --- | --- | --- |
| M01 | Reservar em uma agenda isolada para Cliente Fictício A | [Feature](../../test/bdd/features/infraestrutura.feature#L13) | [1](execucao-1.ndjson#L284) · [2](execucao-2.ndjson#L238) |
| M01 | Reservar em uma agenda isolada para Cliente Fictício B | [Feature](../../test/bdd/features/infraestrutura.feature#L14) | [1](execucao-1.ndjson#L298) · [2](execucao-2.ndjson#L280) |
| B01 | Exibir os três serviços cadastrados com preços e duração | [Feature](../../test/bdd/features/catalogo.feature#L5) | [1](execucao-1.ndjson#L112) · [2](execucao-2.ndjson#L435) |
| B02 | Confirmar uma reserva consultável na lista e pelo UUID | [Feature](../../test/bdd/features/consulta.feature#L5) | [1](execucao-1.ndjson#L136) · [2](execucao-2.ndjson#L307) |
| B03 | Rejeitar uma reserva que se sobrepõe parcialmente a outra | [Feature](../../test/bdd/features/regras.feature#L6) | [1](execucao-1.ndjson#L312) · [2](execucao-2.ndjson#L381) |
| B04 | Confirmar dois atendimentos adjacentes | [Feature](../../test/bdd/features/regras.feature#L13) | [1](execucao-1.ndjson#L325) · [2](execucao-2.ndjson#L367) |
| B05 | Rejeitar pedido com nome vazio | [Feature](../../test/bdd/features/validacoes.feature#L12) | [1](execucao-1.ndjson#L363) · [2](execucao-2.ndjson#L224) |
| B05 | Rejeitar pedido com telefone fora do formato | [Feature](../../test/bdd/features/validacoes.feature#L13) | [1](execucao-1.ndjson#L375) · [2](execucao-2.ndjson#L393) |
| B05 | Rejeitar pedido com identificador malformado | [Feature](../../test/bdd/features/validacoes.feature#L14) | [1](execucao-1.ndjson#L387) · [2](execucao-2.ndjson#L198) |
| B05 | Rejeitar pedido com serviço não cadastrado | [Feature](../../test/bdd/features/validacoes.feature#L15) | [1](execucao-1.ndjson#L399) · [2](execucao-2.ndjson#L292) |
| B05 | Rejeitar pedido com início anterior ao agora | [Feature](../../test/bdd/features/validacoes.feature#L16) | [1](execucao-1.ndjson#L411) · [2](execucao-2.ndjson#L417) |
| B05 | Rejeitar pedido com início fora da grade | [Feature](../../test/bdd/features/validacoes.feature#L17) | [1](execucao-1.ndjson#L423) · [2](execucao-2.ndjson#L337) |
| B05 | Rejeitar pedido com data que não existe | [Feature](../../test/bdd/features/validacoes.feature#L18) | [1](execucao-1.ndjson#L435) · [2](execucao-2.ndjson#L186) |
| B06 | Cancelar a reserva e voltar a agendar o mesmo intervalo | [Feature](../../test/bdd/features/regras.feature#L20) | [1](execucao-1.ndjson#L351) · [2](execucao-2.ndjson#L150) |
| B07 | Domingo sem oferta de horários e sem criação | [Feature](../../test/bdd/features/expediente.feature#L5) | [1](execucao-1.ndjson#L246) · [2](execucao-2.ndjson#L354) |
| B07 | Às 17h30 o corte de 30 minutos cabe e a barba de 45 minutos ultrapassa as 18h | [Feature](../../test/bdd/features/expediente.feature#L12) | [1](execucao-1.ndjson#L270) · [2](execucao-2.ndjson#L174) |
| B08 | Consultar com UUID inválido | [Feature](../../test/bdd/features/erros.feature#L12) | [1](execucao-1.ndjson#L145) · [2](execucao-2.ndjson#L266) |
| B08 | Consultar com reserva ausente | [Feature](../../test/bdd/features/erros.feature#L13) | [1](execucao-1.ndjson#L154) · [2](execucao-2.ndjson#L426) |
| B08 | Consultar com limite fora da faixa | [Feature](../../test/bdd/features/erros.feature#L14) | [1](execucao-1.ndjson#L163) · [2](execucao-2.ndjson#L325) |
| B08 | Consultar com serviço não cadastrado | [Feature](../../test/bdd/features/erros.feature#L15) | [1](execucao-1.ndjson#L172) · [2](execucao-2.ndjson#L316) |
| B09 | Tentar cancelar com UUID inválido | [Feature](../../test/bdd/features/erros.feature#L25) | [1](execucao-1.ndjson#L184) · [2](execucao-2.ndjson#L124) |
| B09 | Tentar cancelar com reserva ausente | [Feature](../../test/bdd/features/erros.feature#L26) | [1](execucao-1.ndjson#L196) · [2](execucao-2.ndjson#L405) |
| B09 | Recusar um segundo cancelamento e preservar o primeiro | [Feature](../../test/bdd/features/erros.feature#L29) | [1](execucao-1.ndjson#L215) · [2](execucao-2.ndjson#L257) |
| B09 | Recusar cancelamento no instante em que começa o atendimento | [Feature](../../test/bdd/features/erros.feature#L38) | [1](execucao-1.ndjson#L229) · [2](execucao-2.ndjson#L212) |
| B10 | Dois pedidos independentes disputam intervalos sobrepostos | [Feature](../../test/bdd/features/concorrencia.feature#L5) | [1](execucao-1.ndjson#L121) · [2](execucao-2.ndjson#L112) |
