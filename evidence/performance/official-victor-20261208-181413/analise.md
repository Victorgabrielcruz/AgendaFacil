# Análise das rodadas oficiais do k6

## Coleta e método

Víctor conduziu a coleta em seu computador em 8 de dezembro de 2026. Os metadados e o comparativo gerado pelo consolidador preservam o campo de operadores informado na abertura da execução. A reprodução independente em outra máquina está nas [evidências da M06](../../reproduction/README.md).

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

## Comportamento com o aumento da carga

- **Erros:** a taxa ficou em 0% com 10 e com 30 usuários nas seis operações.
- **Tempo médio:** variou pouco nas leituras, com aumento de 1,3% a 5,3%. Na criação e no cancelamento, caiu 12,5% e 4,9%. A coleta não permite apontar a causa dessa queda.
- **p95:** subiu nas seis operações, de 9,0% no cancelamento a 41,9% no catálogo. Em valores absolutos, o maior aumento foi de 2,20 ms, na criação.
- **Vazão:** triplicou junto com os usuários. Com a pausa de 0,5 s, o máximo teórico é de 20 RPS em A e 60 RPS em B, e as medianas ficaram entre 98% e 99% desse valor.

A aplicação não apresentou limitação perceptível até 30 usuários. O aumento do p95 indica maior variação no tempo de resposta, ainda abaixo de 14 ms. Na criação, 58,91 RPS com média de 8,41 ms equivalem a cerca de 0,5 requisição em andamento por vez. Por isso, o experimento compara as duas cargas, mas não revela a capacidade máxima da API.

## Melhorias propostas para a aplicação

1. **Reduzir as idas ao banco na criação**, a operação mais lenta. Cada reserva executa oito comandos SQL: início da transação, duração do serviço, leitura e ajuste do limite de tempo, pré-checagem, restauração do limite, INSERT e commit. A leitura e o ajuste do limite podem ser unidos em uma consulta. [Serviço de criação](../../../src/modules/appointments/service.ts)
2. **Guardar o catálogo em memória por um período curto.** Os serviços mudam pouco e são consultados no catálogo, na disponibilidade e em cada criação. O cache precisa ser renovado quando um serviço for alterado.
3. **Tornar configurável o limite de conexões com o banco.** A API usa o padrão da biblioteca `pg`, de 10 conexões por instância. Com 30 usuários virtuais, não observamos erros nem identificamos o ponto de saturação. A espera por conexão não foi medida. Em cargas maiores, medir essa espera ajudaria a avaliar se o limite precisa de ajuste. [Configuração do servidor](../../../src/server.ts)
4. **Testar cargas maiores**, aumentando os usuários ou reduzindo a pausa até o p95 ou os erros crescerem. Isso mostraria o limite da API e permitiria medir o ganho das mudanças anteriores.

Essas melhorias são propostas e ainda não foram implementadas nem medidas.

## Limitações do experimento

A matriz representa uma execução local, com dados sintéticos, Docker Compose e pausa fixa entre requisições. Ela sustenta a comparação entre A e B para esse cenário. Acompanhar o p95 de criação e as consultas da pré-checagem ajuda a localizar o tempo gasto na transação e na verificação de conflito. Uma verificação de duração monotônica antes da consolidação ajudaria a detectar divergências de relógio em coletas futuras.
