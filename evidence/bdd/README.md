# Evidências BDD

Verificações executadas em 08/12/2026, no horário de São Paulo, sobre o commit `37b429f7f7e589377f2d2891be289b0aaf027cd3`. Todos os cenários seguem a estrutura Dado, Quando e Então. Cucumber.js 12.9.0, Node.js 24.19.0 e PostgreSQL 17.12 no banco `agenda_test` do Docker Compose.

## Execuções registradas

| Execução | Cenários aprovados | Passos aprovados | Saída original do Cucumber |
| --- | --- | --- | --- |
| M02 · Catálogo e reserva consultável | 2/2 | 8/8 | [Mensagens da M02](M02.ndjson) |
| M03 · Conflito, adjacência e cancelamento | 3/3 | 17/17 | [Mensagens da M03](M03.ndjson) |
| M04 · Validações, expediente e concorrência | 18/18 | 76/76 | [Mensagens da M04](M04.ndjson) |
| Suíte completa 1 · Ordem definida | 25/25 | 111/111 | [Relatório 1](execucao-1.ndjson) |
| Suíte completa 2 · Ordem aleatória com semente 42 | 25/25 | 111/111 | [Relatório 2](execucao-2.ndjson) |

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
| M01 | Reservar em uma agenda isolada para Cliente Fictício A | [Feature](../../test/bdd/features/infraestrutura.feature#L13) | [1](execucao-1.ndjson#L307) · [2](execucao-2.ndjson#L251) |
| M01 | Reservar em uma agenda isolada para Cliente Fictício B | [Feature](../../test/bdd/features/infraestrutura.feature#L14) | [1](execucao-1.ndjson#L321) · [2](execucao-2.ndjson#L295) |
| B01 | Exibir os três serviços cadastrados com preços e duração | [Feature](../../test/bdd/features/catalogo.feature#L5) | [1](execucao-1.ndjson#L115) · [2](execucao-2.ndjson#L472) |
| B02 | Confirmar uma reserva consultável na lista e pelo UUID | [Feature](../../test/bdd/features/consulta.feature#L5) | [1](execucao-1.ndjson#L143) · [2](execucao-2.ndjson#L326) |
| B03 | Rejeitar uma reserva que se sobrepõe parcialmente a outra | [Feature](../../test/bdd/features/regras.feature#L6) | [1](execucao-1.ndjson#L335) · [2](execucao-2.ndjson#L408) |
| B04 | Confirmar dois atendimentos adjacentes | [Feature](../../test/bdd/features/regras.feature#L13) | [1](execucao-1.ndjson#L348) · [2](execucao-2.ndjson#L394) |
| B05 | Rejeitar pedido com nome vazio | [Feature](../../test/bdd/features/validacoes.feature#L13) | [1](execucao-1.ndjson#L388) · [2](execucao-2.ndjson#L237) |
| B05 | Rejeitar pedido com telefone fora do formato | [Feature](../../test/bdd/features/validacoes.feature#L14) | [1](execucao-1.ndjson#L402) · [2](execucao-2.ndjson#L422) |
| B05 | Rejeitar pedido com identificador malformado | [Feature](../../test/bdd/features/validacoes.feature#L15) | [1](execucao-1.ndjson#L416) · [2](execucao-2.ndjson#L209) |
| B05 | Rejeitar pedido com serviço não cadastrado | [Feature](../../test/bdd/features/validacoes.feature#L16) | [1](execucao-1.ndjson#L430) · [2](execucao-2.ndjson#L309) |
| B05 | Rejeitar pedido com início anterior ao agora | [Feature](../../test/bdd/features/validacoes.feature#L17) | [1](execucao-1.ndjson#L444) · [2](execucao-2.ndjson#L450) |
| B05 | Rejeitar pedido com início fora da grade | [Feature](../../test/bdd/features/validacoes.feature#L18) | [1](execucao-1.ndjson#L458) · [2](execucao-2.ndjson#L362) |
| B05 | Rejeitar pedido com data que não existe | [Feature](../../test/bdd/features/validacoes.feature#L19) | [1](execucao-1.ndjson#L472) · [2](execucao-2.ndjson#L195) |
| B06 | Cancelar a reserva e voltar a agendar o mesmo intervalo | [Feature](../../test/bdd/features/regras.feature#L20) | [1](execucao-1.ndjson#L374) · [2](execucao-2.ndjson#L155) |
| B07 | Domingo sem oferta de horários e sem criação | [Feature](../../test/bdd/features/expediente.feature#L5) | [1](execucao-1.ndjson#L267) · [2](execucao-2.ndjson#L381) |
| B07 | Às 17h30 o corte de 30 minutos cabe e a barba de 45 minutos ultrapassa as 18h | [Feature](../../test/bdd/features/expediente.feature#L13) | [1](execucao-1.ndjson#L293) · [2](execucao-2.ndjson#L181) |
| B08 | Consultar com UUID inválido | [Feature](../../test/bdd/features/erros.feature#L13) | [1](execucao-1.ndjson#L154) · [2](execucao-2.ndjson#L281) |
| B08 | Consultar com reserva ausente | [Feature](../../test/bdd/features/erros.feature#L14) | [1](execucao-1.ndjson#L165) · [2](execucao-2.ndjson#L461) |
| B08 | Consultar com limite fora da faixa | [Feature](../../test/bdd/features/erros.feature#L15) | [1](execucao-1.ndjson#L176) · [2](execucao-2.ndjson#L348) |
| B08 | Consultar com serviço não cadastrado | [Feature](../../test/bdd/features/erros.feature#L16) | [1](execucao-1.ndjson#L187) · [2](execucao-2.ndjson#L337) |
| B09 | Tentar cancelar com UUID inválido | [Feature](../../test/bdd/features/erros.feature#L27) | [1](execucao-1.ndjson#L201) · [2](execucao-2.ndjson#L129) |
| B09 | Tentar cancelar com reserva ausente | [Feature](../../test/bdd/features/erros.feature#L28) | [1](execucao-1.ndjson#L215) · [2](execucao-2.ndjson#L436) |
| B09 | Recusar um segundo cancelamento e preservar o primeiro | [Feature](../../test/bdd/features/erros.feature#L31) | [1](execucao-1.ndjson#L234) · [2](execucao-2.ndjson#L270) |
| B09 | Recusar cancelamento no instante em que começa o atendimento | [Feature](../../test/bdd/features/erros.feature#L40) | [1](execucao-1.ndjson#L248) · [2](execucao-2.ndjson#L223) |
| B10 | Dois pedidos independentes disputam intervalos sobrepostos | [Feature](../../test/bdd/features/concorrencia.feature#L5) | [1](execucao-1.ndjson#L126) · [2](execucao-2.ndjson#L115) |
