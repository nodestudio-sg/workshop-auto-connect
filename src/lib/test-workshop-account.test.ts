import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidTestMobile,
  isValidTestName,
  isValidTestPlate,
  normaliseTestMobile,
  normaliseTestPlate,
} from "./test-workshop-account";

describe("TEST WORKSHOP customer details", () => {
  test("accepts an 8-digit Singapore mobile and removes a +65 prefix", () => {
    assert.equal(normaliseTestMobile("+65 9123 4567"), "91234567");
    assert.equal(isValidTestMobile("+65 9123 4567"), true);
    assert.equal(isValidTestMobile("8123 4567"), true);
  });

  test("rejects a mobile that is not an 8-digit Singapore 8 or 9 number", () => {
    assert.equal(isValidTestMobile("71234567"), false);
    assert.equal(isValidTestMobile("9123456"), false);
    assert.equal(isValidTestMobile("6591234567"), true);
  });

  test("normalises a Singapore plate without separating its letters and numbers", () => {
    assert.equal(normaliseTestPlate("ska 1234 b"), "SKA1234B");
    assert.equal(isValidTestPlate("ska 1234 b"), true);
  });

  test("rejects an invalid plate instead of using it to find a customer", () => {
    assert.equal(isValidTestPlate("1234ABC"), false);
    assert.equal(isValidTestPlate(""), false);
  });

  test("requires a real name within the database limit", () => {
    assert.equal(isValidTestName("Tan Wei Ming"), true);
    assert.equal(isValidTestName(" T "), false);
    assert.equal(isValidTestName("A".repeat(81)), false);
  });
});
