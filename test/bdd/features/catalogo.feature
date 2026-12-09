# language: pt
@M02 @B01 @RF01
Funcionalidade: Consultar serviços da barbearia

  Cenário: Exibir os três serviços cadastrados com preços e duração
    Dado que existem serviços cadastrados
    Quando consulto o catálogo de serviços
    Então recebo o catálogo com os serviços abaixo
      | id    | nome  | descrição                | centavos | moeda | minutos |
      | barba | Barba | Aparar e modelar a barba | 5000     | BRL   | 45      |
      | combo | Combo | Corte de cabelo e barba  | 7500     | BRL   | 60      |
      | corte | Corte | Corte de cabelo          | 4000     | BRL   | 30      |
