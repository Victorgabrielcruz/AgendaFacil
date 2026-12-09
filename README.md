# AgendaFácil

API REST de agendamento para uma barbearia. O sistema consulta serviços, confirma e cancela reservas, preserva o histórico e calcula horários disponíveis considerando a duração de cada serviço.

Trabalho final de Teste de Software, com BDD, injeção de falhas e testes de desempenho.

**Equipe:** Gabriel Cardoso dos Santos, Matheus Fernandes de Oliveira, Thyago Marques Correa e Víctor Gabriel Cruz Pereira.

**Tecnologias:** Node.js, TypeScript, Express, PostgreSQL, Jest, Cucumber.js, k6, Swagger e Docker Compose.

## Entrega final

| O que consultar | Onde encontrar |
| --- | --- |
| Vídeo demonstrativo | [Baixar o MP4 final (9 min 57 s)](https://github.com/Victorgabrielcruz/AgendaFacil/releases/download/video-demonstracao/AgendaFacil-Victor-Teste-de-Software-Final.mp4) |
| Relatório | [Relatório em PDF](docs/relatorio/AgendaFacil-Relatorio.pdf) e [fonte HTML](docs/relatorio/index.html) |
| BDD | [Cenários automatizados](test/bdd/features) e [evidências do Cucumber](evidence/bdd/README.md) |
| Injeção de falhas | [Testes automatizados](test/fault) e [casos, resultados e análise](evidence/fault/README.md) |
| Desempenho | [Comparação das 36 rodadas](evidence/performance/official-victor-20261208-181413/comparacao.md), [análise](evidence/performance/official-victor-20261208-181413/analise.md) e [scripts k6](perf) |
| Reprodução e CI | [Execução em outra máquina](evidence/reproduction/README.md) e [CI da versão 1.0.0](https://github.com/Victorgabrielcruz/AgendaFacil/actions/runs/48394274862) |
| Como executar | [Subir a API](#iniciar-com-docker-compose), [rodar os testes](#verificações) e [seguir a demonstração](docs/roteiro.md) |
| Versão da entrega | [Tag v1.0.0](https://github.com/Victorgabrielcruz/AgendaFacil/tree/v1.0.0) |

## Funcionalidades e regras

| Requisito | Funcionalidade |
| --- | --- |
| RF01 | Consultar serviços com nome, descrição, preço e duração. |
| RF02 | Realizar agendamento com dados do cliente, serviço, data e horário. |
| RF03 | Consultar os agendamentos, em lista ou por identificador. |
| RF04 | Cancelar um agendamento. |
| RF05 | Verificar horários disponíveis e impedir conflitos. |

| Regra | Como foi aplicada |
| --- | --- |
| RN01 | Nome e telefone do cliente são obrigatórios. |
| RN02 | Só é possível agendar serviços do catálogo. |
| RN03 | O horário precisa ser futuro. |
| RN04 | Dois agendamentos ativos não podem se sobrepor, considerando a duração do serviço. |
| RN05 | Só é possível cancelar um agendamento existente e ainda ativo. |
| RN06 | O cancelamento libera o horário. |
| RN07 | A confirmação só ocorre depois das validações e da gravação no banco. |

A equipe também definiu atendimento de segunda a sábado, das 9h às 18h, inícios a cada 15 minutos e cancelamento permitido somente antes do início. [Detalhes das regras](docs/arquitetura.md#dados-e-regras)

## Resultados dos testes

| Desafio | Resultado | Evidências |
| --- | --- | --- |
| BDD | 25 cenários e 111 passos aprovados. | [Cenários e execuções](evidence/bdd/README.md) |
| Injeção de falhas | 3 falhas provocadas e 1 caso de referência. Os dados permaneceram consistentes em todos. | [Falhas e análise](evidence/fault/README.md) |
| Desempenho | 36 rodadas de 1 minuto em seis operações, com 10 e 30 usuários. Foram 86.035 requisições sem erros e p95 mediano de até 13,95 ms. | [Resultados e melhorias](evidence/performance/official-victor-20261208-181413/analise.md) |
| Reprodução | Suítes, smokes e uma dupla A/B aprovados em outra máquina. | [Reprodução](evidence/reproduction/README.md) |

## Iniciar com Docker Compose

Os comandos abaixo usam Docker com o plugin Compose. Confira o [ambiente verificado](docs/ambiente.md). Se ainda não tiver o repositório no computador, clone-o e entre na pasta.

```sh
git clone https://github.com/Victorgabrielcruz/AgendaFacil.git
cd AgendaFacil
```

Na raiz do projeto, suba a API e execute o smoke HTTP.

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

### Desempenho com k6

No PowerShell, defina uma senha para o banco de desempenho e rode a verificação rápida das seis operações.

```powershell
$env:PERF_DB_PASSWORD = [guid]::NewGuid().ToString('N')
$perfDbUrl = [UriBuilder]::new('postgresql', 'perf-db', 5432, 'agenda_perf')
$perfDbUrl.UserName = 'agenda_perf'
$perfDbUrl.Password = $env:PERF_DB_PASSWORD
$env:PERF_DATABASE_URL = $perfDbUrl.Uri.AbsoluteUri
docker compose -p agendafacil-perf --profile perf up -d --build --wait perf-api
docker compose -p agendafacil-perf --profile perf run --rm --build perf-runner npm run perf -- --suite smoke --run smoke-readme
docker compose -p agendafacil-perf --profile perf down --volumes
```

Os resultados ficam em `perf-results/`. Para repetir, troque o nome `smoke-readme`. O [protocolo de desempenho](docs/desempenho.md) traz os comandos para Bash e para as rodadas de 1 minuto com 10 e 30 usuários.

### Encerrar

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
- [Relatório do trabalho em PDF](docs/relatorio/AgendaFacil-Relatorio.pdf) e [resumo técnico](docs/relatorio.md)
- [Evidências e cenários BDD](evidence/bdd/README.md)
- [Evidências de injeção de falhas](evidence/fault/README.md)
- [Protocolo e execução de desempenho com k6](docs/desempenho.md)
- [Evidências de desempenho](evidence/performance/README.md)
- [Reprodução em outra máquina](evidence/reproduction/README.md)
- [Roteiro de demonstração](docs/roteiro.md)
