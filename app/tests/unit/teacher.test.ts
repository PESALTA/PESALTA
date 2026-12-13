/**
 * Ujian unit pengesahan nama guru dalam borang Laporan Aktiviti (src/reports/helpers.ts).
 * Jalankan: node --test tests/unit/teacher.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTeacherName } from "../../src/reports/helpers.ts";

test("nama kosong atau hanya ruang kosong ditolak", () => {
  for (const raw of ["", " ", "   ", "\t", "\n", " \t \n "]) assert.equal(cleanTeacherName(raw), null, JSON.stringify(raw));
});

test("nama sebenar dikekalkan, hanya ruang di hujung dipangkas", () => {
  assert.equal(cleanTeacherName("Cikgu Aminah"), "Cikgu Aminah");
  assert.equal(cleanTeacherName("  Cikgu Aminah  "), "Cikgu Aminah");
  assert.equal(cleanTeacherName("Ali bin Abu"), "Ali bin Abu");
});
