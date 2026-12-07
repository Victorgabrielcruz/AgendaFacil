# language: pt
Funcionalidade: Infraestrutura para cenários da agenda

  Esquema do Cenário: Reservar em uma agenda isolada para <cliente>
    Dado que a agenda de "2026-12-07" está vazia
    Quando consulto a disponibilidade de "corte" em "2026-12-07"
    Então o primeiro horário livre começa em "2026-12-07T13:15:00.000Z"
    Quando reservo esse horário para "<cliente>"
    Então a reserva é confirmada com HTTP 201

    Exemplos:
      | cliente         |
      | Cliente Fictício A |
      | Cliente Fictício B |
