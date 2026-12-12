/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** URL web app Google Apps Script (…/exec). Bukan rahsia. Kosong = backend belum disambung. */
  readonly VITE_GAS_URL?: string;
}
