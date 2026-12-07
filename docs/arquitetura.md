# Arquitetura da API

O AgendaFácil usa Node.js, TypeScript e Express em um monólito modular. No MVC desta API, as rotas encaminham a requisição ao controller. O controller interpreta a entrada, chama a operação e monta a resposta HTTP. A representação devolvida ao cliente é JSON. As regras, os serviços de aplicação e os repositórios compõem o modelo.

```mermaid
flowchart LR
    Client["Cliente HTTP"] --> Router["Rotas do Express"]
    Router --> Controller["Controller"]
    Controller --> Service["Serviço de aplicação"]
    Service --> Rules["Regras de agendamento"]
    Service --> Repository["Repositório"]
    Controller --> Repository
    Repository --> DB[("PostgreSQL")]
```

| Componente | Responsabilidade |
| --- | --- |
| `src/modules/services` | Consulta o catálogo e expõe preço em centavos, moeda `BRL` e duração em minutos. |
| `src/modules/appointments` | Agrupa rotas, controllers, serviços, regras, relógio e consultas SQL de agendamentos. Leituras simples chamam o repositório diretamente. |
| `src/db` e `db/` | Executam transações com `pg` e mantêm migrações SQL e seed versionados. |
| `src/http` | Padroniza erros e serve Swagger UI e OpenAPI com os arquivos locais da aplicação. |

## Dados e regras

| Entidade | Dados principais |
| --- | --- |
| `services` | Identificador textual, nome, descrição, preço em centavos e duração positiva. O seed fornece corte de 30, barba de 45 e combo de 60 minutos. |
| `appointments` | UUID, referência ao serviço, nome e telefone, início e fim em `timestamptz`, estado, instante de criação e instante de cancelamento. |
| `schema_migrations` | Versão de cada migração aplicada. O runner usa um bloqueio no PostgreSQL para serializar execuções simultâneas. |

A agenda usa `America/Sao_Paulo`, de segunda a sábado, das 09h às 18h. O início precisa ser futuro e cair em um múltiplo de 15 minutos. A duração vem do catálogo e o fim pode coincidir com o fechamento. A API retorna instantes com offset UTC, e o filtro `date` aplica o dia civil de São Paulo.

A reserva ocupa o intervalo semiaberto `[início, fim)`. Assim, uma barba de 10h a 10h45 bloqueia um início às 10h30 e permite outro início às 10h45. A restrição de exclusão GiST no PostgreSQL rejeita interseções entre reservas `CONFIRMED`, incluindo requisições simultâneas. A transação devolve `201` depois do commit. Uma sobreposição vira `409 SLOT_CONFLICT`. A grade da consulta reflete a disponibilidade no momento da leitura. [Migração](../db/migrations/001_create_agenda.sql) · [Restrições de exclusão no PostgreSQL](https://www.postgresql.org/docs/17/ddl-constraints.html#DDL-CONSTRAINTS-EXCLUSION)

No cancelamento, a transação bloqueia a linha, verifica o estado e consulta o relógio. O banco atualiza `status` e `cancelled_at` juntos. Depois do commit, o registro cancelado permanece nas consultas e sai do conjunto de reservas que bloqueiam o intervalo. A operação retorna `404` para UUID ausente, `409` para cancelamento repetido e `409` no instante do início ou depois. Retornar conflito na repetição torna a transição de estado explícita e preserva o instante original. A comparação com o início aplica o limite documentado pela equipe. [Bloqueios de linha no PostgreSQL](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS)

Os testes unitários e de integração usam um relógio controlável. A integração usa requisições HTTP, PostgreSQL real e dados fictícios. A verificação de saúde em `GET /health` é usada pelo Compose e pelo smoke. O [contrato OpenAPI](openapi.json) descreve as seis operações de negócio.
