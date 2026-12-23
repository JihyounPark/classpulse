import { Questions } from "./features/teacher/Questions";
import {
  client,
  loadQuestions,
  type Question,
} from "./features/teacher/questionStore";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, ArrowRight, Languages, Moon, Sun } from "lucide-react";
import { Button } from "./components/ui/button";
import "./styles/main.css";
function preference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function Workspace({ en, logout }: { en: boolean; logout: () => void }) {
  const [mode, setMode] = useState<"make" | "present" | null>(null);
  const [items, setItems] = useState<Question[] | null>(null);
  const [failed, setFailed] = useState(false);
  function menu() {
    setItems(null);
    setFailed(false);
    setMode(null);
  }
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) menu();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  useEffect(() => {
    if (!mode) return;
    let active = true;
    loadQuestions()
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch(() => {
        if (active) {
          setMode(null);
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [mode]);
  if (mode && items)
    return (
      <Questions
        en={en}
        initial={items}
        logout={logout}
        menu={menu}
        present={mode === "present"}
      />
    );
  return (
    <section className="panel max-w-xl mx-auto grid gap-4">
      <h1>{en ? "Instructor menu" : "교수자 메뉴"}</h1>
      {(["make", "present"] as const).map((target) => (
        <Button
          key={target}
          className="relative min-h-16 disabled:cursor-progress"
          disabled={mode !== null}
          aria-busy={mode === target}
          onClick={() => {
            setFailed(false);
            setMode(target);
          }}
        >
          {target === "make"
            ? en
              ? "Create questions"
              : "문제 만들기로 가기"
            : en
              ? "Present questions"
              : "문제 내기로 가기"}
          {mode === target && (
            <span
              aria-hidden="true"
              className="menu-spinner absolute right-3 size-4 rounded-full border-2 border-white border-t-transparent motion-safe:animate-spin"
            />
          )}
        </Button>
      ))}
      {failed && (
        <p role="alert">
          {en
            ? "Could not load questions. Select a menu option to retry."
            : "문제를 불러오지 못했습니다. 메뉴를 다시 선택해 주세요."}
        </p>
      )}
      <Button variant="ghost" onClick={logout}>
        {en ? "Log out" : "로그아웃"}
      </Button>
    </section>
  );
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
      if (active) setStatus("ready");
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

        setStatus("waiting");
        setRetry((n) => n + 1);
      }
      if (event === "SIGNED_OUT") {
        active = false;
        setSigned(false);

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
  const [busy, setBusy] = useState(false);
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (!client) return;
    setBusy(true);
    setAuthError(false);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(fields.get("email")).trim(),
        password: String(fields.get("password")),
      });
      if (error) throw error;
      setStatus("waiting");
      setRetry((n) => n + 1);
    } catch {
      setAuthError(true);
      const password = form.querySelector<HTMLInputElement>(
        "input[type=password]",
      );
      if (password) password.value = "";
    } finally {
      setBusy(false);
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
          <Activity className="bg-[#224F9E] text-white rounded-xl p-1.5 size-9" />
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
      {status !== "ready" && (
        <aside className="mx-auto flex flex-wrap items-center justify-center gap-x-2 px-3 text-sm">
          {t("학생이신가요?", "Here to participate?")}
          <a
            href="./student.html"
            className="accent inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4"
          >
            {t("학생 투표 화면으로 이동", "Go to student voting")}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </aside>
      )}
      <main className={status === "ready" ? "workspace" : ""}>
        {authError && (
          <p role="alert">
            {t("인증 처리에 실패했습니다.", "Authentication failed.")}
          </p>
        )}
        {status === "ready" ? (
          <Workspace en={en} logout={logout} />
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
              <form className="login mt-6 text-left" onSubmit={login}>
                <label>
                  {t("이메일", "Email")}
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                  />
                </label>
                <label>
                  {t("비밀번호", "Password")}
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
                <Button type="submit" className="mt-4 w-full" disabled={busy}>
                  {busy
                    ? t("로그인 중…", "Signing in…")
                    : t("로그인", "Sign in")}
                </Button>
              </form>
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
