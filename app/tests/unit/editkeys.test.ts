// Ujian unit Fasa 2: kunci edit, rujukan awam (ref) dan storan kunci (tanpa pelayar; storan palsu dalam memori).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { computeRef, createKeyStore, KEY_RE, newEditKey, type KeyStorage } from "../../src/services/gas/editKeys.ts";
import { compareNewestFirst } from "../../src/reports/helpers.ts";

const ID = "3f6c2a8e-1b2d-4c3e-9f00-0123456789ab";
const backendRef = (id: string) => createHash("sha256").update("pesalta-ref-v1\u0000" + id.toLowerCase()).digest("base64url");
const memStorage = (): KeyStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

test("K1 kunci edit: 43 aksara base64url, rawak (100 kunci unik)", () => {
  const s = new Set(Array.from({ length: 100 }, newEditKey));
  assert.equal(s.size, 100);
  for (const k of s) assert.match(k, KEY_RE);
});

test("K2 ref sama dengan formula backend (PublicRef.of), tidak peka huruf besar report_id", async () => {
  assert.equal(await computeRef(ID), backendRef(ID));
  assert.equal(await computeRef(ID.toUpperCase()), backendRef(ID));
  assert.match(await computeRef(ID), KEY_RE);
});

test("K3 storan: simpan, dapatkan ikut ref & report_id, buang", async () => {
  const st = createKeyStore(memStorage());
  const ref = await computeRef(ID);
  const key = newEditKey();
  assert.equal(st.has(ref), false);
  st.put({ ref, report_id: ID, edit_key: key, saved_at: "x" });
  assert.equal(st.get(ref)?.edit_key, key);
  assert.equal(st.byReportId(ID.toUpperCase())?.ref, ref);
  assert.equal(st.count(), 1);
  st.remove(ref);
  assert.equal(st.has(ref), false);
});

test("K4 storan menolak entri tidak sah (kunci pendek / report_id bukan UUID)", async () => {
  const st = createKeyStore(memStorage());
  const ref = await computeRef(ID);
  assert.throws(() => st.put({ ref, report_id: ID, edit_key: "pendek", saved_at: "x" }));
  assert.throws(() => st.put({ ref, report_id: "bukan-uuid", edit_key: newEditKey(), saved_at: "x" }));
});

const ID2 = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const ID3 = "11111111-2222-4333-8444-555555555555";
const entry = async (id: string, key = newEditKey()) => ({ ref: await computeRef(id), report_id: id, edit_key: key, saved_at: "x" });

test("K5 eksport → import ke peranti lain: kunci dipindahkan, ref dikira semula; eksport tiada ref/hash", async () => {
  const a = createKeyStore(memStorage());
  const e1 = await entry(ID);
  a.put(e1);
  const text = a.exportText();
  assert.deepEqual(Object.keys(JSON.parse(text).kunci[0]).sort(), ["edit_key", "report_id"]);
  const b = createKeyStore(memStorage());
  const plan = await b.planImport(text);
  assert.equal(plan.add.length, 1);
  assert.equal(b.count(), 0, "planImport tidak mengubah storan");
  assert.deepEqual(b.applyImport(plan), { added: 1, replaced: 0, skipped: 0, invalid: 0, persisted: true });
  assert.equal(b.get(e1.ref)?.edit_key, e1.edit_key);
  const again = await b.planImport(text); // kunci pendua → dilangkau
  assert.deepEqual([again.add.length, again.same.length, again.conflicts.length], [0, 1, 0]);
  assert.deepEqual(b.applyImport(again), { added: 0, replaced: 0, skipped: 1, invalid: 0, persisted: true });
});

test("C2-1 fail eksport LAMA tidak menimpa kunci BAHARU secara senyap (lalai = kekalkan)", async () => {
  const st = createKeyStore(memStorage());
  const oldKey = newEditKey(), newKey = newEditKey();
  const oldExport = JSON.stringify({ pesalta_kunci: 1, kunci: [{ report_id: ID, edit_key: oldKey }] });
  st.put(await entry(ID, newKey)); // kunci baharu (cth. daripada pentadbir) sudah diimport
  const plan = await st.planImport(oldExport);
  assert.equal(plan.conflicts.length, 1);
  assert.equal(plan.conflicts[0].report_id, ID, "identiti laporan konflik tersedia untuk dipaparkan");
  const r = st.applyImport(plan); // tiada pilihan penggantian
  assert.deepEqual(r, { added: 0, replaced: 0, skipped: 1, invalid: 0, persisted: true });
  assert.equal(st.get(await computeRef(ID))?.edit_key, newKey, "kunci baharu kekal");
});

test("C2-2 penggantian SENGAJA (ref dipilih) menggantikan kunci; pembatalan (tiada applyImport) tidak mengubah apa-apa", async () => {
  const st = createKeyStore(memStorage());
  const cur = newEditKey(), admin = newEditKey();
  st.put(await entry(ID, cur));
  const plan = await st.planImport(JSON.stringify({ pesalta_kunci: 1, kunci: [{ report_id: ID, edit_key: admin }] }));
  assert.equal(st.get(await computeRef(ID))?.edit_key, cur, "batal = pelan dibuang tanpa applyImport");
  const r = st.applyImport(plan, new Set([plan.conflicts[0].ref]));
  assert.deepEqual(r, { added: 0, replaced: 1, skipped: 0, invalid: 0, persisted: true });
  assert.equal(st.get(await computeRef(ID))?.edit_key, admin);
});

test("C2-3 import berbilang laporan: baharu ditambah, sama dilangkau, konflik hanya diganti jika dipilih, taksa & tidak sah dilangkau", async () => {
  const st = createKeyStore(memStorage());
  const k1 = newEditKey(), k2 = newEditKey(), k2new = newEditKey(), k3 = newEditKey();
  st.put(await entry(ID, k1)); st.put(await entry(ID2, k2));
  const ID4 = "22222222-3333-4444-8555-666666666666";
  const text = JSON.stringify({ pesalta_kunci: 1, kunci: [
    { report_id: ID, edit_key: k1 },            // sama
    { report_id: ID2, edit_key: k2new },        // konflik
    { report_id: ID3, edit_key: k3 },           // baharu
    { report_id: ID4, edit_key: newEditKey() }, // taksa: dua kunci berbeza untuk ID4 dalam teks sama
    { report_id: ID4, edit_key: newEditKey() },
    { report_id: ID3, edit_key: "pendek" },     // tidak sah
  ] });
  const plan = await st.planImport(text);
  assert.deepEqual([plan.add.length, plan.same.length, plan.conflicts.length, plan.ambiguous, plan.invalid], [1, 1, 1, 1, 1]);
  const r = st.applyImport(plan);
  assert.deepEqual(r, { added: 1, replaced: 0, skipped: 3, invalid: 1, persisted: true });
  assert.equal(st.get(await computeRef(ID2))?.edit_key, k2, "konflik tidak diganti tanpa pilihan");
  assert.equal(st.get(await computeRef(ID3))?.edit_key, k3);
  assert.equal(st.has(await computeRef(ID4)), false, "taksa tidak diimport");
});

test("C2-4 kunci yang berubah ANTARA semak dan import tidak diganti (pelan lapuk)", async () => {
  const st = createKeyStore(memStorage());
  const plan = await st.planImport(JSON.stringify({ report_id: ID, edit_key: newEditKey() })); // 'add' semasa pelan
  const later = newEditKey();
  st.put(await entry(ID, later)); // tab lain/hantaran menyimpan kunci lain
  assert.deepEqual(st.applyImport(plan), { added: 0, replaced: 0, skipped: 1, invalid: 0, persisted: true });
  assert.equal(st.get(await computeRef(ID))?.edit_key, later);
});

test("C2-5 put tidak pernah menimpa kunci lain bagi laporan yang sama", async () => {
  const st = createKeyStore(memStorage());
  const k = newEditKey();
  st.put(await entry(ID, k));
  await assert.rejects(async () => st.put(await entry(ID)));
  assert.equal(st.get(await computeRef(ID))?.edit_key, k);
});

test("C1 teks import pentadbir (format keyImportText_) diterima terus; teks rosak & kunci tidak sah ditolak", async () => {
  const st = createKeyStore(memStorage());
  const adminText = JSON.stringify({ pesalta_kunci: 1, kunci: [{ report_id: ID, edit_key: newEditKey() }] });
  const plan = await st.planImport(adminText);
  assert.equal(plan.add.length, 1);
  assert.equal(st.applyImport(plan).added, 1);
  await assert.rejects(() => st.planImport("bukan json"));
  await assert.rejects(() => st.planImport(newEditKey()), "kunci mentah tanpa report_id ditolak (bukan JSON)");
  const bad = await st.planImport(JSON.stringify([{ report_id: ID }, { report_id: "x", edit_key: newEditKey() }, { report_id: ID2, edit_key: "pendek" }]));
  assert.deepEqual([bad.add.length, bad.invalid], [0, 3]);
});

test("K7/C3 storan tidak boleh ditulis: tiada pengecualian; kunci KEKAL dalam memori; isPersisted=false; kunci sama dipakai semula", async () => {
  const bad: KeyStorage = { getItem: () => "{rosak", setItem: () => { throw new Error("QuotaExceeded"); } };
  const st = createKeyStore(bad);
  assert.equal(st.probe(), false);
  const ref = await computeRef(ID);
  assert.equal(st.count(), 0);
  assert.equal(st.isPersisted(), true);
  const k = newEditKey();
  assert.equal(st.put({ ref, report_id: ID, edit_key: k, saved_at: "x" }), false, "put melaporkan kegagalan (tidak mendakwa disimpan)");
  assert.equal(st.isPersisted(), false);
  assert.equal(st.get(ref)?.edit_key, k, "kunci kekal dalam memori untuk dieksport / cuba semula");
  assert.ok(st.exportText().includes(k), "kunci memori boleh dieksport");
  const plan = await st.planImport(JSON.stringify({ report_id: ID2, edit_key: newEditKey() }));
  assert.equal(st.applyImport(plan).persisted, false, "import juga melaporkan storan gagal");
  const none = createKeyStore(null);
  assert.equal(none.has(ref), false);
  assert.equal(none.probe(), false);
});

test("C3-2 storan pulih: tulisan berikutnya menyimpan SEMUA kunci memori; isPersisted kembali true", async () => {
  const m = memStorage(); let fail = true;
  const flaky: KeyStorage = { getItem: (k) => m.getItem(k), setItem: (k, v) => { if (fail) throw new Error("QuotaExceeded"); m.setItem(k, v); } };
  const st = createKeyStore(flaky);
  const e1 = await entry(ID), e2 = await entry(ID2);
  assert.equal(st.put(e1), false);
  fail = false;
  assert.equal(st.put(e2), true);
  assert.equal(st.isPersisted(), true);
  const fresh = createKeyStore(m); // "muat semula halaman"
  assert.equal(fresh.get(e1.ref)?.edit_key, e1.edit_key);
  assert.equal(fresh.get(e2.ref)?.edit_key, e2.edit_key);
});

test("K8 entri yang diubah dalam storan (ref tidak sepadan) diabaikan", async () => {
  const m = memStorage();
  const ref = await computeRef(ID);
  m.setItem("pesalta.kunci.v1", JSON.stringify({ v: 1, entries: { [ref]: { ref: "A".repeat(43), report_id: ID, edit_key: newEditKey(), saved_at: "x" } } }));
  assert.equal(createKeyStore(m).count(), 0);
});

test("K9 susunan terkini dahulu tanpa created_at: tarikh, masa mula, kemudian susunan pelayan (seq)", () => {
  const base = { domain_id: "D1", domain_name: "", activity_id: "D1-A01", activity_title: "", end_time: "09:00", teacher_name: "G" };
  const recs = [
    { ...base, ref: "a", seq: 2, implementation_date: "2026-01-01", start_time: "08:00" },
    { ...base, ref: "b", seq: 0, implementation_date: "2026-01-01", start_time: "08:00" },
    { ...base, ref: "c", seq: 1, implementation_date: "2026-02-01", start_time: "07:00" },
    { ...base, ref: "d", seq: 3, implementation_date: "2026-01-01", start_time: "10:00" },
  ];
  assert.deepEqual([...recs].sort(compareNewestFirst).map((r) => r.ref), ["c", "d", "b", "a"]);
});
