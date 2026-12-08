# AgendaFácil

API REST de agendamento para uma barbearia. O sistema consulta serviços, confirma e cancela reservas, preserva o histórico e calcula horários disponíveis considerando a duração de cada serviço.

## Iniciar com Docker Compose

Pré-requisitos de reprodução no [ambiente verificado](docs/ambiente.md). Os comandos abaixo usam Docker com o plugin Compose.

```sh
docker compose up -d --build --wait api
docker compose exec -T api npm run verify:smoke
```

Acesse [Swagger UI](http://127.0.0.1:3000/docs/) ou consulte o [contrato OpenAPI servido](http://127.0.0.1:3000/openapi.json). O serviço `api` aplica as migrações e carrega o catálogo inicial automaticamente. O PostgreSQL de desenvolvimento persiste em um volume do Compose.

| Método e rota | Operação |
| --- | --- |
| `GET /services` | Lista serviços, preços em centavos e duração em minutos. |
| `GET /appointments/availability` | Recebe `date` e `serviceId` e retorna a grade livre para a duração do serviço. |
| `POST /appointments` | Confirma uma reserva com dados do cliente e horário futuro. Retorna `201` e `Location`. |
| `GET /appointments` | Lista reservas por início e UUID. Aceita `date`, `limit` e `offset`. |
| `GET /appointments/{id}` | Retorna a reserva e seu estado atual. |
| `PATCH /appointments/{id}/cancel` | Cancela uma reserva confirmada antes de seu início. |

### Experimentar no Swagger

1. Execute `GET /services` com **Try it out → Execute** e escolha um `id`, como `barba`.
2. Em `GET /appointments/availability`, informe o serviço escolhido e uma data futura de segunda a sábado no formato `AAAA-MM-DD`. Copie o `startsAt` de um horário livre.
3. Em `POST /appointments`, use esse `startsAt`, o mesmo `serviceId`, um nome fictício e um telefone como `+5500000000001`. Guarde o UUID retornado.
4. Consulte a lista do dia em `GET /appointments` e o UUID em `GET /appointments/{id}`.
5. Use o mesmo UUID em `PATCH /appointments/{id}/cancel` e confirme que o horário voltou em `GET /appointments/availability`.

## Verificações

```sh
docker compose --profile test run --rm --build checks npm run test:unit
docker compose --profile test run --rm --build checks npm run test:integration
docker compose --profile test run --rm --build checks npm run test:bdd
docker compose --profile test run --rm --build checks npm run test:fault
docker compose --profile test run --rm --build checks npm run verify:openapi
docker compose exec -T api npm run verify:smoke
```

O Jest de integração, o Cucumber e a suíte de injeção de falhas usam o banco isolado `agenda_test`. A suíte BDD executa cenários em português por HTTP com relógio fixo e limpa a tabela de agendamentos entre cenários. O smoke usa a API de desenvolvimento, cria uma reserva fictícia e depois a cancela, deixando seu registro no histórico. As etapas automatizadas estão no [workflow da CI](.github/workflows/ci.yml).

Para parar a aplicação e os serviços de teste, execute `docker compose --profile test down`. Acrescente `--volumes` quando quiser apagar os bancos daquele projeto Compose e recriá-los na próxima inicialização.

<details>
<summary>Executar sem Docker</summary>

Use Node.js 24.19.0, npm 11.17.0 e PostgreSQL 17.12. Crie um banco local `agenda_dev` e configure `DATABASE_URL` com uma conta que tenha permissão para aplicar o esquema. Em PowerShell, atribua a URL com `$env:DATABASE_URL = 'postgresql://agenda_dev:agenda_dev@127.0.0.1:5432/agenda_dev'`, substituindo usuário e senha pelos da sua instalação. Em Bash, use `export DATABASE_URL='postgresql://agenda_dev:agenda_dev@127.0.0.1:5432/agenda_dev'`.

```sh
npm ci
npm run build
npm run db:migrate
npm run db:seed
npm start
```

Em outro terminal, execute `npm run verify:smoke`. Caso altere `PORT` no servidor, aponte `SMOKE_BASE_URL` para a URL correspondente. Para o Jest de integração, configure `TEST_DATABASE_URL` para um banco dedicado com o nome `agenda_test`. A suíte prepara o esquema e limpa a tabela de reservas entre os casos.

</details>

## Documentação

- [Arquitetura, dados e regras de negócio](docs/arquitetura.md)
- [Contrato OpenAPI 3.0.3](docs/openapi.json)
- [Matriz de requisitos, testes e evidências](docs/matriz.md)
- [Relatório do trabalho](docs/relatorio.md)
- [Evidências e cenários BDD](evidence/bdd/README.md)
- [Evidências de injeção de falhas](evidence/fault/README.md)
- [Protocolo e execução de desempenho com k6](docs/desempenho.md)
- [Roteiro de demonstração](docs/roteiro.md)
