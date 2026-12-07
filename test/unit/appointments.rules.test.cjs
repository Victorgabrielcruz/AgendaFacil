const { describe, expect, test } = require("@jest/globals");
const {
  validateAppointmentTime,
  validateCustomer,
} = require("../../dist/modules/appointments/rules.js");

const customerPhone = "+5500000000001";
const clock = () => new Date("2026-12-07T08:00:00-03:00");

function validationError(field, code) {
  return expect.objectContaining({ name: "AppointmentValidationError", field, code });
}

describe("dados do cliente", () => {
  test("remove os espaços ao redor do nome", () => {
    expect(validateCustomer("  Cliente Fictício  ", customerPhone)).toEqual({
      customerName: "Cliente Fictício",
      customerPhone,
    });
  });

  test.each([
    ["ausente", undefined],
    ["em branco", "   "],
    ["numérico", 1234],
    ["acima de 120 caracteres", "X".repeat(121)],
  ])("rejeita nome %s", (_label, name) => {
    expect(() => validateCustomer(name, customerPhone))
      .toThrow(validationError("customerName", "INVALID_CUSTOMER_NAME"));
  });

  test("aceita um nome de exatamente 120 caracteres", () => {
    const name = "Á".repeat(120);
    expect(validateCustomer(name, customerPhone).customerName).toBe(name);
  });

  test.each([["+55000000"], ["+550000000000001"]])("aceita o telefone fictício %s no limite", (phone) => {
    expect(validateCustomer("Cliente A", phone).customerPhone).toBe(phone);
  });

  test.each([
    ["ausente", undefined],
    ["numérico", 5500000000001],
    ["sem +", "5500000000001"],
    ["com zero após +", "+0500000000001"],
    ["com menos de oito dígitos", "+5500000"],
    ["com mais de quinze dígitos", "+5500000000000001"],
    ["com pontuação", "+55 (00) 000000001"],
    ["com espaço no fim", "+5500000000001 "],
  ])("rejeita telefone %s", (_label, phone) => {
    expect(() => validateCustomer("Cliente A", phone))
      .toThrow(validationError("customerPhone", "INVALID_CUSTOMER_PHONE"));
  });
});

describe("calendário e expediente", () => {
  test.each([
    ["segunda-feira na abertura", "2026-12-07T09:00:00-03:00", 30, "2026-12-07T12:30:00.000Z"],
    ["sábado", "2026-12-12T09:15:00-03:00", 45, "2026-12-12T13:00:00.000Z"],
    ["offset que muda o dia local para sábado", "2026-12-13T05:15:00+14:00", 30, "2026-12-12T15:45:00.000Z"],
    ["offset de +05:45", "2026-12-08T18:45:00+05:45", 30, "2026-12-08T13:30:00.000Z"],
    ["fração de segundo toda zerada", "2026-12-08T10:00:00.00000-03:00", 30, "2026-12-08T13:30:00.000Z"],
    ["ano bissexto", "2028-02-29T10:00:00-03:00", 30, "2028-02-29T13:30:00.000Z"],
    ["corte de 30 min às 17h30", "2026-12-08T17:30:00-03:00", 30, "2026-12-08T21:00:00.000Z"],
    ["barba de 45 min às 17h15", "2026-12-08T17:15:00-03:00", 45, "2026-12-08T21:00:00.000Z"],
    ["combo de 60 min às 17h", "2026-12-08T17:00:00-03:00", 60, "2026-12-08T21:00:00.000Z"],
  ])("aceita %s", (_label, input, duration, expectedEnd) => {
    const timing = validateAppointmentTime(input, duration, clock);
    expect(timing.startsAt.toISOString()).toBe(new Date(input).toISOString());
    expect(timing.endsAt.toISOString()).toBe(expectedEnd);
  });

  test("usa as regras históricas do fuso de São Paulo", () => {
    const historicalClock = () => new Date("2018-01-09T08:00:00-02:00");
    const timing = validateAppointmentTime("2018-01-09T11:00:00Z", 30, historicalClock);
    expect(timing.endsAt.toISOString()).toBe("2018-01-09T11:30:00.000Z");
  });

  test.each([
    ["sem offset", "2026-12-08T10:00:00"],
    ["com dia inexistente", "2027-02-29T10:00:00-03:00"],
    ["com hora 24", "2026-12-08T24:00:00-03:00"],
    ["com offset inválido", "2026-12-08T10:00:00+24:00"],
    ["com data ausente", undefined],
  ])("rejeita timestamp %s", (_label, input) => {
    expect(() => validateAppointmentTime(input, 30, clock))
      .toThrow(validationError("startsAt", "INVALID_STARTS_AT"));
  });

  test.each([
    ["já passado", "2026-12-05T10:00:00-03:00"],
    ["igual ao relógio", "2026-12-07T11:00:00Z"],
  ])("rejeita início %s", (_label, input) => {
    expect(() => validateAppointmentTime(input, 30, clock))
      .toThrow(validationError("startsAt", "APPOINTMENT_IN_PAST"));
  });

  test.each([
    ["domingo local", "2026-12-14T05:00:00+14:00", 30, "OUTSIDE_BUSINESS_HOURS"],
    ["antes da abertura", "2026-12-08T08:45:00-03:00", 30, "OUTSIDE_BUSINESS_HOURS"],
    ["início no fechamento", "2026-12-08T18:00:00-03:00", 30, "OUTSIDE_BUSINESS_HOURS"],
    ["barba de 45 min às 17h30", "2026-12-08T17:30:00-03:00", 45, "OUTSIDE_BUSINESS_HOURS"],
    ["duração que atravessa a meia-noite", "2026-12-08T17:30:00-03:00", 450, "OUTSIDE_BUSINESS_HOURS"],
    ["minuto fora da grade", "2026-12-08T10:10:00-03:00", 30, "INVALID_SLOT_GRID"],
    ["segundos diferentes de zero", "2026-12-08T10:00:01-03:00", 30, "INVALID_SLOT_GRID"],
    ["fração menor que um milissegundo", "2026-12-08T10:00:00.0001-03:00", 30, "INVALID_SLOT_GRID"],
  ])("rejeita %s", (_label, input, duration, code) => {
    expect(() => validateAppointmentTime(input, duration, clock))
      .toThrow(validationError("startsAt", code));
  });

  test.each([0, -5, 30.5])("rejeita duração interna inválida de %s minutos", (duration) => {
    expect(() => validateAppointmentTime("2026-12-08T10:00:00-03:00", duration, clock))
      .toThrow(RangeError);
  });
});
