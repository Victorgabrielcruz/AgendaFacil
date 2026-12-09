# Roteiro de demonstração

## BDD

Esta parte apresenta o Cucumber em português e mostra a execução do comportamento da agenda em uma instância isolada do PostgreSQL.

### Antes de gravar

Use a raiz do repositório num clone limpo, com Docker e Compose disponíveis. Confira o SHA e rode a suíte completa para preparar a imagem.

```sh
git rev-parse HEAD
docker compose -p agendafacil-demo-bdd --profile test run --rm --build checks npm run test:bdd
```

O conjunto M01–M04 possui 25 cenários e 111 passos. As execuções registradas, o mapeamento de cenários e os exemplos de respostas estão nas evidências. [Evidências BDD](../evidence/bdd/README.md)

### Durante a demonstração

1. Abra o cenário de limite do expediente. Leia o contexto, o estímulo e o resultado esperado. Às 17h30, o corte de 30 minutos cabe até as 18h e a barba de 45 minutos é rejeitada. [Expediente](../test/bdd/features/expediente.feature)
2. Rode a suíte no terminal e mostre as contagens do Cucumber. A API usa HTTP em porta efêmera, o relógio fixo e o banco `agenda_test`.
3. Registre o resultado de conflito, cancelamento com reuso de horário e corrida. Na corrida, mostre os códigos `201` e `409 SLOT_CONFLICT` e a observação de uma única reserva ativa. [Regras](../test/bdd/features/regras.feature) · [Corrida](../test/bdd/features/concorrencia.feature) · [Saída observada](../evidence/bdd/README.md)
4. Ao passar para a parte de injeção de falhas, explique que a execução BDD validou os resultados de negócio e o estado persistido. A próxima parte introduz falhas controladas na aplicação.

### Depois do ensaio

```sh
docker compose -p agendafacil-demo-bdd --profile test down --volumes
```

Use esse nome para o ambiente descartável da demonstração. O comando final remove os volumes do projeto indicado.

## Injeção de falhas

### Preparar a execução

Use um projeto Compose dedicado para a demonstração.

```sh
docker compose -p agendafacil-demo-fault --profile test run --rm --build checks npm run test:fault
```

A saída esperada contém quatro testes aprovados e quatro registros `FAULT_EVIDENCE`.

### Durante a demonstração

1. Mostre a referência `201` e os PIDs diferentes da conexão de escrita e da leitura.
2. Mostre F01 e F03. Destaque em ambos a escrita na transação, o erro antes do commit e o estado que a outra conexão consegue ler depois do `500`.
3. Em F02, destaque `statement_timeout=250ms`, `57014` e `503`. Leia as observações finalizadas imediatamente e após 1,2 s e confirme as duas listas vazias e zero tentativas de INSERT.
4. Mostre que F03 manteve a reserva confirmada e que o pedido seguinte para o mesmo horário recebeu `409`. Abra a análise de melhorias antes da transição para desempenho. [Casos e evidências](../evidence/fault/README.md)

### Depois do ensaio

```sh
docker compose -p agendafacil-demo-fault --profile test down --volumes
```

## Desempenho

1. Mostre os seis endpoints e os checks do smoke. Explique o reset do banco de desempenho e como os alvos de criação e cancelamento se mantêm independentes. [Protocolo e comandos](desempenho.md) · [Evidências técnicas](../evidence/performance/README.md)
2. Para demonstrar uma dupla em disponibilidade, configure a credencial do banco, o SHA, a máquina e os operadores conforme o protocolo. Execute o comando abaixo. A dupla aquece cada condição por 10 s e mede 60 s. Use o modo `--preflight` para um ensaio curto.
3. Abra a comparação oficial. Mostre média, p95, requisições/s e taxa de erros, compare as medianas e confira a dispersão do p95. Explique a ressalva de relógio em `cancel-B1` e mostre por que a comparação usa a mediana. [Comparação A/B](../evidence/performance/official-victor-20261208-181413/comparacao.md) · [Análise](../evidence/performance/official-victor-20261208-181413/analise.md)

```powershell
docker compose -p agendafacil-demo-perf --profile perf up -d --build --wait perf-api
docker compose -p agendafacil-demo-perf --profile perf run --rm --build -e PERF_RUN_SHA -e PERF_MACHINE -e PERF_OPERATORS perf-runner sh -ec 'npm run perf -- --suite pair --endpoint availability --run dupla-demonstracao --sha "$PERF_RUN_SHA" --machine "$PERF_MACHINE" --operators "$PERF_OPERATORS"'
docker compose -p agendafacil-demo-perf --profile perf down --volumes
```
