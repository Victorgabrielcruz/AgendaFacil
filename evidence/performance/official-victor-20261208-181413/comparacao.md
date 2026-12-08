# Comparação A/B — official-victor-20261208-181413

**Medição oficial.**

- SHA ce5bc4269fdf0365ee19efa75998e3e107d4346c
- Impressão SHA-256 2cc8a04db6c0d31ca8a44c70bc2dd9b65d86dc59b23d0fc142eca59a4b1dcfc3
- Máquina VICTOR_PC / Windows 10.0.26300.0
- Operadores Víctor e Matheus

A usa 10 VUs e B usa 30 VUs. Cada célula resume a mediana de três rodadas. O p95 parte do percentil de cada rodada, preservado na tabela individual. RPS vem de http_reqs e a taxa de erros considera HTTP e conteúdo. O aquecimento tem arquivos separados.

| Endpoint | Métrica | Mediana A | Mediana B | B − A | Variação relativa (%) |
| --- | --- | --- | --- | --- | --- |
| services | Média (ms) | 2.455 | 2.559 | 0.104 | 4.252 |
| services | p95 (ms) | 3.701 | 5.251 | 1.549 | 41.861 |
| services | RPS | 19.873 | 59.631 | 39.759 | 200.064 |
| services | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| create | Média (ms) | 9.610 | 8.411 | -1.199 | -12.474 |
| create | p95 (ms) | 11.747 | 13.950 | 2.203 | 18.752 |
| create | RPS | 19.598 | 58.909 | 39.311 | 200.591 |
| create | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| list | Média (ms) | 2.586 | 2.723 | 0.137 | 5.281 |
| list | p95 (ms) | 4.289 | 5.750 | 1.461 | 34.070 |
| list | RPS | 19.868 | 59.607 | 39.739 | 200.019 |
| list | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| by-id | Média (ms) | 2.547 | 2.580 | 0.033 | 1.310 |
| by-id | p95 (ms) | 4.023 | 4.966 | 0.943 | 23.434 |
| by-id | RPS | 19.871 | 59.630 | 39.759 | 200.088 |
| by-id | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| cancel | Média (ms) | 6.293 | 5.982 | -0.311 | -4.937 |
| cancel | p95 (ms) | 8.651 | 9.425 | 0.774 | 8.951 |
| cancel | RPS | 19.725 | 59.330 | 39.605 | 200.783 |
| cancel | Erros (%) | 0.000 | 0.000 | 0.000 | — |
| availability | Média (ms) | 3.279 | 3.359 | 0.080 | 2.441 |
| availability | p95 (ms) | 5.042 | 6.689 | 1.647 | 32.667 |
| availability | RPS | 19.840 | 59.523 | 39.682 | 200.008 |
| availability | Erros (%) | 0.000 | 0.000 | 0.000 | — |

## Rodadas e dados brutos

| Rodada | Média (ms) | p95 (ms) | RPS | Erros (%) | Bruto | Resumo |
| --- | --- | --- | --- | --- | --- | --- |
| services-A1 | 2.197 | 3.774 | 19.887 | 0.000 | [NDJSON compactado](services-A1/measured/raw.ndjson.gz) | [JSON](services-A1/measured/summary.json) |
| services-B1 | 2.477 | 5.268 | 59.644 | 0.000 | [NDJSON compactado](services-B1/measured/raw.ndjson.gz) | [JSON](services-B1/measured/summary.json) |
| services-A2 | 2.504 | 3.568 | 19.872 | 0.000 | [NDJSON compactado](services-A2/measured/raw.ndjson.gz) | [JSON](services-A2/measured/summary.json) |
| services-B2 | 2.633 | 4.974 | 59.621 | 0.000 | [NDJSON compactado](services-B2/measured/raw.ndjson.gz) | [JSON](services-B2/measured/summary.json) |
| services-A3 | 2.455 | 3.701 | 19.873 | 0.000 | [NDJSON compactado](services-A3/measured/raw.ndjson.gz) | [JSON](services-A3/measured/summary.json) |
| services-B3 | 2.559 | 5.251 | 59.631 | 0.000 | [NDJSON compactado](services-B3/measured/raw.ndjson.gz) | [JSON](services-B3/measured/summary.json) |
| list-A1 | 2.627 | 4.460 | 19.868 | 0.000 | [NDJSON compactado](list-A1/measured/raw.ndjson.gz) | [JSON](list-A1/measured/summary.json) |
| list-B1 | 2.705 | 5.463 | 59.612 | 0.000 | [NDJSON compactado](list-B1/measured/raw.ndjson.gz) | [JSON](list-B1/measured/summary.json) |
| list-A2 | 2.416 | 3.816 | 19.876 | 0.000 | [NDJSON compactado](list-A2/measured/raw.ndjson.gz) | [JSON](list-A2/measured/summary.json) |
| list-B2 | 2.733 | 5.750 | 59.600 | 0.000 | [NDJSON compactado](list-B2/measured/raw.ndjson.gz) | [JSON](list-B2/measured/summary.json) |
| list-A3 | 2.586 | 4.289 | 19.868 | 0.000 | [NDJSON compactado](list-A3/measured/raw.ndjson.gz) | [JSON](list-A3/measured/summary.json) |
| list-B3 | 2.723 | 5.860 | 59.607 | 0.000 | [NDJSON compactado](list-B3/measured/raw.ndjson.gz) | [JSON](list-B3/measured/summary.json) |
| by-id-A1 | 2.434 | 4.023 | 19.877 | 0.000 | [NDJSON compactado](by-id-A1/measured/raw.ndjson.gz) | [JSON](by-id-A1/measured/summary.json) |
| by-id-B1 | 2.580 | 5.623 | 59.630 | 0.000 | [NDJSON compactado](by-id-B1/measured/raw.ndjson.gz) | [JSON](by-id-B1/measured/summary.json) |
| by-id-A2 | 2.821 | 4.147 | 19.859 | 0.000 | [NDJSON compactado](by-id-A2/measured/raw.ndjson.gz) | [JSON](by-id-A2/measured/summary.json) |
| by-id-B2 | 2.697 | 4.966 | 59.619 | 0.000 | [NDJSON compactado](by-id-B2/measured/raw.ndjson.gz) | [JSON](by-id-B2/measured/summary.json) |
| by-id-A3 | 2.547 | 3.959 | 19.871 | 0.000 | [NDJSON compactado](by-id-A3/measured/raw.ndjson.gz) | [JSON](by-id-A3/measured/summary.json) |
| by-id-B3 | 2.427 | 4.469 | 59.651 | 0.000 | [NDJSON compactado](by-id-B3/measured/raw.ndjson.gz) | [JSON](by-id-B3/measured/summary.json) |
| availability-A1 | 3.021 | 4.941 | 19.852 | 0.000 | [NDJSON compactado](availability-A1/measured/raw.ndjson.gz) | [JSON](availability-A1/measured/summary.json) |
| availability-B1 | 3.054 | 5.927 | 59.567 | 0.000 | [NDJSON compactado](availability-B1/measured/raw.ndjson.gz) | [JSON](availability-B1/measured/summary.json) |
| availability-A2 | 3.305 | 5.042 | 19.839 | 0.000 | [NDJSON compactado](availability-A2/measured/raw.ndjson.gz) | [JSON](availability-A2/measured/summary.json) |
| availability-B2 | 3.527 | 6.689 | 59.422 | 0.000 | [NDJSON compactado](availability-B2/measured/raw.ndjson.gz) | [JSON](availability-B2/measured/summary.json) |
| availability-A3 | 3.279 | 5.135 | 19.840 | 0.000 | [NDJSON compactado](availability-A3/measured/raw.ndjson.gz) | [JSON](availability-A3/measured/summary.json) |
| availability-B3 | 3.359 | 6.936 | 59.523 | 0.000 | [NDJSON compactado](availability-B3/measured/raw.ndjson.gz) | [JSON](availability-B3/measured/summary.json) |
| create-A1 | 10.234 | 13.702 | 19.572 | 0.000 | [NDJSON compactado](create-A1/measured/raw.ndjson.gz) | [JSON](create-A1/measured/summary.json) |
| create-B1 | 8.411 | 14.872 | 58.909 | 0.000 | [NDJSON compactado](create-B1/measured/raw.ndjson.gz) | [JSON](create-B1/measured/summary.json) |
| create-A2 | 9.610 | 11.747 | 19.598 | 0.000 | [NDJSON compactado](create-A2/measured/raw.ndjson.gz) | [JSON](create-A2/measured/summary.json) |
| create-B2 | 8.901 | 13.950 | 58.868 | 0.000 | [NDJSON compactado](create-B2/measured/raw.ndjson.gz) | [JSON](create-B2/measured/summary.json) |
| create-A3 | 9.194 | 11.535 | 19.614 | 0.000 | [NDJSON compactado](create-A3/measured/raw.ndjson.gz) | [JSON](create-A3/measured/summary.json) |
| create-B3 | 8.395 | 13.863 | 58.925 | 0.000 | [NDJSON compactado](create-B3/measured/raw.ndjson.gz) | [JSON](create-B3/measured/summary.json) |
| cancel-A1 | 6.293 | 8.651 | 19.725 | 0.000 | [NDJSON compactado](cancel-A1/measured/raw.ndjson.gz) | [JSON](cancel-A1/measured/summary.json) |
| cancel-B1 | 5.982 | 9.425 | 65.881 | 0.000 | [NDJSON compactado](cancel-B1/measured/raw.ndjson.gz) | [JSON](cancel-B1/measured/summary.json) |
| cancel-A2 | 6.413 | 8.675 | 19.721 | 0.000 | [NDJSON compactado](cancel-A2/measured/raw.ndjson.gz) | [JSON](cancel-A2/measured/summary.json) |
| cancel-B2 | 5.987 | 9.312 | 59.208 | 0.000 | [NDJSON compactado](cancel-B2/measured/raw.ndjson.gz) | [JSON](cancel-B2/measured/summary.json) |
| cancel-A3 | 5.586 | 7.550 | 19.755 | 0.000 | [NDJSON compactado](cancel-A3/measured/raw.ndjson.gz) | [JSON](cancel-A3/measured/summary.json) |
| cancel-B3 | 4.998 | 9.466 | 59.330 | 0.000 | [NDJSON compactado](cancel-B3/measured/raw.ndjson.gz) | [JSON](cancel-B3/measured/summary.json) |
