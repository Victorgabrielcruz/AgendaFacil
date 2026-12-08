import assert from "node:assert/strict";
import { sha256 } from "../environment.mjs";
import { targetCapacity } from "../plan.mjs";

export const timeZone = "America/Sao_Paulo";
const customerName = "Cliente Fictício de Desempenho";
const customerPhone = "+5500000000001";
const dayMs = 86_400_000;
const minuteMs = 60_000;

export const catalog = [
  { id: "barba", name: "Barba", description: "Aparar e modelar a barba", priceCents: 5000, currency: "BRL", durationMinutes: 45 },
  { id: "combo", name: "Combo", description: "Corte de cabelo e barba", priceCents: 7500, currency: "BRL", durationMinutes: 60 },
  { id: "corte", name: "Corte", description: "Corte de cabelo", priceCents: 4000, currency: "BRL", durationMinutes: 30 },
];

const calendarDay = (ms) => new Date(ms).toISOString().slice(0, 10);

function businessDays(anchor, count) {
  const dates = [];
  for (let time = Date.parse(anchor + "T00:00:00Z"); dates.length < count; time += dayMs) {
    if (new Date(time).getUTCDay() !== 0) dates.push(calendarDay(time));
  }
  return dates;
}

function localTime(date, minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const remainder = String(minutes % 60).padStart(2, "0");
  return date + "T" + hours + ":" + remainder + ":00";
}

const startSlots = (date) => Array.from({ length: 18 }, (_, n) => localTime(date, 540 + n * 30));
const idFor = (index) => "00000000-0000-4000-8000-" + index.toString(16).padStart(12, "0");

export async function freshAnchor(database) {
  const { rows: [{ anchor }] } = await database.query(
    "SELECT to_char((CURRENT_TIMESTAMP AT TIME ZONE $1)::date + 7, 'YYYY-MM-DD') AS anchor", [timeZone],
  );
  return anchor;
}

export async function buildFixtures(database, anchor) {
  const daysNeeded = Math.ceil(targetCapacity / 18);
  const [listDate, availabilityDate, ...writeDates] = businessDays(anchor, 2 + daysNeeded * 2);
  const listSlots = startSlots(listDate).slice(0, 14);
  const blocked = localTime(availabilityDate, 600);
  const released = localTime(availabilityDate, 660);
  const adjacent = localTime(availabilityDate, 645);
  const createSlots = writeDates.slice(0, daysNeeded).flatMap(startSlots).slice(0, targetCapacity);
  const cancelSlots = writeDates.slice(daysNeeded).flatMap(startSlots).slice(0, targetCapacity);
  const localSlots = [...listSlots, blocked, released, adjacent, ...createSlots, ...cancelSlots];
  assert.equal(new Set(localSlots).size, localSlots.length, "Slots de escrita e leitura devem ser distintos.");

  const { rows: converted } = await database.query(
    "SELECT slot, slot::timestamp AT TIME ZONE $2 AS instant FROM unnest($1::text[]) AS input(slot)",
    [localSlots, timeZone],
  );
  assert.equal(converted.length, localSlots.length);
  const utc = new Map(converted.map(({ slot, instant }) => [slot, instant.toISOString()]));
  const createdAt = new Date(Date.parse(anchor + "T00:00:00Z") - 14 * dayMs).toISOString();
  function row(index, time, { serviceId = "corte", duration = 30, status = "CONFIRMED" } = {}) {
    const startsAt = utc.get(time);
    return {
      id: idFor(index), serviceId, customerName, customerPhone, startsAt,
      endsAt: new Date(Date.parse(startsAt) + duration * minuteMs).toISOString(),
      status, createdAt, cancelledAt: status === "CANCELLED" ? createdAt : null,
    };
  }

  const listRows = listSlots.map((time, index) =>
    row(index + 1, time, { status: index === 2 ? "CANCELLED" : "CONFIRMED" }));
  const standardRows = listRows.concat(
    row(100, blocked, { serviceId: "barba", duration: 45 }),
    row(101, released, { status: "CANCELLED" }),
  );
  const cancellable = cancelSlots.map((time, index) => row(index + 1000, time));
  const creations = createSlots.map((time) => {
    const startsAt = utc.get(time);
    return {
      startsAt, endsAt: new Date(Date.parse(startsAt) + 30 * minuteMs).toISOString(),
      serviceId: "corte", customerName, customerPhone,
    };
  });

  assert.equal(creations.length, targetCapacity);
  assert.equal(cancellable.length, targetCapacity);
  return {
    standardRows, cancellable,
    cases: {
      services: { catalog },
      list: { date: listDate, items: listRows.slice(0, 10) },
      "by-id": { targets: listRows },
      availability: {
        date: availabilityDate, serviceId: "corte", timeZone,
        blocked: utc.get(blocked), released: utc.get(released), adjacent: utc.get(adjacent), expectedCount: 31,
      },
      create: { targets: creations },
      cancel: { targets: cancellable },
    },
  };
}

function canonicalAppointments(rows) {
  const stamp = (value) => value == null ? null : new Date(value).toISOString();
  return rows.slice().sort((a, b) => a.id.localeCompare(b.id)).map((row) => [
    row.id, row.serviceId, row.customerName, row.customerPhone, stamp(row.startsAt), stamp(row.endsAt),
    row.status, stamp(row.createdAt), stamp(row.cancelledAt),
  ]);
}

export async function resetFixtures(database, fixtures, endpoint) {
  const seeds = endpoint === "cancel" ? fixtures.standardRows.concat(fixtures.cancellable) : fixtures.standardRows;
  const data = fixtures.cases[endpoint];
  const expected = sha256(JSON.stringify(canonicalAppointments(seeds)));
  await database.query("BEGIN");
  try {
    await database.query("TRUNCATE appointments");
    await database.query(
      'INSERT INTO appointments (id, service_id, customer_name, customer_phone, starts_at, ends_at, status, created_at, cancelled_at) ' +
      'SELECT id, "serviceId", "customerName", "customerPhone", "startsAt", "endsAt", status, "createdAt", "cancelledAt" ' +
      'FROM jsonb_to_recordset($1::jsonb) AS fixture(id uuid, "serviceId" text, "customerName" text, "customerPhone" text, ' +
      '"startsAt" timestamptz, "endsAt" timestamptz, status text, "createdAt" timestamptz, "cancelledAt" timestamptz)',
      [JSON.stringify(seeds)],
    );
    const { rows } = await database.query(
      'SELECT id, service_id AS "serviceId", customer_name AS "customerName", customer_phone AS "customerPhone", ' +
      'starts_at AS "startsAt", ends_at AS "endsAt", status, created_at AS "createdAt", cancelled_at AS "cancelledAt" ' +
      "FROM appointments",
    );
    const actual = sha256(JSON.stringify(canonicalAppointments(rows)));
    assert.equal(actual, expected, "A leitura após o reset divergiu da fixture.");
    await database.query("COMMIT");
    return { data, seedChecksum: actual, datasetChecksum: sha256(JSON.stringify(data)), rows: rows.length };
  } catch (error) {
    await database.query("ROLLBACK");
    throw error;
  }
}
