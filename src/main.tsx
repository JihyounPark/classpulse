import { Questions } from "./features/teacher/Questions";
import {
  client,
  loadQuestions,
  type Question,
} from "./features/teacher/questionStore";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, Languages, Moon, Sun } from "lucide-react";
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
  const en = lang === "en";
  const t = (ko: string, english: string) => (en ? english : ko);
  const [status, setStatus] = useState<
    "waiting" | "login" | "denied" | "failed" | "ready"
  >("waiting");
  const [items, setItems] = useState<Question[]>([]);
  const [signed, setSigned] = useState(false);
  const [retry, setRetry] = useState(0);
  const [authError, setAuthError] = useState(false);
  useEffect(() => {
    if (!client) return;
    let active = true;
    let currentUser: string | undefined;
    const db = client;
    async function refresh() {
      const { data, error } = await db.auth.getSession();
      if (!active) return;
      if (error) throw error;
      setSigned(!!data.session);
      currentUser = data.session?.user.id;
      if (!data.session) {
        setItems([]);
        setStatus("login");
        return;
      }
      const approval = await db
        .from("instructors")
        .select("user_id")
        .eq("user_id", data.session.user.id)
        .maybeSingle();
      if (!active) return;
      if (approval.error) throw approval.error;
      if (!approval.data) {
        setStatus("denied");
        return;
      }
      const rows = await loadQuestions();
      if (active) {
        setItems(rows);
        setStatus("ready");
      }
    }
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event, session) => {
      if (
        event === "SIGNED_IN" &&
        currentUser &&
        currentUser !== session?.user.id
      ) {
        active = false;
        setItems([]);
        setStatus("waiting");
        setRetry((n) => n + 1);
      }
      if (event === "SIGNED_OUT") {
        active = false;
        setSigned(false);
        setItems([]);
        setStatus("login");
      }
    });
    refresh().catch(() => {
      if (active) setStatus("failed");
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [retry]);
  async function logout() {
    if (!client) return;
    setAuthError(false);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      history.replaceState(null, "", location.pathname);
    } catch {
      setAuthError(true);
    }
  }
  async function login() {
    if (!client) return;
    setAuthError(false);
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + location.pathname },
      });
      if (error) throw error;
    } catch {
      setAuthError(true);
    }
  }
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
  return (
    <>
      <header className="flex items-center justify-between px-[5%] py-5">
        <a
          href="./"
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
            {en ? "한국어" : "English"}
          </Button>
          <Button
            variant="ghost"
            className="px-3"
            aria-label={
              dark
                ? t("라이트 모드", "Light mode")
                : t("다크 모드", "Dark mode")
            }
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>
      <main className={status === "ready" ? "workspace" : ""}>
        {authError && (
          <p role="alert">
            {t("인증 처리에 실패했습니다.", "Authentication failed.")}
          </p>
        )}
        {status === "ready" ? (
          <Questions en={en} initial={items} logout={logout} />
        ) : (
          <>
            <h1>{t("교수자 로그인", "Instructor sign-in")}</h1>
            {!client ? (
              <p role="status">
                {t(
                  "데이터베이스 연결 설정이 필요합니다. 아직 문제를 등록하거나 조회할 수 없습니다.",
                  "Database setup required. Creating and viewing questions is unavailable.",
                )}
              </p>
            ) : status === "waiting" ? (
              <p role="status">{t("연결 확인 중…", "Connecting…")}</p>
            ) : status === "login" ? (
              <Button className="mt-6 w-full" onClick={login}>
                {t("Google로 로그인", "Sign in with Google")}
              </Button>
            ) : status === "denied" ? (
              <p role="alert">
                {t(
                  "승인된 교수자만 접근할 수 있습니다.",
                  "Only approved instructors can access questions.",
                )}
              </p>
            ) : (
              <>
                <p role="alert">
                  {t(
                    "문제를 불러오지 못했습니다.",
                    "Could not load questions.",
                  )}
                </p>
                <Button
                  onClick={() => {
                    setStatus("waiting");
                    setRetry((r) => r + 1);
                  }}
                >
                  {t("다시 시도", "Retry")}
                </Button>
              </>
            )}
            {signed && (
              <Button variant="outline" className="mt-4" onClick={logout}>
                {t("로그아웃", "Log out")}
              </Button>
            )}
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
