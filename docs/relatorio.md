# AgendaFácil — Relatório técnico

## API e persistência

O AgendaFácil foi desenvolvido para gerenciar reservas de uma barbearia e servir de base aos experimentos de teste de software. A equipe selecionou RF01–RF05 do catálogo do enunciado e adotou as regras RN01–RN07, com expediente de segunda a sábado, grade de 15 minutos e limite de cancelamento antes do início. As páginas 1 e 2 do enunciado apresentam os requisitos e as sugestões de interface.

A aplicação é um monólito modular MVC em Node.js, TypeScript e Express. Os módulos de serviços e agendamentos expõem seis operações HTTP. O PostgreSQL persiste o catálogo e as reservas. Migrações versionadas e um seed tornam o ambiente inicial reproduzível. As durações de 30, 45 e 60 minutos permitem observar conflitos que escapariam de uma comparação apenas pelo início das reservas. [Arquitetura](arquitetura.md) · [Contrato OpenAPI](openapi.json)

Na criação, o serviço valida cliente, serviço e intervalo. A restrição GiST garante a ausência de sobreposição entre intervalos ativos no banco. Uma reserva de 10h a 10h45 continua permitindo outro atendimento exatamente às 10h45. O teste concorrente demonstrou um `201` e um `409` para solicitações parcialmente sobrepostas. O cancelamento preserva o registro e libera o intervalo no commit. Na verificação, foi possível criar outra reserva no mesmo intervalo e consultar os dois registros com estados distintos. [Criação transacional](../evidence/api/v05.md) · [Cancelamento](../evidence/api/v07.md)

Os testes unitários usam um relógio controlado para validar os limites do expediente e as entradas. Os testes de integração chamam os endpoints por HTTP e inspecionam o estado em um PostgreSQL isolado. A distribuição inclui Swagger UI, validação da especificação e um smoke que percorre as seis operações de negócio com uma reserva fictícia. [Matriz de requisitos e testes](matriz.md) · [Evidência de reprodução](../evidence/api/v08.md)

## Desafio 1 — BDD

A seção BDD descreve os cenários, o ambiente de execução e os resultados das duas rodadas registradas. [Relatório técnico de BDD](relatorio/index.html)

## Desafio 2 — Injeção de falhas

O experimento avaliou a consistência da agenda após três falhas controladas e usou como referência um POST válido que recebeu `201`. Uma dependência de teste envolve a transação real, injeta o erro e permite conferir o banco por outra conexão PostgreSQL. O fluxo HTTP e a persistência são os mesmos usados pela aplicação. [Implementação e resultados](../evidence/fault/README.md)

No caso F01, a criação executou o INSERT e a transação sofreu um erro antes do commit. A API retornou `500` e a outra conexão encontrou zero linhas, com horário livre. No caso F02, o PostgreSQL encerrou a consulta atrasada em 251 ms sob o limite de 250 ms. A API retornou `503`, nenhuma tentativa de INSERT foi registrada e as duas leituras ficaram vazias. No caso F03, o UPDATE chegou ao estado `CANCELLED` dentro da transação. Após o erro e o rollback, a reserva original continuou `CONFIRMED`, com `cancelledAt` nulo, e a tentativa de reagendar recebeu `409`. [Observações em JSON](../evidence/fault/resultados.json)

Os resultados indicam que a aplicação preservou as regras de disponibilidade nos pontos exercitados. O retorno genérico dos dois `500` pode ser complementado por logs internos com a etapa e o SQLSTATE. Para avaliar a pré-checagem, as métricas de latência e cancelamento da consulta permitem acompanhar o comportamento antes de alterar o limite de tempo. [Análise e melhorias](../evidence/fault/README.md#análise)

## Desafio 3 — Desempenho

O k6 exercita seis operações HTTP em dois níveis de carga constante, com 10 e 30 usuários virtuais e uma pausa de 500 ms entre chamadas. Cada endpoint tem três repetições por condição. Cada rodada tem 10 s de aquecimento e 60 s de medição em fases separadas, com reset do banco isolado e as mesmas fixtures antes de cada fase. Os checks verificam o código HTTP e os dados retornados. [Protocolo e reprodução](desempenho.md) · [Matriz dos cenários](matriz.md#desempenho)

A consolidação registra a latência média, o p95, as requisições por segundo e a taxa de erros por rodada. A comparação por endpoint usa a mediana de cada métrica nas três repetições de cada condição e preserva o p95 individual para consulta. [Consolidador](../perf/report.mjs)

Os testes técnicos verificam os cenários, o isolamento e o processamento da matriz. A análise de desempenho e as conclusões comparativas dependem das 36 rodadas oficiais. [Evidências técnicas](../evidence/performance/README.md)
