import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canSubmitWorkshopBooking, interpretAppointmentResponse } from "./workshop-booking";

const preview = "https://id-preview--16432a26-f03e-4d19-9d89-8089d3c5a9a2.lovable.app";

describe("TEST WORKSHOP submission gate", () => {
  it("allows only TEST WORKSHOP from the editor preview or local dev", () => {
    assert.equal(canSubmitWorkshopBooking("test-workshop-booking-demo", preview), true);
    assert.equal(canSubmitWorkshopBooking("test-workshop-booking-demo", "http://localhost:8080"), true);
  });
  it("blocks other workshops and published hosts", () => {
    assert.equal(canSubmitWorkshopBooking("sgcarservices", preview), false);
    assert.equal(canSubmitWorkshopBooking("test-workshop-booking-demo", "https://workshop-auto-connect.lovable.app"), false);
    assert.equal(canSubmitWorkshopBooking("test-workshop-booking-demo", "https://booking.nodeworkshop.app"), false);
    assert.equal(canSubmitWorkshopBooking("test-workshop-booking-demo", null), false);
  });
});

describe("Workshop appointment responses", () => {
  it("returns the reference and keeps it on a replay", () => {
    const r = interpretAppointmentResponse(200, { ok: true, duplicate: true, booking_reference: "TES-1" });
    assert.ok(r.kind === "received" && r.reference === "TES-1" && r.duplicate);
  });
  it("never treats a reference-less 202 as saved", () => {
    assert.equal(interpretAppointmentResponse(202, { ok: true, status: "received" }).kind, "failed");
  });
  it("maps slot full, field errors and rate limits", () => {
    assert.equal(interpretAppointmentResponse(409, { ok: false, code: "SLOT_FULL", error: "Full" }).kind, "slot-full");
    assert.deepEqual(interpretAppointmentResponse(400, { ok: false, error: "Please check your details", fields: { a: "Bad plate" } }), { kind: "invalid", message: "Please check your details: Bad plate" });
    assert.equal(interpretAppointmentResponse(429, { ok: false, error: "Too many" }).kind, "rate-limited");
  });
});
