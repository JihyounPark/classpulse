import type { Host } from "./usePoll";
import { Pie, words, type Display } from "./ResponseViews";

export function GroupResults({
  pie,
  polls,
  selected,
  choose,
  displays,
  en,
}: {
  pie: boolean;
  polls: Host[];
  selected?: string;
  choose: (p: Host) => void;
  displays: Record<string, Display>;
  en: boolean;
}) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  return (
    <>
      <h1>
        {polls[0].simulated && t("시뮬레이션 · ", "Simulation · ")}
        {polls[0].group_name} {t("그룹 결과", "Group results")}
      </h1>
      <p>
        {t(
          "문제를 선택하면 강의실 스크린에 결과가 표시됩니다.",
          "Select a question to show its results in the classroom.",
        )}
      </p>
      {polls.length !== polls[0].size && (
        <p role="alert">
          {t(
            "이 화면에서 확인한 문제만 표시됩니다.",
            "Only questions seen in this session are available.",
          )}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {polls.map((p) => {
          const total = Object.values(p.counts).reduce((a, b) => a + b, 0);
          const active = selected === p.id;
          const hidden = displays[p.question]?.hidden ?? [];
          const freq = new Map<string, number>();
          for (const response of p.responses ?? [])
            for (const { word } of words(response, hidden))
              if (word) freq.set(word, (freq.get(word) ?? 0) + 1);
          return (
            <button
              key={p.id}
              type="button"
              disabled={!!p.skipped}
              aria-pressed={active}
              onClick={() => choose(p)}
              className="grid content-start gap-3 rounded-xl border border-[var(--line)] p-4 text-left hover:bg-blue-500/5 focus-visible:ring-2 aria-pressed:ring-2 ring-blue-500"
            >
              <span className="flex justify-between accent font-bold">
                <span>
                  Q{p.position} · {total}
                  {t("명 응답", " responses")}
                </span>
                {active && t("상영 중", "On screen")}
              </span>
              {p.skipped && (
                <span role="status">
                  {t(
                    "미출제 · 자동 진행 시간 경과",
                    "Skipped during automatic advance",
                  )}
                </span>
              )}
              <strong className="break-words">{p.prompt}</strong>
              {pie && p.options.length ? (
                <Pie round={{ ...p, total }} en={en} />
              ) : (
                p.options.map((option, i) => {
                  const count = p.counts[i] ?? 0;
                  return (
                    <span key={i} className="grid gap-1 text-sm">
                      <span className="flex justify-between gap-2">
                        <span className="break-words">{option}</span>
                        <b>{count}</b>
                      </span>
                      <span className="h-2 rounded bg-blue-500/10">
                        <span
                          className="block h-full rounded bg-blue-500"
                          style={{
                            width:
                              (p.participants
                                ? (100 * count) / p.participants
                                : 0) + "%",
                          }}
                        />
                      </span>
                    </span>
                  );
                })
              )}
              {!p.options.length && (
                <span className="break-words">
                  {Array.from(freq)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5)
                    .map(([word, n]) => word + " ×" + n)
                    .join(" · ")}
                </span>
              )}
              {!!p.history?.length && (
                <small>
                  {t("최근 회차 · 총 ", "Latest of ")}
                  {p.history.length + 1}
                  {t("회", " rounds")}
                </small>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
