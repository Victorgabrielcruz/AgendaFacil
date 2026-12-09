# Reprodução em outra máquina

Gabriel Cardoso executou a M06 em 08/12/2026, no próprio PC e a partir de um clone limpo da `main` em `d688468d6cd48b8e3d56d5c81bacb7f5719614f0`. A tarefa era de Matheus e foi repassada a Gabriel. [Ambiente e versões](m06-gabriel-20261208-215823/01-ambiente.txt) · [Observações](m06-gabriel-20261208-215823/10-observacoes.txt)

Os logs principais podem ser lidos nesta pasta. O pacote completo inclui também os metadados e os dados brutos do k6. [Pacote da M06](M06-Gabriel-20261208-215823.zip)

## Resultados

| Verificação | Resultado | Log |
| --- | --- | --- |
| Build e OpenAPI | Aprovados | [Suítes](m06-gabriel-20261208-215823/02-suites.log) |
| Jest | 44 testes unitários e 47 de integração | [Suítes](m06-gabriel-20261208-215823/02-suites.log) |
| BDD | 25 cenários e 93 passos | [Suítes](m06-gabriel-20261208-215823/02-suites.log) |
| Injeção de falhas | 4 testes | [Suítes](m06-gabriel-20261208-215823/02-suites.log) |
| Smoke HTTP | Seis operações da API | [Smoke HTTP](m06-gabriel-20261208-215823/04-smoke-http.log) |
| Smoke do k6 | Seis rotas e controle de conteúdo inválido | [Smoke do k6](m06-gabriel-20261208-215823/06-smoke-k6.log) |
| Coleta oficial | 36 rodadas de 60 s e 24 comparações conferidas | [Conferência](m06-gabriel-20261208-215823/09-coleta-oficial.txt) |

O commit reproduzido tinha 93 passos BDD. Depois dele, 18 cenários ganharam o passo Dado e a suíte passou a ter 111. [Evidências BDD atuais](../bdd/README.md)

## Dupla A/B em disponibilidade

Cada rodada teve 10 s de aquecimento e 60 s de medição. A tabela compara a reprodução com a primeira repetição da coleta oficial.

| Rodada | Origem | Média (ms) | p95 (ms) | RPS | Erros |
| --- | --- | ---: | ---: | ---: | ---: |
| A · 10 usuários | Reprodução | 2,84 | 4,65 | 19,86 | 0% |
| A · 10 usuários | Oficial | 3,02 | 4,94 | 19,85 | 0% |
| B · 30 usuários | Reprodução | 2,80 | 5,62 | 59,58 | 0% |
| B · 30 usuários | Oficial | 3,05 | 5,93 | 59,57 | 0% |

Nas duas máquinas, o p95 subiu com 30 usuários, a vazão triplicou e não houve erros. [Resumo em CSV](m06-gabriel-20261208-215823/08-resumo-dupla.csv) · [Coleta oficial](../performance/official-victor-20261208-181413/comparacao.md)
