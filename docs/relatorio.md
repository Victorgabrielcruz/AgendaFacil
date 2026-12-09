# AgendaFácil — Relatório técnico

A versão completa do relatório, em A4, está em [PDF](relatorio/AgendaFacil-Relatorio.pdf). A fonte editável é a [página HTML](relatorio/index.html).

## API e persistência

O AgendaFácil foi desenvolvido para gerenciar reservas de uma barbearia e servir de base aos experimentos de teste de software. A equipe selecionou RF01–RF05 do catálogo do enunciado e adotou as regras RN01–RN07, com expediente de segunda a sábado, grade de 15 minutos e limite de cancelamento antes do início. As páginas 1 e 2 do enunciado apresentam os requisitos e as sugestões de interface.

A aplicação é um monólito modular MVC em Node.js, TypeScript e Express. Os módulos de serviços e agendamentos expõem seis operações HTTP. O PostgreSQL persiste o catálogo e as reservas. Migrações versionadas e um seed tornam o ambiente inicial reproduzível. As durações de 30, 45 e 60 minutos permitem observar conflitos que escapariam de uma comparação apenas pelo início das reservas. [Arquitetura](arquitetura.md) · [Contrato OpenAPI](openapi.json)

Na criação, o serviço valida cliente, serviço e intervalo. A restrição GiST garante a ausência de sobreposição entre intervalos ativos no banco. Uma reserva de 10h a 10h45 continua permitindo outro atendimento exatamente às 10h45. O teste concorrente demonstrou um `201` e um `409` para solicitações parcialmente sobrepostas. O cancelamento preserva o registro e libera o intervalo no commit. Na verificação, foi possível criar outra reserva no mesmo intervalo e consultar os dois registros com estados distintos. [Criação transacional](../evidence/api/v05.md) · [Cancelamento](../evidence/api/v07.md)

Os testes unitários usam um relógio controlado para validar os limites do expediente e as entradas. Os testes de integração chamam os endpoints por HTTP e inspecionam o estado em um PostgreSQL isolado. A distribuição inclui Swagger UI, validação da especificação e um smoke que percorre as seis operações de negócio com uma reserva fictícia. [Matriz de requisitos e testes](matriz.md) · [Evidência de reprodução](../evidence/api/v08.md)

## Desafio 1 — BDD

Os 25 cenários em Gherkin, com Dado, Quando e Então, cobrem RF01–RF05 e RN01–RN07 por HTTP, com relógio fixo e conferência do banco `agenda_test`. A suíte completa foi executada em ordem definida e em ordem aleatória com semente 42, com 25 cenários e 111 passos aprovados nas duas. [Evidências BDD](../evidence/bdd/README.md) · [Relatório em PDF](relatorio/AgendaFacil-Relatorio.pdf#page=7)

## Desafio 2 — Injeção de falhas

O experimento avaliou a consistência da agenda após três falhas controladas e usou como referência um POST válido que recebeu `201`. Uma dependência de teste envolve a transação real, injeta o erro e permite conferir o banco por outra conexão PostgreSQL. O fluxo HTTP e a persistência são os mesmos usados pela aplicação. [Implementação e resultados](../evidence/fault/README.md)

No caso F01, a criação executou o INSERT e a transação sofreu um erro antes do commit. A API retornou `500` e a outra conexão encontrou zero linhas, com horário livre. No caso F02, o PostgreSQL encerrou a consulta atrasada em 251 ms sob o limite de 250 ms. A API retornou `503`, nenhuma tentativa de INSERT foi registrada e as duas leituras ficaram vazias. No caso F03, o UPDATE chegou ao estado `CANCELLED` dentro da transação. Após o erro e o rollback, a reserva original continuou `CONFIRMED`, com `cancelledAt` nulo, e a tentativa de reagendar recebeu `409`. [Observações em JSON](../evidence/fault/resultados.json)

Os resultados indicam que a aplicação preservou as regras de disponibilidade nos pontos exercitados. O retorno genérico dos dois `500` pode ser complementado por logs internos com a etapa e o SQLSTATE. Para avaliar a pré-checagem, as métricas de latência e cancelamento da consulta permitem acompanhar o comportamento antes de alterar o limite de tempo. [Análise e melhorias](../evidence/fault/README.md#análise)

## Desafio 3 — Desempenho

O k6 exercita seis operações HTTP em dois níveis de carga constante, com 10 e 30 usuários virtuais e uma pausa de 500 ms entre chamadas. Cada endpoint tem três repetições por condição. Cada rodada tem 10 s de aquecimento e 60 s de medição em fases separadas, com reset do banco isolado e as mesmas fixtures antes de cada fase. Os checks verificam o código HTTP e os dados retornados. [Protocolo e reprodução](desempenho.md) · [Matriz dos cenários](matriz.md#desempenho)

A consolidação registra a latência média, o p95, as requisições por segundo e a taxa de erros por rodada. A comparação por endpoint usa a mediana de cada métrica nas três repetições de cada condição e preserva o p95 individual para consulta. [Consolidador](../perf/report.mjs)

A coleta oficial foi executada em 8 de dezembro de 2026 no computador de Víctor, sobre `ce5bc4269fdf0365ee19efa75998e3e107d4346c`. As 36 rodadas registraram **86.035 requisições medidas sem erros**. O RPS mediano ficou próximo de 20 em A e 59 em B. Com 30 VUs, o p95 subiu nas seis operações e o maior p95 mediano foi o da criação, de 13,95 ms. [Comparação oficial](../evidence/performance/official-victor-20261208-181413/comparacao.md) · [Dados por rodada](../evidence/performance/official-victor-20261208-181413/rodadas.csv)

Na rodada `cancel-B1`, os dados brutos registraram um recuo de 5,61 s no relógio, associado ao RPS de 65,88 naquela repetição. O valor original foi preservado e a mediana da condição B do cancelamento ficou em 59,33 RPS. A análise descreve a anomalia, a sensibilidade da comparação e as melhorias propostas. [Análise e limitações](../evidence/performance/official-victor-20261208-181413/analise.md)
