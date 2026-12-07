# Matriz de requisitos e verificações

Os requisitos funcionais vêm da página 1 do enunciado. As regras de negócio e os endpoints sugeridos estão na página 2. A matriz cobre a frente da API e usa as decisões documentadas pela equipe.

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
