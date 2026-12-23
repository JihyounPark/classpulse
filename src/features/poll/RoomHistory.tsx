import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { client } from "../teacher/questionStore";
import { Results } from "./Results";
import type { Display } from "./ResponseViews";
import type { Host } from "./usePoll";

type SavedRoom = { id: string; name: string; opened: string; size: number };
export function RoomHistory({ en, back }: { en: boolean; back: () => void }) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [rooms, setRooms] = useState<SavedRoom[]>([]);
  const [selected, select] = useState<SavedRoom>();
  const [polls, setPolls] = useState<Host[]>([]);
  const [views, setViews] = useState<Record<string, Display>>({});
  const [failed, fail] = useState(false);
  const [busy, wait] = useState(true);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    async function read() {
      wait(true);
      fail(false);
      setPolls([]);
      try {
        if (!client) throw Error();
        const { data, error } = await client
          .rpc(
            "manage_quiz",
            selected
              ? { action: "results", room: selected.id }
              : { action: "rooms" },
          )
          .abortSignal(
            AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
          );
        if (abort.signal.aborted) return;
        if (error || !Array.isArray(selected ? data?.review : data))
          throw Error();
        if (selected) setPolls(data.review);
        else setRooms(data);
      } catch {
        if (!abort.signal.aborted) fail(true);
      } finally {
        if (!abort.signal.aborted) wait(false);
      }
    }
    void read();
    return () => abort.abort();
  }, [selected, attempt]);
  return (
    <section className="questions panel grid gap-4">
      <div>
        <Button
          variant="outline"
          onClick={() => (selected ? select(undefined) : back())}
        >
          {selected ? t("방 목록", "Rooms") : t("문제 목록", "Questions")}
        </Button>
      </div>
      <h1>{selected?.name ?? t("지난 투표 결과", "Past results")}</h1>
      {busy ? (
        <p role="status">{t("불러오는 중…", "Loading…")}</p>
      ) : failed ? (
        <div role="alert">
          {t("결과를 불러오지 못했습니다.", "Could not load results.")}{" "}
          <Button onClick={() => retry(attempt + 1)}>
            {t("다시 시도", "Retry")}
          </Button>
        </div>
      ) : selected ? (
        polls.map((p) => (
          <article key={p.id} className="border-t border-[var(--line)] pt-4">
            <h2>
              {p.position}. {p.prompt}
            </h2>
            {p.skipped ? (
              t("미출제", "Skipped")
            ) : (
              <Results
                poll={p}
                en={en}
                display={views[p.id] ?? { pie: false, raw: false, hidden: [] }}
                change={(d) => setViews({ ...views, [p.id]: d })}
              />
            )}
          </article>
        ))
      ) : rooms.length ? (
        rooms.map((r) => (
          <button
            className="entry flex flex-wrap justify-between gap-2 border border-[var(--line)]"
            key={r.id}
            onClick={() => select(r)}
          >
            <strong className="accent">{r.name}</strong>{" "}
            <span>
              {new Date(r.opened).toLocaleString(en ? "en" : "ko-KR")} ·{" "}
              {r.size}
              {t("문항", " questions")}
            </span>
          </button>
        ))
      ) : (
        <p>{t("아직 마감된 투표가 없습니다.", "No closed polls yet.")}</p>
      )}
    </section>
  );
}
