/**
 * Ujian unit penapis tahun & status tahunan (logik tulen dalam src/reports/helpers.ts).
 * Jalankan: node --test tests/unit/year.test.ts   (Node 22.18+/24+: jenis TypeScript dibuang secara asli)
 * Data di sini ialah DATA UJIAN sahaja.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { currentYearMy, groupByActivity, recordsInYear, yearOf, yearOptions } from "../../src/reports/helpers.ts";

type R = { ref: string; seq: number; report_id: string; activity_id: string; implementation_date: string; start_time: string; created_at: string; teacher_name: string };
let n = 0;
const r = (activity_id: string, implementation_date: string, created_at = implementation_date + "T09:00:00+08:00"): R => ({
  report_id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, ref: `ref-${n}`, seq: n,
  activity_id, implementation_date, start_time: "08:00", created_at, teacher_name: "Guru Ujian",
});
/** Status seperti ReportsContext.yearRecordsOf: ada rekod pada tahun semasa? */
const status = (recs: R[], activity: string, year: number) =>
  (groupByActivity(recordsInYear(recs, year) as never).get(activity)?.length ?? 0) > 0 ? "Telah Dilaksanakan" : "Belum Dilaksanakan";
const MY = (iso: string) => Date.parse(iso);

const data: R[] = [
  r("D1-A01", "2025-03-10"),              // A: 2025 sahaja
  r("D1-A02", "2026-02-05"),              // B: 2026
  r("D2-A01", "2025-12-31"),              // sempadan tahun
  r("D2-A01", "2026-01-01"),
  r("D3-A02", "2025-06-01", "2026-01-02T08:00:00+08:00"), // created_at 2026 tetapi dilaksanakan 2025
];

test("1. tahun 2026: hanya laporan 2026", () => {
  const got = recordsInYear(data, 2026).map((x) => x.implementation_date).sort();
  assert.deepEqual(got, ["2026-01-01", "2026-02-05"]);
});

test("2. tahun 2025: hanya laporan 2025 (ikut tarikh pelaksanaan, bukan created_at)", () => {
  const got = recordsInYear(data, 2025).map((x) => x.implementation_date).sort();
  assert.deepEqual(got, ["2025-03-10", "2025-06-01", "2025-12-31"]);
});

test("3. aktiviti dengan laporan 2025 sahaja = Belum Dilaksanakan pada 2026", () => {
  assert.equal(status(data, "D1-A01", 2026), "Belum Dilaksanakan");
  assert.equal(status(data, "D3-A02", 2026), "Belum Dilaksanakan"); // created_at 2026 tidak dikira
});

test("4. aktiviti dengan laporan 2026 = Telah Dilaksanakan pada 2026", () => {
  assert.equal(status(data, "D1-A02", 2026), "Telah Dilaksanakan");
  assert.equal(status(data, "D2-A01", 2026), "Telah Dilaksanakan");
});

test("5 & 6. tahun bertukar ke 2027: semua dikira semula = Belum Dilaksanakan", () => {
  for (const a of ["D1-A01", "D1-A02", "D2-A01", "D3-A02", "D9-A05"]) assert.equal(status(data, a, 2027), "Belum Dilaksanakan");
});

test("7. laporan baharu 2027 = Telah Dilaksanakan pada 2027", () => {
  const more = [...data, r("D1-A01", "2027-01-15")];
  assert.equal(status(more, "D1-A01", 2027), "Telah Dilaksanakan");
  assert.equal(status(more, "D1-A02", 2027), "Belum Dilaksanakan");
});

test("8. sejarah 2025 & 2026 kekal tersedia (tiada rekod dibuang)", () => {
  const all = groupByActivity(data as never).get("D2-A01")!;
  assert.deepEqual(all.map((x) => x.implementation_date), ["2026-01-01", "2025-12-31"]);
  assert.equal(data.length, 5);
});

test("9. 31 Dis dan 1 Jan diklasifikasikan pada tahun yang betul", () => {
  assert.equal(yearOf("2025-12-31"), 2025);
  assert.equal(yearOf("2026-01-01"), 2026);
  assert.ok(Number.isNaN(yearOf("31/12/2025")));
});

test("zon waktu: tahun semasa ikut Asia/Kuala_Lumpur, bukan UTC", () => {
  // 31 Dis 2026 16:00 UTC = 1 Jan 2027 00:00 MYT
  assert.equal(currentYearMy(MY("2026-12-31T16:00:00Z")), 2027);
  // 31 Dis 2026 15:59:59 UTC = 31 Dis 2026 23:59:59 MYT
  assert.equal(currentYearMy(MY("2026-12-31T15:59:59Z")), 2026);
  assert.equal(currentYearMy(MY("2027-01-01T00:00:00+08:00")), 2027);
  assert.equal(currentYearMy(MY("2026-12-31T23:59:59+08:00")), 2026);
});

test("10. edit tarikh rekod 2026 -> 2025: rekod berpindah tahun, status dikira semula", () => {
  const edited = data.map((x) => (x.activity_id === "D1-A02" ? { ...x, implementation_date: "2025-11-20" } : x));
  assert.equal(status(edited, "D1-A02", 2026), "Belum Dilaksanakan");
  assert.equal(recordsInYear(edited, 2025).some((x) => x.activity_id === "D1-A02"), true);
  assert.equal(edited.length, data.length);
});

test("11. padam satu-satunya laporan 2026 aktiviti: status dikira semula", () => {
  const after = data.filter((x) => !(x.activity_id === "D2-A01" && x.implementation_date === "2026-01-01"));
  assert.equal(status(after, "D2-A01", 2026), "Belum Dilaksanakan");
  assert.equal(status(after, "D2-A01", 2025), "Telah Dilaksanakan"); // sejarah 2025 kekal
});

test("12. tahun tanpa laporan: senarai kosong", () => {
  assert.deepEqual(recordsInYear(data, 2024), []);
});

test("senarai tahun: tahun semasa + tahun berekod + tahun pilihan, terkini dahulu, tanpa pendua", () => {
  assert.deepEqual(yearOptions(data, 2026), [2026, 2025]);
  assert.deepEqual(yearOptions(data, 2027), [2027, 2026, 2025]);
  assert.deepEqual(yearOptions([], 2026, 2026), [2026]);
  assert.deepEqual(yearOptions(data, 2026, 2024), [2026, 2025, 2024]);
  assert.deepEqual(yearOptions([{ implementation_date: "rosak" }], 2026), [2026]);
});
