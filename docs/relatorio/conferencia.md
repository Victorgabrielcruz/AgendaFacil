# Conferência do relatório em PDF

Conferência feita em 09/12/2026 sobre a `main` em `95a68469f673b59f8344e08b476c9c04d8858e1e`, cuja CI terminou com sucesso. A fonte é [index.html](index.html) e o PDF foi exportado em A4 pelo Microsoft Edge, sem cabeçalho e rodapé do navegador. [Relatório em PDF](AgendaFacil-Relatorio.pdf)

| Item | Resultado |
| --- | --- |
| Formato | 17 páginas A4, numeradas a partir da segunda. Todas as páginas foram abertas e conferidas visualmente. Nenhuma tabela ficou dividida entre páginas. |
| Links | 43 links para o GitHub, que apontam para 25 arquivos e pastas diferentes da `main`. Todos existem no repositório. |
| Commits citados | `37b429f` (BDD), `af77bd9` (injeção de falhas), `ce5bc42` (desempenho), `d688468` (reprodução) e `95a6846` (CI) fazem parte da `main`. |
| Requisitos e regras | Conferidos com o [README](../../README.md), a [arquitetura](../arquitetura.md) e o [contrato OpenAPI](../openapi.json). |
| BDD | 25 cenários e 111 passos nas duas execuções completas, e contagens da M02, M03 e M04, conferidos com as [evidências BDD](../../evidence/bdd/README.md). |
| Injeção de falhas | Códigos HTTP, SQLSTATE, tempos de 251 ms, 269 ms e 1.203 ms, e estados lidos, conferidos com [resultados.json](../../evidence/fault/resultados.json). |
| Desempenho | Médias, p95, RPS, erros e variações conferidos com [comparacao.md](../../evidence/performance/official-victor-20261208-181413/comparacao.md). Total de 86.035 requisições e ocorrência de `cancel-B1` conferidos com a [análise](../../evidence/performance/official-victor-20261208-181413/analise.md). |
| Testes de apoio | 44 testes unitários e 49 de integração, contados na execução das suítes com o PR #37, que acrescenta 2 testes de integração. |
| Reprodução | Contagens de testes e dupla A/B conferidas com a [M06](../../evidence/reproduction/README.md) e com o log das suítes. |

SHA-256 do PDF conferido: `39e0e6e97624e8defe56a3f5629be471ccf40dc8465b537d6ecc5cbc6f15c8fc`.
