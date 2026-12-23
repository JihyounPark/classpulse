import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Activity } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { Button } from "./components/ui/button";
import { usePoll, clock, type Ballot } from "./features/poll/usePoll";
import "./styles/main.css";

// Student requests must never read or refresh an instructor session, including
// when both entry points are hosted on the same origin.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) &&
  key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;

function Vote({
  poll,
  participant,
  en,
}: {
  poll: string;
  participant: string;
  en: boolean;
}) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const { state, busy, left, send, failed, refresh } = usePoll<Ballot>(
    client,
    { poll, participant },
    true,
    location.hash.startsWith("#group/"),
  );
  const done = state?.remaining === 0 && !state.waiting;
  useEffect(() => {
    if (done) localStorage.removeItem("cp-vote-" + poll);
  }, [done, poll]);
  const locked = state && state.mine != null && !state.changes;
  return (
    <>
      {failed && (
        <div role="alert">
          {t("전송 상태를 확인하지 못했습니다.", "Could not confirm status.")}{" "}
          <Button variant="outline" onClick={refresh}>
            {t("다시 확인", "Refresh")}
          </Button>
        </div>
      )}
      {state?.entry_closed ? (
        <h1>{t("신규 입장이 마감되었습니다.", "Entry is closed.")}</h1>
      ) : state?.waiting ? (
        <h1>
          {state.lobby
            ? t(
                "입장 완료 · 시작을 기다려 주세요.",
                "Joined · Waiting for the instructor.",
              )
            : t("다음 문제를 기다려 주세요.", "Waiting for the next question.")}
        </h1>
      ) : done ? (
        <h1>
          {t(
            "투표가 마감되었거나 링크가 만료되었습니다.",
            "Poll closed or link expired.",
          )}
        </h1>
      ) : state ? (
        <>
          {state.position && (
            <p>
              {t("문제 ", "Question ")}
              {state.position} / {state.size}
            </p>
          )}
          <div className="flex gap-3 items-center justify-between">
            <strong className="accent text-3xl tabular-nums">
              {clock(left)}
            </strong>
            <span>
              {state.changes
                ? t("마감 전 변경 가능", "Changes allowed")
                : t("한 번만 응답", "One response")}
            </span>
          </div>
          <h1 className="my-6 whitespace-pre-wrap">{state.prompt}</h1>
          <p role="status" className="mb-3">
            {busy
              ? t("전송 중…", "Sending…")
              : failed
                ? t("응답 확인 필요", "Check your response")
                : !state.options.length
                  ? state.mine == null
                    ? t(
                        "개인정보를 입력하지 마세요. 답변이 화면에 공개될 수 있습니다.",
                        "Avoid personal information. Responses may be projected.",
                      )
                    : t("답변 제출 완료", "Response submitted")
                  : state.mine == null
                    ? t(
                        "보기를 누르면 바로 전송됩니다.",
                        "Tap an option to send immediately.",
                      )
                    : t(
                        state.mine + 1 + "번 응답 완료",
                        "Option " + (state.mine + 1) + " submitted",
                      )}
          </p>
          {!state.options.length && (
            <form
              key={state.round}
              onSubmit={(e) => {
                e.preventDefault();
                const reply = String(
                  new FormData(e.currentTarget).get("reply") ?? "",
                );
                if (reply.trim() && !locked && !busy && !failed && left > 0)
                  void send({ reply, seen: state.round });
              }}
            >
              <fieldset disabled={!!locked || busy || left === 0 || failed}>
                <textarea
                  name="reply"
                  className="w-full mb-2"
                  rows={5}
                  required
                  maxLength={500}
                  aria-label={t("주관식 답변", "Response")}
                  placeholder={t(
                    "답변을 입력하세요 (최대 500자)",
                    "Your answer (500 characters)",
                  )}
                />
                <Button type="submit">
                  {state.mine == null
                    ? t("답변 제출", "Submit")
                    : t("답변 변경", "Update")}
                </Button>
              </fieldset>
            </form>
          )}
          {state.options.map((o, i) => (
            <Button
              key={i}
              className="mb-3 w-full justify-start text-left p-4 whitespace-pre-wrap"
              disabled={!!locked || busy || left === 0 || failed}
              aria-pressed={state.mine === i}
              variant={state.mine === i ? "default" : "outline"}
              onClick={() =>
                send({
                  selection: i,
                  ...(state.round ? { seen: state.round } : {}),
                })
              }
            >
              <strong className="shrink-0">{i + 1}</strong>
              <span>{o}</span>
              {state.mine === i && <span className="ml-auto">✓</span>}
            </Button>
          ))}
        </>
      ) : (
        !failed && <p>{t("투표 확인 중…", "Loading poll…")}</p>
      )}
    </>
  );
}
function EnterCode({ en }: { en: boolean }) {
  const [value, set] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, error] = useState(false);
  const code = value.toUpperCase().replace(/[ -]/g, "");
  const valid = /^(?:[0-9]{6}|[A-F0-9]{10})$/.test(code);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!client || busy || !valid) return;
        setBusy(true);
        try {
          const { data, error: err } = await client
            .rpc("join_room", { code })
            .abortSignal(AbortSignal.timeout(10000));
          if (err || !data) throw Error();
          location.hash = "room/" + data;
        } catch {
          error(true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {en ? "Participation code" : "참여코드"}
        <input
          autoComplete="off"
          inputMode="numeric"
          maxLength={14}
          value={value}
          placeholder="123 456"
          onChange={(e) => {
            set(e.target.value);
            error(false);
          }}
        />
      </label>
      {failed && (
        <p role="alert">
          {en
            ? "Could not join. Check your code and connection. Entry may be closed."
            : "입장하지 못했습니다. 코드와 연결을 확인해 주세요. 입장이 마감됐을 수도 있습니다."}
        </p>
      )}
      <Button type="submit" className="w-full mt-3" disabled={busy || !valid}>
        {en ? "Join" : "참여하기"}
      </Button>
    </form>
  );
}
function Student() {
  const [en, language] = useState(navigator.language.startsWith("en"));
  const [dark, theme] = useState(
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const poll = location.hash.replace(/^#((group|room)\/)?/, "");
  const [participant] = useState(() => {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(poll)) return "";
    try {
      const key = "cp-vote-" + poll;
      const token = localStorage.getItem(key) ?? crypto.randomUUID();
      localStorage.setItem(key, token);
      return token;
    } catch {
      return "";
    }
  });
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "ko";
    document.documentElement.classList.toggle("dark", dark);
  }, [en, dark]);
  return (
    <main className="questions my-8">
      <header className="mb-6 flex flex-wrap items-center gap-2">
        <Activity className="bg-[#224F9E] text-white rounded-xl p-1.5 size-9" />
        <strong>ClassPulse</strong>
        <Button
          className="ml-auto px-1"
          variant="ghost"
          onClick={() => language(!en)}
        >
          {en ? "한국어" : "EN"}
        </Button>
        <Button
          aria-label={en ? "Switch theme" : "테마 변경"}
          className="px-1"
          variant="ghost"
          onClick={() => theme(!dark)}
        >
          {dark ? "☀" : "☾"}
        </Button>
      </header>
      {participant ? (
        <Vote poll={poll} participant={participant} en={en} />
      ) : !location.hash ? (
        <EnterCode en={en} />
      ) : (
        <p>
          {en
            ? "Open your instructor’s link with browser storage enabled."
            : "브라우저 저장소를 허용하고 교수자가 공유한 참여 링크로 접속하세요."}
        </p>
      )}
      <footer className="text-sm">
        {en
          ? "This browser uses a random ID per poll to save your choice. No name required."
          : "응답 확인을 위해 이 브라우저에 투표별 무작위 ID를 저장합니다. 이름은 받지 않습니다."}
      </footer>
    </main>
  );
}
window.addEventListener("hashchange", () => location.reload());
createRoot(document.getElementById("root")!).render(<Student />);
