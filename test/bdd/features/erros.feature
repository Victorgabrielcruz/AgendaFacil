# language: pt
@M04
Funcionalidade: Retornar erros de consulta e cancelamento com estado consistente

  @B08 @RF03 @RF05
  Esquema do Cenário: Consultar com <caso>
    Dado que a agenda de "2026-12-08" está vazia
    Quando consulto o recurso "<caminho>"
    Então recebo HTTP <status> com o erro "<codigo>"

    Exemplos:
      | caso                     | caminho                                                             | status | codigo                 |
      | UUID inválido            | /appointments/invalido                                               | 400    | INVALID_APPOINTMENT_ID |
      | reserva ausente          | /appointments/00000000-0000-4000-8000-000000000099                     | 404    | APPOINTMENT_NOT_FOUND  |
      | limite fora da faixa     | /appointments?limit=101                                              | 400    | INVALID_LIMIT         |
      | serviço não cadastrado   | /appointments/availability?date=2026-12-08&serviceId=inexistente       | 404    | SERVICE_NOT_FOUND      |

  @B09 @RF04 @RN05
  Esquema do Cenário: Tentar cancelar com <caso>
    Dado que a agenda de "2026-12-08" está vazia
    Quando solicito o cancelamento do identificador "<id>"
    Então recebo HTTP <status> com o erro "<codigo>"
    E o banco de teste não contém reservas

    Exemplos:
      | caso            | id                                   | status | codigo                 |
      | UUID inválido   | invalido                             | 400    | INVALID_APPOINTMENT_ID |
      | reserva ausente | 00000000-0000-4000-8000-000000000099   | 404    | APPOINTMENT_NOT_FOUND  |

  @B09 @RF04 @RN05
  Cenário: Recusar um segundo cancelamento e preservar o primeiro
    Dado que confirmei "corte" às "2026-12-08T11:00:00-03:00" para "Cliente Fictício Repetição"
    Quando cancelo a reserva original
    Então recebo HTTP 200 e o registro cancelado fica no histórico
    Quando cancelo a reserva original
    Então recebo HTTP 409 com o erro "APPOINTMENT_ALREADY_CANCELLED"
    E o banco preserva o primeiro cancelamento

  @B09 @RF04 @RN05
  Cenário: Recusar cancelamento no instante em que começa o atendimento
    Dado que uma reserva previamente confirmada começa em "2026-12-07T10:00:00-03:00"
    Quando cancelo a reserva original
    Então recebo HTTP 409 com o erro "APPOINTMENT_ALREADY_STARTED"
    E somente a reserva original permanece confirmada
