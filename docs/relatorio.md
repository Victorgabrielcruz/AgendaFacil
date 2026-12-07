# AgendaFácil — Relatório técnico

## API e persistência

O AgendaFácil foi desenvolvido para gerenciar reservas de uma barbearia e servir de base aos experimentos de teste de software. A equipe selecionou RF01–RF05 do catálogo do enunciado e adotou as regras RN01–RN07, com expediente de segunda a sábado, grade de 15 minutos e limite de cancelamento antes do início. As páginas 1 e 2 do enunciado apresentam os requisitos e as sugestões de interface.

A aplicação é um monólito modular MVC em Node.js, TypeScript e Express. Os módulos de serviços e agendamentos expõem seis operações HTTP. O PostgreSQL persiste o catálogo e as reservas. Migrações versionadas e um seed tornam o ambiente inicial reproduzível. As durações de 30, 45 e 60 minutos permitem observar conflitos que escapariam de uma comparação apenas pelo início das reservas. [Arquitetura](arquitetura.md) · [Contrato OpenAPI](openapi.json)

Na criação, o serviço valida cliente, serviço e intervalo. A restrição GiST garante a ausência de sobreposição entre intervalos ativos no banco. Uma reserva de 10h a 10h45 continua permitindo outro atendimento exatamente às 10h45. O teste concorrente demonstrou um `201` e um `409` para solicitações parcialmente sobrepostas. O cancelamento preserva o registro e libera o intervalo no commit. Na verificação, foi possível criar outra reserva no mesmo intervalo e consultar os dois registros com estados distintos. [Criação transacional](../evidence/api/v05.md) · [Cancelamento](../evidence/api/v07.md)

Os testes unitários usam um relógio controlado para validar os limites do expediente e as entradas. Os testes de integração chamam os endpoints por HTTP e inspecionam o estado em um PostgreSQL isolado. A distribuição inclui Swagger UI, validação da especificação e um smoke que percorre as seis operações de negócio com uma reserva fictícia. [Matriz de requisitos e testes](matriz.md) · [Evidência de reprodução](../evidence/api/v08.md)

## Desafio 1 — BDD

A seção BDD descreve os cenários, o ambiente de execução e os resultados das duas rodadas registradas. [Relatório técnico de BDD](relatorio/index.html)
