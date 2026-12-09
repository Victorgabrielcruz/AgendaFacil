# language: pt
@M04 @B05 @RF02 @RN01 @RN02 @RN03 @RN07
Funcionalidade: Validar o pedido antes de gravar uma reserva

  Esquema do Cenário: Rejeitar pedido com <caso>
    Dado que a agenda de "2026-12-08" está vazia
    Quando envio uma reserva com "<campo>" igual a "<valor>"
    Então recebo HTTP <status> com o erro "<codigo>"
    E o banco de teste não contém reservas

    Exemplos:
      | caso                      | campo         | valor                     | status | codigo                 |
      | nome vazio                | customerName  |                           | 422    | INVALID_CUSTOMER_NAME  |
      | telefone fora do formato  | customerPhone | 11912345678               | 422    | INVALID_CUSTOMER_PHONE |
      | identificador malformado  | serviceId     | corte!                    | 422    | INVALID_SERVICE_ID     |
      | serviço não cadastrado    | serviceId     | inexistente               | 404    | SERVICE_NOT_FOUND      |
      | início anterior ao agora  | startsAt      | 2026-12-07T09:45:00-03:00 | 422    | APPOINTMENT_IN_PAST    |
      | início fora da grade      | startsAt      | 2026-12-08T10:10:00-03:00 | 422    | INVALID_SLOT_GRID      |
      | data que não existe       | startsAt      | 2026-02-30T10:00:00-03:00 | 422    | INVALID_STARTS_AT      |
