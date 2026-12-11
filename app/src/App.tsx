import { Suspense, lazy, useEffect, useState } from "react";
import { ReportsProvider } from "./reports/ReportsContext";
import { AppShell } from "./nav/AppShell";
import { useRoute } from "./nav/route";
import { AkaunSekolahPage, LaporanAktivitiPage } from "./pages/Placeholders";
import { ReaderPage } from "./reader/ReaderPage";
import { getPublicSchoolInfo, type SchoolInfo } from "./services/gas/gasSchoolService";
import { isGasConfigured } from "./services/gas/gasClient";

const CariAktivitiPage = lazy(() => import("./cari/CariAktivitiPage"));

function OpenAccessApp() {
  const route = useRoute();
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [schoolState, setSchoolState] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  const [schoolNotice, setSchoolNotice] = useState("");

  useEffect(() => {
    let active = true;
    if (!isGasConfigured()) {
      setSchoolState("unavailable");
      setSchoolNotice("Sambungan Google Apps Script belum dikonfigurasi.");
      return () => { active = false; };
    }
    getPublicSchoolInfo().then((info) => {
      if (!active) return;
      setSchool(info);
      setSchoolState("ready");
      setSchoolNotice("");
    }).catch(() => {
      if (!active) return;
      setSchoolState("error");
      setSchoolNotice("Maklumat sekolah tidak dapat dimuatkan. Sila cuba lagi.");
    });
    return () => { active = false; };
  }, []);

  const retrySchool = () => {
    setSchoolState("loading");
    setSchoolNotice("");
    getPublicSchoolInfo().then((info) => {
      setSchool(info);
      setSchoolState("ready");
    }).catch(() => {
      setSchoolState("error");
      setSchoolNotice("Maklumat sekolah tidak dapat dimuatkan. Sila cuba lagi.");
    });
  };

  return (
    <ReportsProvider>
      <AppShell route={route} schoolName={school?.school_name ?? "PESALTA"}>
        {route.name === "cari" && (
          <Suspense fallback={<p className="page muted" role="status">Memuatkan…</p>}>
            <CariAktivitiPage activityId={route.activity} />
          </Suspense>
        )}
        {route.name === "laporan" && <LaporanAktivitiPage />}
        {route.name === "akaun" && (
          <AkaunSekolahPage school={school} state={schoolState} notice={schoolNotice} onRetry={retrySchool} />
        )}
        {(route.name === "home" || route.name === "modul" || route.name === "poster") && <ReaderPage route={route} />}
      </AppShell>
    </ReportsProvider>
  );
}

export default function App() {
  return <OpenAccessApp />;
}
