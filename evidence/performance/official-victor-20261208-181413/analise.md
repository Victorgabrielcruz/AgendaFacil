# Análise das rodadas oficiais do k6

## Coleta e método

Víctor conduziu a coleta em seu computador em 8 de dezembro de 2026. Os metadados e o comparativo gerado pelo consolidador preservam o campo de operadores informado na abertura da execução. A reprodução independente em outra máquina está na [issue #27](https://github.com/Victorgabrielcruz/AgendaFacil/issues/27).

O candidato medido foi `ce5bc4269fdf0365ee19efa75998e3e107d4346c`. O protocolo registra 36 rodadas com 60 segundos configurados de medição e 10 segundos de aquecimento separado. Usamos 10 VUs em A e 30 em B, com pausa de 0,5 s após cada chamada. As fixtures foram restauradas e conferidas entre fases. Os commits de publicação acrescentam as evidências e a documentação ao candidato medido. [SHA e ambiente](run.json) · [Protocolo](../../../docs/desempenho.md)

## Resultados

As fases medidas registraram 86.035 requisições e zero erros de operação. Cada célula apresenta as medianas de três repetições em A e três em B. O p95 de cada rodada foi preservado junto de seu resumo e arquivo bruto.

| Operação | Média A / B (ms) | p95 A / B (ms) | RPS A / B | Erros A / B |
| --- | ---: | ---: | ---: | ---: |
| Catálogo | 2,46 / 2,56 | 3,70 / 5,25 | 19,87 / 59,63 | 0% / 0% |
| Listagem | 2,59 / 2,72 | 4,29 / 5,75 | 19,87 / 59,61 | 0% / 0% |
| Consulta por ID | 2,55 / 2,58 | 4,02 / 4,97 | 19,87 / 59,63 | 0% / 0% |
| Disponibilidade | 3,28 / 3,36 | 5,04 / 6,69 | 19,84 / 59,52 | 0% / 0% |
| Criação | 9,61 / 8,41 | 11,75 / 13,95 | 19,60 / 58,91 | 0% / 0% |
| Cancelamento | 6,29 / 5,98 | 8,65 / 9,43 | 19,73 / 59,33 | 0% / 0% |

O RPS mediano ficou próximo de 20 em A e 59 em B. A pausa fixa e o aumento de VUs fazem parte desse resultado. O p95 subiu nos seis endpoints, com o maior valor em B na criação, 13,95 ms. A média caiu em criação e cancelamento, enquanto o p95 subiu nas duas operações. Esses resultados descrevem o comportamento deste ambiente e desta carga. [Comparação completa](comparacao.md) · [Dados por rodada](rodadas.csv) · [Medianas em CSV](comparacao.csv)

## Recuo no relógio em cancel-B1

A rodada `cancel-B1` foi configurada com 30 VUs e 60 s. Em dois pontos consecutivos de `http_reqs` no arquivo bruto, o horário registrado voltou de `21:55:55.379424157Z` para `21:55:49.773774218Z`, um recuo de 5,60565 s. O intervalo de parede registrado no manifesto foi de aproximadamente 54,69 s. O denominador implícito no RPS publicado pelo k6 foi de 54,19 s para 3.570 requisições, o que elevou o resultado da rodada a 65,88 RPS. Os dados registram a descontinuidade do relógio. A origem do ajuste permaneceu indeterminada. [Dados brutos](cancel-B1/measured/raw.ndjson.gz) · [Manifesto da rodada](cancel-B1/round.json) · [Resumo do k6](cancel-B1/measured/summary.json)

A rodada registrou 3.570 operações bem-sucedidas, zero erros e 3.570 cancelamentos persistidos, assim como as outras duas repetições B. Seus resultados originais foram preservados. Os RPS de B1, B2 e B3 foram 65,88, 59,21 e 59,33. A mediana publicada de B foi 59,33 RPS. Para avaliar a sensibilidade, o ponto médio entre B2 e B3 seria 59,27 RPS, mantendo a conclusão do comparativo. [Rodada B2](cancel-B2/round.json) · [Rodada B3](cancel-B3/round.json)

## Limitações e melhorias

A matriz representa uma execução local, com dados sintéticos, Docker Compose e pausa fixa entre requisições. Ela sustenta a comparação entre A e B para esse cenário. Acompanhar o p95 de criação e as consultas da pré-checagem ajuda a localizar o tempo gasto na transação e na verificação de conflito. Uma verificação de duração monotônica antes da consolidação ajudaria a detectar divergências de relógio em coletas futuras.
