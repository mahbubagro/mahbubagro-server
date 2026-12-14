import test from "node:test";
import assert from "node:assert/strict";
import { normalizePhone } from "../src/utils/phone.js";

test("normalizes Bangladesh mobile numbers across Bengali digits and prefixes", () => {
  assert.equal(normalizePhone("০১৭১২-৩৪৫৬৭৮"), "1712345678");
  assert.equal(normalizePhone("+880 1712 345678"), "1712345678");
  assert.equal(normalizePhone("00880 1712 345678"), "1712345678");
});
