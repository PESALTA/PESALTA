import { BackendError } from "../services/types";

export type ReportOp = "submit" | "update" | "delete";

/**
 * Mesej ralat untuk pengguna bagi hantar/edit/padam (kontrak v3). TIDAK pernah memasukkan kunci edit, ref atau report_id.
 * Mesej pelayan hanya digunakan untuk VALIDATION/SERVER_ERROR (teks tetap backend, tanpa rahsia).
 */
export function reportErrorText(e: unknown, op: ReportOp): string {
  const what = op === "submit" ? "Laporan belum dihantar" : op === "update" ? "Laporan tidak diubah" : "Laporan tidak dipadam";
  if (!(e instanceof BackendError)) return `${what}. Sila cuba lagi.`;
  switch (e.code) {
    case "KEY_REQUIRED":
      return "Kunci edit laporan ini tiada pada peranti ini. Hanya peranti yang menghantar laporan boleh mengubah atau memadamnya. Import kunci daripada peranti asal (bahagian “Kunci laporan pada peranti ini”) atau minta kunci baharu daripada pentadbir sekolah.";
    case "FORBIDDEN":
      return `${what}: kunci edit pada peranti ini tidak sepadan dengan laporan. Jika anda menerima kunci baharu daripada pentadbir, import kunci itu dahulu.`;
    case "NOT_FOUND":
      return `${what}: laporan tidak ditemui. Ia mungkin telah dipadam dari peranti lain. Senarai telah dimuat semula.`;
    case "LOCKED":
      return `${what}: laporan lama ini dikunci dan hanya boleh diubah oleh pentadbir sekolah.`;
    case "CONFLICT":
      return op === "submit"
        ? "Konflik: rujukan laporan ini telah digunakan. Sila hantar semula laporan sebagai laporan baharu."
        : `${what}: berlaku konflik dengan perubahan lain. Muat semula senarai dan cuba lagi.`;
    case "RATE_LIMITED":
      return `Terlalu banyak permintaan dalam tempoh singkat. ${what}. Cuba lagi dalam ${e.retryAfter ?? 60} saat.`;
    case "BUSY":
      return `Sistem sedang sibuk. ${what}. Cuba lagi sebentar lagi.`;
    case "DISABLED":
      return `${what}: fungsi ini telah dinyahaktifkan pada pelayan.`;
    case "NOT_CONFIGURED":
      return `${what}: pelayan belum bersedia untuk perubahan ini (kemas kini sistem belum lengkap). Sila cuba lagi kemudian atau maklumkan pentadbir.`;
    case "NETWORK":
    case "TIMEOUT":
      return op === "submit"
        ? "Tiada sambungan ke pelayan. Status laporan belum disahkan. Tekan Hantar semula — laporan tidak akan direkodkan dua kali."
        : `Tiada sambungan ke pelayan. ${what} atau statusnya belum disahkan. Muat semula senarai sebelum mencuba lagi.`;
    case "BAD_RESPONSE":
      return `Respons pelayan tidak dapat difahami. ${what} atau statusnya belum disahkan. Muat semula senarai.`;
    case "VALIDATION":
    case "SERVER_ERROR":
      return e.message || `${what}. Sila cuba lagi.`;
    default:
      return `${what}. Sila cuba lagi.`;
  }
}
