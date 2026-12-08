# Protocolo de desempenho com k6

O perfil `perf` do Compose liga o runner, a API de desempenho e o banco `agenda_perf` em uma rede interna. As portas da API e do banco de desempenho ficam no Compose. Cada reset repõe os agendamentos da fixture nesse banco. O catálogo vem do seed da API. O runner usa uma imagem fixada de k6 2.0.0.

## Senha do banco de desempenho

Gere uma senha aleatória antes de subir um projeto Compose novo. Use a mesma sessão do terminal até terminar e mantenha o valor enquanto o volume do projeto estiver em uso. Para iniciar com outra senha, escolha um novo nome de projeto no parâmetro `-p`.

### PowerShell

```powershell
$perfDbBytes = New-Object byte[] 32
$perfDbRng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $perfDbRng.GetBytes($perfDbBytes) } finally { $perfDbRng.Dispose() }
$env:PERF_DB_PASSWORD = [BitConverter]::ToString($perfDbBytes).Replace('-', '').ToLowerInvariant()
$perfDbUrl = [UriBuilder]::new('postgresql', 'perf-db', 5432, 'agenda_perf')
$perfDbUrl.UserName = 'agenda_perf'
$perfDbUrl.Password = $env:PERF_DB_PASSWORD
$env:PERF_DATABASE_URL = $perfDbUrl.Uri.AbsoluteUri
```

### Shell POSIX

```sh
PERF_DB_PASSWORD="$(openssl rand -hex 32)"
PERF_DATABASE_URL="$(printf '%s://%s:%s@%s:%s/%s' postgresql agenda_perf "$PERF_DB_PASSWORD" perf-db 5432 agenda_perf)"
export PERF_DB_PASSWORD PERF_DATABASE_URL
```

O perfil `perf` lê a senha e a URL do ambiente. A CI gera seus próprios valores por execução e os mascara nos logs.

## Verificação rápida

```powershell
docker compose -p agendafacil-perf --profile perf up -d --build --wait perf-api
docker compose -p agendafacil-perf --profile perf run --rm --build perf-runner sh -ec 'npm run test:perf && npm run perf -- --suite smoke --run smoke-local'
```

O smoke usa 1 VU durante 2 s por operação e percorre as seis rotas. Ao final, faz uma chamada de controle para um servidor local que devolve HTTP 200 com catálogo vazio. O controle deve registrar erro de conteúdo. Escolha outro ID ao repetir uma execução independente. O ensaio de dupla usa os parâmetros A/B com duração técnica de 1 s por rodada.

```powershell
docker compose -p agendafacil-perf --profile perf run --rm perf-runner sh -ec 'npm run perf -- --suite full --plan'
docker compose -p agendafacil-perf --profile perf run --rm perf-runner sh -ec 'npm run perf -- --suite pair --endpoint availability --preflight --run dupla-tecnica'
```

## Rodadas oficiais

Use o mesmo computador, projeto Compose, commit candidato e versões para os três grupos. Antes de iniciar, confira a árvore de trabalho e guarde o SHA do candidato. Rode A e B alternados em cada endpoint, com três repetições. O executor mantém **10 VUs em A e 30 VUs em B durante 60 segundos**, com pausa de 0,5 s após cada chamada. O aquecimento de 10 s tem suas próprias saídas. O runner restaura e confere o banco após o aquecimento antes de cada rodada medida. [Executor constant-vus](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-vus/)

| Grupo | Operações | Rodadas |
| --- | --- | --- |
| `catalog-list` | `GET /services` e `GET /appointments` | 12 |
| `by-id-availability` | `GET /appointments/{id}` e `GET /appointments/availability` | 12 |
| `create-cancel` | `POST /appointments` e `PATCH /appointments/{id}/cancel` | 12 |

No PowerShell, preencha a identificação do computador e os nomes dos operadores que vão executar. Use um ID novo para cada matriz oficial e o mesmo ID para os três grupos dessa matriz.

```powershell
git status --porcelain
$env:PERF_RUN_SHA = (git rev-parse HEAD).Trim()
$env:PERF_RUN_ID = 'official-execucao-01'
$env:PERF_MACHINE = 'Identificação do computador e sistema operacional'
$env:PERF_OPERATORS = 'Nomes dos operadores'

docker compose -p agendafacil-perf --profile perf up -d --build --wait perf-api
docker compose -p agendafacil-perf --profile perf build perf-runner
foreach ($group in @('catalog-list', 'by-id-availability', 'create-cancel')) {
    $env:PERF_GROUP = $group
    docker compose -p agendafacil-perf --profile perf run --rm -e PERF_GROUP -e PERF_RUN_SHA -e PERF_RUN_ID -e PERF_MACHINE -e PERF_OPERATORS perf-runner sh -ec 'npm run perf -- --suite full --group "$PERF_GROUP" --run "$PERF_RUN_ID" --sha "$PERF_RUN_SHA" --machine "$PERF_MACHINE" --operators "$PERF_OPERATORS"'
    if ($LASTEXITCODE -ne 0) { throw "Falha no grupo $group. Confira a saída em perf-results." }
}
docker compose -p agendafacil-perf --profile perf run --rm -e PERF_RUN_ID perf-runner sh -ec 'npm run perf:report -- --run "$PERF_RUN_ID"'
```

Um modo `full` sem `--group` percorre a mesma matriz. Cada identificador de execução conserva o dia de referência e confere o SHA, a impressão SHA-256 do código e as versões ao anexar grupos. Caso uma rodada seja interrompida, as evidências parciais ficam na pasta para diagnóstico. Uma rodada completa já registrada com os mesmos metadados pode ser reutilizada ao continuar a matriz. Se já existir uma pasta de rodada incompleta, preserve-a para diagnóstico e use um novo identificador para repetir a matriz.

## Dados, métricas e evidências

- Listagem usa uma data com 14 reservas fictícias e valida os dez itens da primeira página. Detalhe alterna entre 14 UUIDs existentes. Disponibilidade usa uma data com sobreposição e reserva cancelada, com 31 inícios esperados para corte.
- Criação tem 4.000 inícios exclusivos e livres. Cancelamento tem 4.000 UUIDs confirmados em dias separados. O k6 escolhe o alvo pelo número da iteração. Com o intervalo de 0,5 s, o limite teórico usado pelo runner é 3.630 iterações por rodada de 30 VUs e 60 s.
- Cada fase registra a contagem antes e depois das chamadas, o checksum do banco após o reset e o checksum dos alvos. A comparação exige os mesmos checksums para todas as rodadas do mesmo endpoint.
- Os checks validam HTTP e conteúdo. RPS usa `http_reqs`. Média e p95 usam `http_req_duration`. A taxa de erros conta respostas com status incorreto, falhas de transporte e falhas de conteúdo. [Saída JSON do k6](https://grafana.com/docs/k6/latest/results-output/real-time/json/) · [Resumo do k6](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/)
- A pasta `perf-results/<id>` guarda metadados, métricas e os arquivos brutos em NDJSON compactado. O relatório exige 36 rodadas válidas, usa a mediana de cada métrica por condição e preserva o p95 individual em `rodadas.csv`. `comparacao.csv` e `comparacao.md` mostram as medianas e as diferenças. A variação percentual fica sem valor quando A é zero.

Depois de organizar a evidência oficial, confira o SHA e os links antes de incorporar a pasta escolhida ao relatório. Na análise por endpoint, use as medianas, a dispersão dos três p95 e a taxa de erros para sustentar as conclusões. A pausa entre chamadas e a infraestrutura compartilhada do Docker fazem parte das condições do experimento.

```powershell
docker compose -p agendafacil-perf --profile perf down --volumes
```

Esse último comando remove os volumes do projeto descartável indicado. Os resultados ficam na pasta local montada no runner. [Evidências técnicas](../evidence/performance/README.md)
