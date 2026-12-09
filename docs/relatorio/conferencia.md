# Conferência do relatório em PDF

A revisão conferiu os dados na tag [v1.0.0](https://github.com/Victorgabrielcruz/AgendaFacil/tree/v1.0.0), no commit `844e43310d7ad4dca091bacf1d8383da99c93369`. A [CI dessa versão](https://github.com/Victorgabrielcruz/AgendaFacil/actions/runs/48394274862) passou com 49 testes de integração. A fonte é [index.html](index.html) e o PDF foi exportado em A4 pelo Microsoft Edge, sem cabeçalho e rodapé do navegador. [Relatório em PDF](AgendaFacil-Relatorio.pdf)

| Item | Resultado |
| --- | --- |
| Formato | 17 páginas A4, numeradas a partir da segunda. Todas as páginas foram abertas e conferidas visualmente. Nenhuma tabela ficou dividida entre páginas. |
| Links | 44 ocorrências de links externos no PDF, com 31 URLs distintas no GitHub. O link acrescentado aponta para a CI da `v1.0.0`. |
| Commits citados | `37b429f` (BDD), `af77bd9` (injeção de falhas), `ce5bc42` (desempenho), `d688468` (reprodução) e `844e433` (CI da entrega) fazem parte da `main`. |
| Requisitos e regras | Conferidos com o [README](../../README.md), a [arquitetura](../arquitetura.md) e o [contrato OpenAPI](../openapi.json). |
| BDD | 25 cenários e 111 passos nas duas execuções completas, e contagens da M02, M03 e M04, conferidos com as [evidências BDD](../../evidence/bdd/README.md). |
| Injeção de falhas | Códigos HTTP, SQLSTATE, tempos de 251 ms, 269 ms e 1.203 ms, e estados lidos, conferidos com [resultados.json](../../evidence/fault/resultados.json). |
| Desempenho | Médias, p95, RPS, erros e variações conferidos com [comparacao.md](../../evidence/performance/official-victor-20261208-181413/comparacao.md). Total de 86.035 requisições e ocorrência de `cancel-B1` conferidos com a [análise](../../evidence/performance/official-victor-20261208-181413/analise.md). |
| Testes de apoio | 44 testes unitários e 49 de integração, confirmados na CI da `v1.0.0` e na reexecução da auditoria em Docker. |
| Reprodução | Contagens de testes e dupla A/B conferidas com a [M06](../../evidence/reproduction/README.md) e com o log das suítes. |

A revisão também confirmou a maior mediana do p95 (13,95 ms), o p95 da rodada individual `create-B1` (14,87 ms) e os estados das reservas no cenário de disponibilidade.

SHA-256 do PDF conferido: `52964130d25cc7d7a57d74502f5d600309d6097d0d0a12b054d68af36f76583e`.
