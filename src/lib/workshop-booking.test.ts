import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  availableWorkshopDates,
  canReviewSelection,
  servicePrice,
  singaporeDate,
  singaporeTime,
  useExistingCustomerBooking,
  verifyWorkshopConfig,
  WORKSHOP_BOOKING_SLUGS,
} from "./workshop-booking";

function response(displayName = "TEST WORKSHOP") {
  return {
    ok: true,
    booking_enabled: true,
    workshop: { display_name: displayName, address: null, phone: null },
    timezone: "Asia/Singapore",
    booking_rules: { confirmation: "manual" },
    services: [
      {
        service_id: "test-service",
        name: "General servicing",
        description: null,
        display_price: null,
        price_note: "Quote on request",
        duration_minutes: 60,
      },
    ],
    available_dates: [
      {
        date: "2026-12-09",
        times: ["09:00", "09:30", "10:00", "10:30"],
        slots: [
          { time: "09:00", remaining: 1, full: false },
          { time: "09:30", remaining: 0, full: false },
          { time: "10:00", remaining: 1, full: true },
          { time: "11:00", remaining: 1, full: false },
        ],
      },
    ],
  };
}

describe("original Workshop customer booking reads", () => {
  test("maps only the two approved customer routes to their own Workshop slug", () => {
    assert.equal(WORKSHOP_BOOKING_SLUGS.sgcarservices, "sg-car-services");
    assert.equal(
      WORKSHOP_BOOKING_SLUGS["test-workshop-booking-demo"],
      "test-workshop-booking-demo",
    );
    assert.equal("testing" in WORKSHOP_BOOKING_SLUGS, false);
  });

  test("rejects a different workshop instead of falling back", () => {
    assert.throws(
      () => verifyWorkshopConfig(response("SG CAR SERVICES"), "test-workshop-booking-demo"),
      /Workshop verification failed/,
    );
  });

  test("requires Singapore time and manual confirmation", () => {
    assert.throws(
      () =>
        verifyWorkshopConfig(
          { ...response(), timezone: "UTC" },
          "test-workshop-booking-demo",
        ),
      /Workshop verification failed/,
    );
    assert.throws(
      () =>
        verifyWorkshopConfig(
          { ...response(), booking_rules: { confirmation: "automatic" } },
          "test-workshop-booking-demo",
        ),
      /Workshop verification failed/,
    );
  });

  test("offers only API times with positive remaining capacity and not full", () => {
    const config = verifyWorkshopConfig(response(), "test-workshop-booking-demo");
    assert.deepEqual(availableWorkshopDates(config), [
      { date: "2026-12-09", times: ["09:00"] },
    ]);
  });

  test("requires a real API service, date and available time before review", () => {
    const config = verifyWorkshopConfig(response(), "test-workshop-booking-demo");
    assert.equal(canReviewSelection(config, "test-service", "2026-12-09", "09:00"), true);
    assert.equal(canReviewSelection(config, "other", "2026-12-09", "09:00"), false);
    assert.equal(canReviewSelection(config, "test-service", "2026-12-10", "09:00"), false);
    assert.equal(canReviewSelection(config, "test-service", "2026-12-09", "09:30"), false);
  });

  test("TEST WORKSHOP cannot enter the existing customer-app submission menu", () => {
    assert.equal(useExistingCustomerBooking("test-workshop-booking-demo", "local"), false);
    assert.equal(useExistingCustomerBooking("sgcarservices", "local"), true);
    assert.equal(useExistingCustomerBooking("sgcarservices", "workshop"), false);
  });

  test("uses Workshop pricing and Singapore formatting", () => {
    const config = verifyWorkshopConfig(response(), "test-workshop-booking-demo");
    assert.equal(servicePrice(config.services[0]!), "Quote on request");
    assert.equal(singaporeTime("09:00").toLowerCase(), "9:00 am");
    assert.ok(singaporeDate("2026-12-09").includes("9 Dec 2026"));
  });
});
