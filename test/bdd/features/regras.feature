# language: pt
@M03
Funcionalidade: Proteger e liberar intervalos da agenda

  @B03 @RF02 @RF05 @RN04
  Cenário: Rejeitar uma reserva que se sobrepõe parcialmente a outra
    Dado que confirmei "barba" às "2026-12-08T10:00:00-03:00" para "Cliente Fictício Barba"
    Quando agendo "corte" às "2026-12-08T10:30:00-03:00" para "Cliente Fictício Conflito"
    Então recebo HTTP 409 com o erro "SLOT_CONFLICT"
    E somente a reserva original permanece confirmada

  @B04 @RF02 @RF05 @RN04
  Cenário: Confirmar dois atendimentos adjacentes
    Dado que confirmei "barba" às "2026-12-08T10:00:00-03:00" para "Cliente Fictício Barba"
    Quando agendo "corte" às "2026-12-08T10:45:00-03:00" para "Cliente Fictício Adjacente"
    Então recebo HTTP 201 para o atendimento adjacente
    E o banco contém as duas reservas confirmadas, sem interseção

  @B06 @RF04 @RF05 @RN06
  Cenário: Cancelar a reserva e voltar a agendar o mesmo intervalo
    Dado que confirmei "barba" às "2026-12-08T10:00:00-03:00" para "Cliente Fictício Original"
    Quando consulto a disponibilidade de "barba" em "2026-12-08"
    Então a grade "não inclui" o horário "2026-12-08T10:00:00-03:00"
    Quando cancelo a reserva original
    Então recebo HTTP 200 e o registro cancelado fica no histórico
    Quando consulto a disponibilidade de "barba" em "2026-12-08"
    Então a grade "inclui" o horário "2026-12-08T10:00:00-03:00"
    Quando agendo "barba" às "2026-12-08T10:00:00-03:00" para "Cliente Fictício Reagendamento"
    Então uma nova reserva é confirmada com HTTP 201 no intervalo liberado
