# language: pt
@M02 @B02 @RF02 @RF03 @RN07
Funcionalidade: Reservar e consultar um atendimento

  Cenário: Confirmar uma reserva consultável na lista e pelo UUID
    Dado que a agenda de "2026-12-08" está vazia
    Quando agendo "barba" às "2026-12-08T10:00:00-03:00" para "Cliente Fictício Consulta"
    Então recebo HTTP 201 e o endereço da reserva confirmada
    E encontro a mesma reserva no detalhe e na página de "2026-12-08"
    E o banco contém a mesma reserva de "2026-12-08T10:00:00-03:00" a "2026-12-08T10:45:00-03:00"
