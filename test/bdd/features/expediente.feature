# language: pt
@M04 @B07 @RF02 @RF05 @RN03 @RN07
Funcionalidade: Respeitar o expediente ao consultar ou confirmar

  Cenário: Domingo sem oferta de horários e sem criação
    Dado que a agenda de "2026-12-13" está vazia
    Quando consulto a disponibilidade de "corte" em "2026-12-13"
    Então a grade não tem horários disponíveis
    Quando agendo "corte" às "2026-12-13T10:00:00-03:00" para "Cliente Fictício Domingo"
    Então recebo HTTP 422 com o erro "OUTSIDE_BUSINESS_HOURS"
    E o banco de teste não contém reservas

  Cenário: Às 17h30 o corte de 30 minutos cabe e a barba de 45 minutos ultrapassa as 18h
    Dado que a agenda de "2026-12-08" está vazia
    Quando consulto a disponibilidade de "corte" em "2026-12-08"
    Então a grade "inclui" o horário "2026-12-08T17:30:00-03:00"
    Quando consulto a disponibilidade de "barba" em "2026-12-08"
    Então a grade "não inclui" o horário "2026-12-08T17:30:00-03:00"
    Quando agendo "barba" às "2026-12-08T17:30:00-03:00" para "Cliente Fictício Barba"
    Então recebo HTTP 422 com o erro "OUTSIDE_BUSINESS_HOURS"
    Quando agendo "corte" às "2026-12-08T17:30:00-03:00" para "Cliente Fictício Corte"
    Então o corte é confirmado com HTTP 201 e termina às "2026-12-08T18:00:00-03:00"
