import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { createXlsxWorkbook, toCsv } from "../src/utils/reportExport.js";

test("creates an Excel workbook with separate worksheet data and escaped values", async () => {
  const buffer = await createXlsxWorkbook([{
    name: "owners",
    columns: ["name", "note"],
    rows: [{ name: "মালিক & পরিবার", note: "=1+1" }],
  }]);
  const archive = await JSZip.loadAsync(buffer);
  const workbook = await archive.file("xl/workbook.xml").async("string");
  const sheet = await archive.file("xl/worksheets/sheet1.xml").async("string");
  assert.match(workbook, /name="owners"/);
  assert.match(sheet, /মালিক &amp; পরিবার/);
  assert.match(sheet, /&#39;=1\+1|&apos;=1\+1/);
  assert.doesNotMatch(sheet, /<f>/);
});

test("escapes CSV cells and prevents formula injection", () => {
  const csv = toCsv([{ note: "=1+1", name: 'Owner "One"' }], ["name", "note"]);
  assert.match(csv, /"Owner ""One"""/);
  assert.match(csv, /"'=1\+1"/);
});
