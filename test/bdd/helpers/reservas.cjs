const assert = require("node:assert/strict");

const fictionalPhone = "+5500000000001";

function bookingRequest(serviceId, startsAt, customerName) {
  return { serviceId, startsAt, customerName, customerPhone: fictionalPhone };
}

function submitBooking(world, input) {
  return world.request("/appointments", { method: "POST", body: input });
}

function confirmedBooking(response) {
  assert.equal(response.status, 201, JSON.stringify(response.body));
  const appointment = response.body;
  assert.match(appointment.id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  assert.equal(response.headers.get("location"), "/appointments/" + appointment.id);
  assert.equal(appointment.status, "CONFIRMED");
  assert.equal(appointment.cancelledAt, null);
  return appointment;
}

async function storedAppointments(world) {
  const result = await world.database.query(
    'SELECT id, service_id AS "serviceId", customer_name AS "customerName", ' +
    'customer_phone AS "customerPhone", starts_at AS "startsAt", ends_at AS "endsAt", ' +
    'status, created_at AS "createdAt", cancelled_at AS "cancelledAt" ' +
    "FROM appointments ORDER BY starts_at, id",
  );
  return result.rows.map((row) => ({
    ...row,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
  }));
}

function recordObservation(world, check, values) {
  return world.attach(JSON.stringify({ check, ...values }, null, 2), "application/json");
}

module.exports = { bookingRequest, confirmedBooking, recordObservation, storedAppointments, submitBooking };
