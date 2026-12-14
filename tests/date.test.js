import test from "node:test";
import assert from "node:assert/strict";
import { addDays, getDhakaDayRange } from "../src/utils/date.js";

test("gets a day interval aligned to Bangladesh local midnight", () => {
  const { start, end } = getDhakaDayRange(new Date("2026-12-08T20:00:00.000Z"));
  assert.equal(start.toISOString(), "2026-12-08T18:00:00.000Z");
  assert.equal(end.toISOString(), "2026-12-09T18:00:00.000Z");
});

test("adds withdrawal days and rejects invalid input", () => {
  assert.equal(addDays(new Date("2026-12-01T00:00:00.000Z"), 7).toISOString(), "2026-12-08T00:00:00.000Z");
  assert.equal(addDays(new Date("invalid"), 7), null);
});
