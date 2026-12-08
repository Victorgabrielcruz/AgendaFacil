# Evidências de desempenho

## Coleta oficial de 8 de dezembro de 2026

Foram registradas 36 rodadas de medição no candidato `ce5bc4269fdf0365ee19efa75998e3e107d4346c`, com 86.035 requisições e zero erros de operação. Cada rodada tem manifesto, fixtures, resumos, logs e dados brutos do aquecimento e da medição. [Metadados](./official-victor-20261208-181413/run.json) · [Comparação A/B](./official-victor-20261208-181413/comparacao.md) · [CSV por rodada](./official-victor-20261208-181413/rodadas.csv) · [Análise e ocorrência em cancel-B1](./official-victor-20261208-181413/analise.md)

## Preflight

O preflight de 7 de dezembro de 2026 usou o snapshot local `656fe3b3e1e792ac736aec8f15a9f0a0899b5c2c`, k6 2.0.0, Node.js 24.19.0 e PostgreSQL 17.12. O snapshot identifica o código exercitado nesta verificação. Os metadados de cada execução registram o ambiente e o checksum do código. [Protocolo](../../docs/desempenho.md) · [Resumo estruturado](preflight.json)

| Verificação | Resultado |
| --- | --- |
| Isolamento e reset | Uma reserva sentinela permaneceu em cada banco de desenvolvimento e testes. O reset removeu a sentinela do banco de desempenho. A URL direcionada ao banco de testes foi rejeitada pelo runner. |
| Smoke | As seis operações passaram, com 24 requisições e zero erros. Criação e cancelamento tiveram 4.000 alvos cada. Cada teste de escrita produziu quatro alterações conferidas no PostgreSQL. |
| Controle de conteúdo | As duas respostas HTTP 200 com catálogo vazio produziram dois erros de conteúdo. A métrica HTTP nativa permaneceu em zero. |
| Dupla técnica | Disponibilidade executada com 10 e 30 usuários virtuais, com 1 s de aquecimento e 1 s de medição por condição. |
| Matriz técnica | 36 rodadas, com 1 s de aquecimento e 1 s de medição por rodada. Foram 480 requisições medidas por grupo, com zero erros. |
| Consolidação | Seis testes automatizados do plano e do relatório passaram. O relatório registrou 36 linhas de medições e 24 comparações. As medianas foram recalculadas a partir dos valores individuais e conferidas. |

Cada pasta de rodada contém o resumo das fases e os arquivos NDJSON compactados. O relatório técnico liga cada medição ao seu arquivo bruto.

- [Smoke e checksum](preflight/smoke-tecnico/run.json) · [Controle de conteúdo](preflight/smoke-tecnico/invalid-response/control.json)
- [Dupla A](preflight/par-tecnico/availability-A1/round.json) · [Dupla B](preflight/par-tecnico/availability-B1/round.json)
- [Matriz técnica e comparação](preflight/completo-tecnico/comparacao.md) · [Rodadas em CSV](preflight/completo-tecnico/rodadas.csv) · [Comparação em CSV](preflight/completo-tecnico/comparacao.csv)
- [Plano oficial de 36 rodadas](preflight/plano-oficial.json)

A comparação desta seção descreve o ensaio técnico de 1 s. Os resultados oficiais estão no início da página.
