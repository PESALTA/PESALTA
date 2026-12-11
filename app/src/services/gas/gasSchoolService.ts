import { gasCall } from "./gasClient";

export interface SchoolInfo {
  school_code: string;
  school_name: string;
  location: string;
}

/** Maklumat sekolah Open Access dibaca daripada konfigurasi server; tiada input kod sekolah daripada pengguna. */
export async function getPublicSchoolInfo(): Promise<SchoolInfo> {
  const data = await gasCall<SchoolInfo>("getPublicSchool", {});
  if (!data || typeof data.school_name !== "string" || typeof data.school_code !== "string") {
    throw new Error("Maklumat sekolah daripada pelayan tidak sah.");
  }
  return data;
}
