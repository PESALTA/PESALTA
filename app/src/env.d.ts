/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** URL web app Google Apps Script (…/exec). Bukan rahsia. Kosong = backend belum disambung. */
  readonly VITE_GAS_URL?: string;
  /** "true" = gunakan servis data UJIAN (mock) walaupun dalam binaan produksi. Jangan guna untuk pengeluaran sebenar. */
  readonly VITE_MOCK_REPORTS?: string;
}
