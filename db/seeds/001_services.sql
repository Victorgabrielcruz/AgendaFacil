INSERT INTO services (id, name, description, price_cents, duration_minutes)
VALUES
    ('corte', 'Corte', 'Corte de cabelo', 4000, 30),
    ('barba', 'Barba', 'Aparar e modelar a barba', 5000, 45),
    ('combo', 'Combo', 'Corte de cabelo e barba', 7500, 60)
ON CONFLICT (id) DO NOTHING;
