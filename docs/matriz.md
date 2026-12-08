# Matriz de requisitos e verificações

Os requisitos funcionais vêm da página 1 do enunciado. As regras de negócio e os endpoints sugeridos estão na página 2. A matriz cobre a API e os cenários BDD com as decisões documentadas pela equipe.

| Requisito | Comportamento verificado | Etapa e evidência | Teste |
| --- | --- | --- | --- |
| RF01 | Lista serviços com descrição, preço em centavos e duração. | [V03](../evidence/api/v03.md), [V08](../evidence/api/v08.md) | Smoke HTTP de `GET /services` e conferência do catálogo. |
| RF02 | Cria reserva válida e devolve `201` com `Location` após o commit. | [V05](../evidence/api/v05.md) | [Integração de criação](../test/integration/appointments.create.test.cjs). |
| RF03 | Consulta por UUID, pagina por início e UUID e filtra pela data local. | [V06](../evidence/api/v06.md) | [Integração de leitura](../test/integration/appointments.read.test.cjs). |
| RF04 | Cancela reserva confirmada e permite consultar o histórico. | [V07](../evidence/api/v07.md) | [Integração de cancelamento](../test/integration/appointments.cancel.test.cjs). |
| RF05 | Calcula horários conforme duração e rejeita a sobreposição de reservas ativas. | [V05](../evidence/api/v05.md), [V06](../evidence/api/v06.md), [V07](../evidence/api/v07.md) | Integração de criação, leitura e cancelamento. |
| RN01 | Exige nome válido e telefone internacional com `+`. | [V04](../evidence/api/v04.md) | [Jest de regras](../test/unit/appointments.rules.test.cjs) e integração de criação. |
| RN02 | Exige que o serviço exista no catálogo. | [V05](../evidence/api/v05.md), [V06](../evidence/api/v06.md) | Integração de criação e de disponibilidade com serviço ausente. |
| RN03 | Rejeita horários passados e o instante atual. | [V04](../evidence/api/v04.md), [V05](../evidence/api/v05.md) | Jest de regras e integração com relógio controlado. |
| RN04 | Rejeita interseções parciais mesmo sob concorrência e permite adjacência. | [V05](../evidence/api/v05.md) | Integração concorrente e verificação da restrição GiST. |
| RN05 | Rejeita cancelamento de UUID ausente, repetição e pedidos após alcançar o início. | [V07](../evidence/api/v07.md) | Integração de cancelamento, incluindo espera pelo bloqueio da linha. |
| RN06 | Libera o intervalo quando o cancelamento é persistido. | [V07](../evidence/api/v07.md) | Integração de disponibilidade e nova criação no intervalo. |
| RN07 | Completa as validações e o commit antes de confirmar a reserva. | [V05](../evidence/api/v05.md) | Teste HTTP com transação e leitura em conexão independente. |
| Reprodução | Compila, executa as suítes e verifica contrato e seis operações pelo HTTP. | [V08](../evidence/api/v08.md) | [Workflow](../.github/workflows/ci.yml), [smoke](../scripts/smoke.mjs) e execução no Swagger. |

## Cobertura BDD

As tags `@B01` a `@B10` identificam os grupos de cenários. O índice das evidências liga cada exemplo à sua linha no Gherkin e ao resultado em ambas as execuções completas. [Índice de cenários e resultados](../evidence/bdd/README.md#cenários-e-resultados)

| Cenário | Requisitos e regras | Etapa | Feature | Evidência |
| --- | --- | --- | --- | --- |
| B01 · Catálogo com preço e duração | RF01 | M02 | [Catálogo](../test/bdd/features/catalogo.feature) | [Execução M02](../evidence/bdd/M02.ndjson) |
| B02 · Criação e consulta em lista e por UUID | RF02, RF03, RN07 | M02 | [Consulta](../test/bdd/features/consulta.feature) | [Execução M02](../evidence/bdd/M02.ndjson) |
| B03 · Sobreposição parcial | RF02, RF05, RN04 | M03 | [Regras](../test/bdd/features/regras.feature) | [Execução M03](../evidence/bdd/M03.ndjson) |
| B04 · Reservas adjacentes | RF02, RF05, RN04 | M03 | [Regras](../test/bdd/features/regras.feature) | [Execução M03](../evidence/bdd/M03.ndjson) |
| B05 · Nome, contato, serviço, data e grade | RF02, RN01, RN02, RN03, RN07 | M04 | [Validações](../test/bdd/features/validacoes.feature) | [Execução M04](../evidence/bdd/M04.ndjson) |
| B06 · Cancelamento, histórico e novo agendamento | RF04, RF05, RN06 | M03 | [Regras](../test/bdd/features/regras.feature) | [Execução M03](../evidence/bdd/M03.ndjson) |
| B07 · Domingo e limite das 18h | RF02, RF05, RN03, RN07 | M04 | [Expediente](../test/bdd/features/expediente.feature) | [Execução M04](../evidence/bdd/M04.ndjson) |
| B08 · Erros de consulta e disponibilidade | RF03, RF05 | M04 | [Erros](../test/bdd/features/erros.feature) | [Execução M04](../evidence/bdd/M04.ndjson) |
| B09 · Cancelamento ausente, inválido, repetido e no início | RF04, RN05 | M04 | [Erros](../test/bdd/features/erros.feature) | [Execução M04](../evidence/bdd/M04.ndjson) |
| B10 · Disputa entre dois pedidos | RF02, RF05, RN04, RN07 | M04 | [Concorrência](../test/bdd/features/concorrencia.feature) | [Execução M04](../evidence/bdd/M04.ndjson) |

## Injeção de falhas

| Caso | Requisitos e regras | Etapa | Teste | Resultado observado |
| --- | --- | --- | --- | --- |
| Referência | RF02, RF05, RN07 | G01 | [Reserva sem falha](../test/fault/referencia.test.cjs) | `201`, persistência e horário ocupado. |
| F01 · Erro após INSERT | RF02, RF05, RN07 | G02 | [Rollback da criação](../test/fault/criacao-rollback.test.cjs) | `500`, zero linhas após rollback e horário livre. |
| F02 · Atraso na pré-checagem | RF02, RF05, RN07 | G03 | [Timeout](../test/fault/pre-checagem-timeout.test.cjs) | `503`, `57014`, zero tentativas de INSERT e duas leituras vazias. |
| F03 · Erro após UPDATE | RF04, RF05, RN05, RN06 | G04 | [Rollback do cancelamento](../test/fault/cancelamento-rollback.test.cjs) | `500`, reserva confirmada e novo pedido recebe `409`. |
| Reprodução e análise | Entregáveis da injeção de falhas | G05 | [Execução no Compose](../evidence/fault/README.md#reprodução) | [Respostas, estado persistido e análise](../evidence/fault/README.md#resultados-observados). |

## Desempenho

| Cenário | Requisitos | Verificação em cada chamada |
| --- | --- | --- |
| P01 · Catálogo | RF01 | HTTP 200 e catálogo com preço e duração. |
| P02 · Criação | RF02, RF05 | HTTP 201, campos do agendamento, horário e cabeçalho Location. |
| P03 · Listagem | RF03 | HTTP 200, paginação, ordem e registros esperados. |
| P04 · Consulta por UUID | RF03 | HTTP 200 e campos da reserva solicitada. |
| P05 · Cancelamento | RF04, RF05 | HTTP 200, estado CANCELLED e data de cancelamento. |
| P06 · Disponibilidade | RF05 | HTTP 200 e horários livres previstos pelas fixtures. |

A configuração oficial prevê três repetições por endpoint e por nível de carga. [Protocolo de execução](desempenho.md) · [Cenários k6](../perf/scenarios/agenda.js) · [Evidências técnicas](../evidence/performance/README.md)
