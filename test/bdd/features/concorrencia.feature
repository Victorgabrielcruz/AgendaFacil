# language: pt
@M04 @B10 @RF02 @RF05 @RN04 @RN07
Funcionalidade: Confirmar somente uma reserva em uma disputa de horário

  Cenário: Dois pedidos independentes disputam intervalos sobrepostos
    Dado que a agenda de "2026-12-08" está vazia
    Quando envio simultaneamente estes pedidos
      | serviço | início                    | cliente                  |
      | barba   | 2026-12-08T10:00:00-03:00 | Cliente Fictício Corrida A |
      | corte   | 2026-12-08T10:30:00-03:00 | Cliente Fictício Corrida B |
    Então recebo um HTTP 201 e um HTTP 409, com uma única reserva ativa no banco
