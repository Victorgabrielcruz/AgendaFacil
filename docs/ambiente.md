# Ambiente de desenvolvimento do AgendaFácil

Verificação V01 realizada em 05/12/2026, no horário de São Paulo. Base Git `4a9982d77811cc455336c04218c5fab224ea5c28`.

## Versões verificadas

| Componente | Versão | Como foi verificado |
| --- | --- | --- |
| Git para Windows | 2.51.0.windows.1 | `git --version` no host |
| Node.js | 24.19.0 | `node --version` no host e no container descartável |
| npm | 11.17.0 | `npm --version` no host e no container descartável |
| Docker CLI e Engine Linux | 28.3.3 | Versão do cliente e consulta ao servidor no contexto `desktop-linux` |
| Docker Compose | 2.39.2-desktop.1 | `docker compose version` e teste de inicialização |
| PostgreSQL | 17.12 | `SHOW server_version` no container oficial `postgres:17.12-bookworm` |

Imagens verificadas em Linux `x86_64`:

- `node:24.19.0-bookworm-slim` — `sha256:a9f5f7c91a432850b2a8a7797adf5eadb6c733ceed61167806cee7ea7fbc29df`.
- `postgres:17.12-bookworm` — `sha256:1eff563f6c868b9b433566e9f3cf6e5c79fbd3b95bf70ec7277d376cdbfc50d7`.

## Resultados observados

- O Compose iniciou o PostgreSQL em um projeto temporário. `docker compose up -d --wait` e `pg_isready` chegaram ao estado `healthy`. O banco confirmou o fuso `America/Sao_Paulo`. A consulta com `tstzrange` retornou `true` para a sobreposição entre 10h–10h45 e 10h30–11h, e `false` entre 10h–10h45 e 10h45–11h15. `docker compose down --volumes` removeu os recursos do teste.
- Em um container Node limpo, `npm install --engine-strict --ignore-scripts --no-audit --no-fund --package-lock=false` instalou TypeScript **5.9.3**, Express **5.3.0**, `pg` **8.23.1**, Jest **30.5.2**, Cucumber.js **12.9.0** e `swagger-ui-dist` **5.36.0**. Foram conferidas as versões dos módulos carregados e dos executáveis `tsc`, `jest` e `cucumber-js`.
- A instalação descartável emitiu um aviso de descontinuação para a dependência transitiva `glob@10.5.0`. A instalação do projeto e a conferência da árvore efetiva ocorrerão com o lockfile da aplicação. A versão e o binário do k6 serão verificados na frente de desempenho.

## Coordenação

- A branch padrão é `main`. O GitHub oferece merge por commit para preservar o histórico das tasks nos PRs. A aba Projects está habilitada e ainda não há quadro vinculado ao repositório.
- O acompanhamento da validação está na [issue V01](https://github.com/Victorgabrielcruz/AgendaFacil/issues/1).
- A V01 técnica foi verificada na máquina local. A confirmação de acessos da equipe, revisores e disponibilidade da máquina de carga e da segunda máquina permanece na issue.

## Atualização em 09/12/2026

- A instalação do projeto usa o lockfile da aplicação com `npm ci`, no build da imagem e na CI.
- O k6 foi fixado na versão 2.0.0, por imagem com digest no [Dockerfile](../Dockerfile). [Protocolo de desempenho](desempenho.md)
- O acompanhamento das tarefas foi feito pelas issues do repositório, sem quadro na aba Projects. A V01 foi concluída e a reprodução na segunda máquina está na [M06](../evidence/reproduction/README.md).
