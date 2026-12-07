# Roteiro de demonstração BDD

Esta parte apresenta o Cucumber em português e mostra a execução do comportamento da agenda em uma instância isolada do PostgreSQL.

## Antes de gravar

Use a raiz do repositório num clone limpo, com Docker e Compose disponíveis. Confira o SHA e rode a suíte completa para preparar a imagem.

```sh
git rev-parse HEAD
docker compose -p agendafacil-demo-bdd --profile test run --rm --build checks npm run test:bdd
```

O conjunto M01–M04 possui 25 cenários e 93 passos. As execuções registradas, o mapeamento de cenários e os exemplos de respostas estão nas evidências. [Evidências BDD](../evidence/bdd/README.md)

## Durante a demonstração

1. Abra o cenário de limite do expediente. Leia o contexto, o estímulo e o resultado esperado. Às 17h30, o corte de 30 minutos cabe até as 18h e a barba de 45 minutos é rejeitada. [Expediente](../test/bdd/features/expediente.feature)
2. Rode a suíte no terminal e mostre as contagens do Cucumber. A API usa HTTP em porta efêmera, o relógio fixo e o banco `agenda_test`.
3. Registre o resultado de conflito, cancelamento com reuso de horário e corrida. Na corrida, mostre os códigos `201` e `409 SLOT_CONFLICT` e a observação de uma única reserva ativa. [Regras](../test/bdd/features/regras.feature) · [Corrida](../test/bdd/features/concorrencia.feature) · [Saída observada](../evidence/bdd/README.md)
4. Ao passar para a parte de injeção de falhas, explique que a execução BDD validou os resultados de negócio e o estado persistido. A próxima parte introduz falhas controladas na aplicação.

## Depois do ensaio

```sh
docker compose -p agendafacil-demo-bdd --profile test down --volumes
```

Use esse nome para o ambiente descartável da demonstração. O comando final remove os volumes do projeto indicado.
