const test = require("node:test");
const assert = require("node:assert/strict");

const CertificationApplication = require("../models/CertificationApplication");

test("rejects confirmed seat numbers above the monthly limit", async () => {
  const application = new CertificationApplication({
    firebaseUid: "member-1",
    email: "member@example.com",
    month: "2026-11",
    status: "confirmed",
    seat: 11,
  });

  await assert.rejects(application.validate(), (error) => {
    assert.equal(error.errors.seat.kind, "max");
    return true;
  });
});

test("prevents duplicate confirmed seat assignments within a month", () => {
  const seatIndex = CertificationApplication.schema
    .indexes()
    .find(([keys, options]) =>
      keys.month === 1 &&
      keys.seat === 1 &&
      options.unique === true
    );

  assert.deepEqual(seatIndex?.[1].partialFilterExpression, {
    status: "confirmed",
  });
});
