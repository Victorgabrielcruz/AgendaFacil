import { systemClock, type Clock } from "./clock";

export const agendaTimeZone = "America/Sao_Paulo";
export const openingMinute = 9 * 60;
export const closingMinute = 18 * 60;
export const slotMinutes = 15;

type ValidationCode =
  | "INVALID_CUSTOMER_NAME"
  | "INVALID_CUSTOMER_PHONE"
  | "INVALID_SERVICE_ID"
  | "INVALID_STARTS_AT"
  | "APPOINTMENT_IN_PAST"
  | "INVALID_SLOT_GRID"
  | "OUTSIDE_BUSINESS_HOURS";

export class AppointmentValidationError extends Error {
  constructor(
    public readonly field: "customerName" | "customerPhone" | "serviceId" | "startsAt",
    public readonly code: ValidationCode,
    message: string,
  ) {
    super(message);
    this.name = "AppointmentValidationError";
  }
}

const phonePattern = /^\+[1-9]\d{7,14}$/;
const appointmentIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const timestampPattern =
  /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.(\d+))?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;

const localFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: agendaTimeZone,
  calendar: "iso8601",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function localTime(instant: Date) {
  const parts = Object.fromEntries(
    localFormatter.formatToParts(instant).map(({ type, value }) => [type, value]),
  );

  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
    second: Number(parts.second),
  };
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isServiceId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value);
}

export function isAppointmentId(value: unknown): value is string {
  return typeof value === "string" && appointmentIdPattern.test(value);
}

export function validateCustomer(customerName: unknown, customerPhone: unknown) {
  const name = typeof customerName === "string" ? customerName.trim() : "";
  if (!name || [...name].length > 120) {
    throw new AppointmentValidationError(
      "customerName", "INVALID_CUSTOMER_NAME", "Informe um nome de 1 a 120 caracteres.",
    );
  }

  if (typeof customerPhone !== "string" || !phonePattern.test(customerPhone)) {
    throw new AppointmentValidationError(
      "customerPhone", "INVALID_CUSTOMER_PHONE", "Informe um telefone com + e 8 a 15 dígitos.",
    );
  }

  return { customerName: name, customerPhone };
}

export function assertFutureStart(startsAt: Date, clock: Clock) {
  if (startsAt.getTime() <= clock().getTime()) {
    throw new AppointmentValidationError(
      "startsAt", "APPOINTMENT_IN_PAST", "O início deve ser posterior ao horário atual.",
    );
  }
}

export function validateAppointmentTime(
  value: unknown,
  durationMinutes: number,
  clock: Clock = systemClock,
) {
  const timestamp = typeof value === "string" ? value : "";
  const match = timestampPattern.exec(timestamp);
  const startsAt = new Date(timestamp);
  if (!match || !isCalendarDate(match[1]) || !Number.isFinite(startsAt.getTime())) {
    throw new AppointmentValidationError(
      "startsAt", "INVALID_STARTS_AT", "Informe uma data e hora válidas com offset explícito.",
    );
  }

  if (!Number.isSafeInteger(durationMinutes) || durationMinutes <= 0) {
    throw new RangeError("A duração do serviço deve ser um inteiro positivo em minutos.");
  }

  assertFutureStart(startsAt, clock);

  const start = localTime(startsAt);
  if (start.minute % slotMinutes !== 0 || start.second !== 0 || /[1-9]/.test(match[2] ?? "")) {
    throw new AppointmentValidationError(
      "startsAt", "INVALID_SLOT_GRID", "O início deve estar na grade de 15 minutos.",
    );
  }

  if (
    start.weekday === "Sun" ||
    start.minute < openingMinute ||
    start.minute >= closingMinute ||
    durationMinutes > closingMinute - openingMinute
  ) {
    throw new AppointmentValidationError(
      "startsAt", "OUTSIDE_BUSINESS_HOURS", "O atendimento precisa caber no expediente.",
    );
  }

  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  const end = localTime(endsAt);
  if (
    end.day !== start.day ||
    end.minute > closingMinute ||
    (end.minute === closingMinute && end.second !== 0)
  ) {
    throw new AppointmentValidationError(
      "startsAt", "OUTSIDE_BUSINESS_HOURS", "O atendimento precisa caber no expediente.",
    );
  }

  return { startsAt, endsAt };
}
