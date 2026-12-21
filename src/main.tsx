import { Questions } from "./features/teacher/Questions";
import { Dashboard } from "./features/teacher/Dashboard";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Languages,
  Moon,
  Sun,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { messages } from "./i18n/messages";
import { Join } from "./features/student/Join";
import { Button } from "./components/ui/button";
import "./styles/main.css";
function preference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function App() {
  const [lang, setLang] = useState<"ko" | "en">(() =>
    preference("lang") === "en" ? "en" : "ko",
  );
  const [dark, setDark] = useState(() => preference("theme") === "dark");
  const [hash, setHash] = useState(location.hash);
  const t = messages[lang];
  const staff = hash === "#/teacher" || hash === "#/ta";
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("lang", lang);
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* Preferences stay in memory when storage is blocked. */
    }
  }, [lang, dark]);
  useEffect(() => {
    function navigate() {
      setHash(location.hash);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    document.querySelector("main")?.focus();
  }, [hash]);
  return (
    <>
      <header className="flex items-center justify-between px-[5%] py-5">
        <a
          href="#/"
          className="flex items-center gap-2 text-xl sm:text-2xl font-bold tracking-tight"
        >
          <Activity className="bg-blue-700 text-white rounded-xl p-1.5 size-9" />
          ClassPulse
        </a>
        <div className="flex items-center">
          <Button
            variant="ghost"
            className="px-2 text-sm"
            onClick={() => setLang(lang === "ko" ? "en" : "ko")}
          >
            <Languages />
            {t.language}
          </Button>
          <Button
            variant="ghost"
            className="px-3"
            aria-label={t.theme[Number(dark)]}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>
      <main tabIndex={-1} className={staff ? "workspace" : ""}>
        {hash !== "#/teacher" && (
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-blue-500/10 px-3 py-1.5 text-sm font-semibold accent">
            <span className="size-2 rounded-full bg-blue-500" />
            {t.demo}
          </div>
        )}
        {hash === "#/teacher" ? (
          <Questions en={lang === "en"} />
        ) : staff ? (
          <Dashboard key={hash} lang={lang} ta={hash === "#/ta"} />
        ) : hash === "#/join" ? (
          <>
            <h1>{t.room}</h1>
            <p>{t.roomHint}</p>
            <Button className="mt-6" onClick={() => (location.hash = "/")}>
              <ArrowLeft />
              {t.back}
            </Button>
          </>
        ) : (
          <>
            <Join t={t} />
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {["teacher", "ta"].map((role, i) => (
                <Button
                  key={role}
                  variant="outline"
                  className="text-sm px-3"
                  onClick={() => (location.hash = "/" + role)}
                >
                  {
                    (lang === "ko"
                      ? ["교수자 데모", "조교 데모"]
                      : ["Instructor demo", "TA demo"])[i]
                  }
                </Button>
              ))}
            </div>
          </>
        )}
      </main>
      {hash !== "#/teacher" && (
        <footer className="flex items-center justify-center gap-2 text-sm px-4 py-6">
          <ShieldCheck size={18} />
          {t.privacy}
        </footer>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
