import test from "node:test";
import assert from "node:assert/strict";
import { requireRole } from "../src/middleware/auth.js";

test("requireRole allows only roles included in the permission list", () => {
  const middleware = requireRole("admin", "veterinarian");
  let continued = false;
  middleware({ user: { role: "veterinarian" } }, {}, () => { continued = true; });
  assert.equal(continued, true);
});

test("requireRole rejects roles without permission", () => {
  const middleware = requireRole("admin");
  let statusCode = 0;
  let payload;
  middleware(
    { user: { role: "assistant" } },
    { status(code) { statusCode = code; return this; }, json(value) { payload = value; } },
    () => assert.fail("unauthorized role must not continue")
  );
  assert.equal(statusCode, 403);
  assert.equal(payload.message, "এই কাজের অনুমতি নেই");
});
