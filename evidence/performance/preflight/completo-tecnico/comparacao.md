# Comparação A/B — completo-tecnico

**Ensaio técnico com duração reduzida.**

- SHA 656fe3b3e1e792ac736aec8f15a9f0a0899b5c2c
- Impressão SHA-256 d5f16b73f349428c6f3dfb4c381e2a9fd5e0f76560ec746e75cfd287e0410dc1
- Máquina ambiente de ensaio
- Operadores ensaio

A usa 10 VUs e B usa 30 VUs. Cada célula resume a mediana de três rodadas. O p95 parte do percentil de cada rodada, preservado na tabela individual. RPS vem de http_reqs e a taxa de erros considera HTTP e conteúdo. O aquecimento tem arquivos separados.

| Endpoint | Métrica | Mediana A | Mediana B | B − A | Variação relativa (%) |
| --- | --- | --- | --- | --- | --- |
| services | Média (ms) | 2.806 | 4.692 | 1.886 | 67.226 |
| services | p95 (ms) | 4.068 | 10.977 | 6.909 | 169.856 |
| services | RPS | 19.800 | 58.886 | 39.087 | 197.412 |
| services | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| create | Média (ms) | 9.238 | 17.172 | 7.934 | 85.888 |
| create | p95 (ms) | 11.011 | 42.560 | 31.549 | 286.521 |
| create | RPS | 19.556 | 56.842 | 37.286 | 190.665 |
| create | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| list | Média (ms) | 2.801 | 5.897 | 3.096 | 110.505 |
| list | p95 (ms) | 4.230 | 10.990 | 6.760 | 159.804 |
| list | RPS | 19.795 | 58.764 | 38.969 | 196.865 |
| list | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| by-id | Média (ms) | 2.434 | 5.149 | 2.715 | 111.520 |
| by-id | p95 (ms) | 3.984 | 8.184 | 4.200 | 105.420 |
| by-id | RPS | 19.826 | 58.640 | 38.814 | 195.769 |
| by-id | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| cancel | Média (ms) | 6.072 | 8.767 | 2.695 | 44.381 |
| cancel | p95 (ms) | 8.051 | 19.450 | 11.399 | 141.579 |
| cancel | RPS | 19.659 | 58.324 | 38.665 | 196.682 |
| cancel | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| availability | Média (ms) | 4.153 | 7.341 | 3.188 | 76.767 |
| availability | p95 (ms) | 6.050 | 18.695 | 12.646 | 209.028 |
| availability | RPS | 19.739 | 58.428 | 38.690 | 196.011 |
| availability | Erros (%) | 0.000 | 0.000 | 0.000 | — |

## Rodadas e dados brutos

| Rodada | Média (ms) | p95 (ms) | RPS | Erros (%) | Bruto | Resumo |
| --- | --- | --- | --- | --- | --- | --- |
| services-A1 | 2.806 | 4.068 | 19.800 | 0.000 | [NDJSON compactado](services-A1/measured/raw.ndjson.gz) | [JSON](services-A1/measured/summary.json) |
| services-B1 | 4.692 | 10.628 | 58.886 | 0.000 | [NDJSON compactado](services-B1/measured/raw.ndjson.gz) | [JSON](services-B1/measured/summary.json) |
| services-A2 | 2.851 | 5.416 | 19.796 | 0.000 | [NDJSON compactado](services-A2/measured/raw.ndjson.gz) | [JSON](services-A2/measured/summary.json) |
| services-B2 | 4.786 | 11.446 | 58.761 | 0.000 | [NDJSON compactado](services-B2/measured/raw.ndjson.gz) | [JSON](services-B2/measured/summary.json) |
| services-A3 | 2.367 | 3.207 | 19.814 | 0.000 | [NDJSON compactado](services-A3/measured/raw.ndjson.gz) | [JSON](services-A3/measured/summary.json) |
| services-B3 | 3.850 | 10.977 | 58.981 | 0.000 | [NDJSON compactado](services-B3/measured/raw.ndjson.gz) | [JSON](services-B3/measured/summary.json) |
| list-A1 | 2.801 | 5.467 | 19.806 | 0.000 | [NDJSON compactado](list-A1/measured/raw.ndjson.gz) | [JSON](list-A1/measured/summary.json) |
| list-B1 | 6.097 | 16.858 | 58.467 | 0.000 | [NDJSON compactado](list-B1/measured/raw.ndjson.gz) | [JSON](list-B1/measured/summary.json) |
| list-A2 | 3.056 | 4.179 | 19.795 | 0.000 | [NDJSON compactado](list-A2/measured/raw.ndjson.gz) | [JSON](list-A2/measured/summary.json) |
| list-B2 | 5.897 | 10.823 | 58.764 | 0.000 | [NDJSON compactado](list-B2/measured/raw.ndjson.gz) | [JSON](list-B2/measured/summary.json) |
| list-A3 | 2.708 | 4.230 | 19.787 | 0.000 | [NDJSON compactado](list-A3/measured/raw.ndjson.gz) | [JSON](list-A3/measured/summary.json) |
| list-B3 | 5.364 | 10.990 | 58.902 | 0.000 | [NDJSON compactado](list-B3/measured/raw.ndjson.gz) | [JSON](list-B3/measured/summary.json) |
| by-id-A1 | 2.329 | 3.430 | 19.841 | 0.000 | [NDJSON compactado](by-id-A1/measured/raw.ndjson.gz) | [JSON](by-id-A1/measured/summary.json) |
| by-id-B1 | 5.149 | 8.184 | 58.640 | 0.000 | [NDJSON compactado](by-id-B1/measured/raw.ndjson.gz) | [JSON](by-id-B1/measured/summary.json) |
| by-id-A2 | 2.434 | 3.984 | 19.826 | 0.000 | [NDJSON compactado](by-id-A2/measured/raw.ndjson.gz) | [JSON](by-id-A2/measured/summary.json) |
| by-id-B2 | 7.231 | 19.334 | 58.482 | 0.000 | [NDJSON compactado](by-id-B2/measured/raw.ndjson.gz) | [JSON](by-id-B2/measured/summary.json) |
| by-id-A3 | 3.832 | 5.581 | 19.805 | 0.000 | [NDJSON compactado](by-id-A3/measured/raw.ndjson.gz) | [JSON](by-id-A3/measured/summary.json) |
| by-id-B3 | 4.160 | 7.485 | 59.143 | 0.000 | [NDJSON compactado](by-id-B3/measured/raw.ndjson.gz) | [JSON](by-id-B3/measured/summary.json) |
| availability-A1 | 4.153 | 6.719 | 19.723 | 0.000 | [NDJSON compactado](availability-A1/measured/raw.ndjson.gz) | [JSON](availability-A1/measured/summary.json) |
| availability-B1 | 7.341 | 18.695 | 58.428 | 0.000 | [NDJSON compactado](availability-B1/measured/raw.ndjson.gz) | [JSON](availability-B1/measured/summary.json) |
| availability-A2 | 3.669 | 4.764 | 19.754 | 0.000 | [NDJSON compactado](availability-A2/measured/raw.ndjson.gz) | [JSON](availability-A2/measured/summary.json) |
| availability-B2 | 6.879 | 15.538 | 58.509 | 0.000 | [NDJSON compactado](availability-B2/measured/raw.ndjson.gz) | [JSON](availability-B2/measured/summary.json) |
| availability-A3 | 4.252 | 6.050 | 19.739 | 0.000 | [NDJSON compactado](availability-A3/measured/raw.ndjson.gz) | [JSON](availability-A3/measured/summary.json) |
| availability-B3 | 9.608 | 24.468 | 58.041 | 0.000 | [NDJSON compactado](availability-B3/measured/raw.ndjson.gz) | [JSON](availability-B3/measured/summary.json) |
| create-A1 | 9.238 | 11.011 | 19.559 | 0.000 | [NDJSON compactado](create-A1/measured/raw.ndjson.gz) | [JSON](create-A1/measured/summary.json) |
| create-B1 | 17.908 | 50.636 | 56.398 | 0.000 | [NDJSON compactado](create-B1/measured/raw.ndjson.gz) | [JSON](create-B1/measured/summary.json) |
| create-A2 | 9.240 | 10.983 | 19.545 | 0.000 | [NDJSON compactado](create-A2/measured/raw.ndjson.gz) | [JSON](create-A2/measured/summary.json) |
| create-B2 | 17.172 | 42.560 | 56.842 | 0.000 | [NDJSON compactado](create-B2/measured/raw.ndjson.gz) | [JSON](create-B2/measured/summary.json) |
| create-A3 | 9.126 | 11.068 | 19.556 | 0.000 | [NDJSON compactado](create-A3/measured/raw.ndjson.gz) | [JSON](create-A3/measured/summary.json) |
| create-B3 | 13.336 | 30.310 | 57.606 | 0.000 | [NDJSON compactado](create-B3/measured/raw.ndjson.gz) | [JSON](create-B3/measured/summary.json) |
| cancel-A1 | 6.911 | 8.051 | 19.641 | 0.000 | [NDJSON compactado](cancel-A1/measured/raw.ndjson.gz) | [JSON](cancel-A1/measured/summary.json) |
| cancel-B1 | 8.767 | 18.066 | 58.390 | 0.000 | [NDJSON compactado](cancel-B1/measured/raw.ndjson.gz) | [JSON](cancel-B1/measured/summary.json) |
| cancel-A2 | 5.717 | 8.303 | 19.659 | 0.000 | [NDJSON compactado](cancel-A2/measured/raw.ndjson.gz) | [JSON](cancel-A2/measured/summary.json) |
| cancel-B2 | 10.476 | 19.450 | 58.301 | 0.000 | [NDJSON compactado](cancel-B2/measured/raw.ndjson.gz) | [JSON](cancel-B2/measured/summary.json) |
| cancel-A3 | 6.072 | 7.451 | 19.676 | 0.000 | [NDJSON compactado](cancel-A3/measured/raw.ndjson.gz) | [JSON](cancel-A3/measured/summary.json) |
| cancel-B3 | 8.540 | 19.620 | 58.324 | 0.000 | [NDJSON compactado](cancel-B3/measured/raw.ndjson.gz) | [JSON](cancel-B3/measured/summary.json) |
