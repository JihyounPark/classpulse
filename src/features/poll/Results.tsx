import { Controls, Responses, Pie, type Display } from "./ResponseViews";
import type { Host } from "./usePoll";

export function Results({
  poll,
  en,
  reveal = true,
  display,
  change,
}: {
  poll: Host;
  display: Display;
  change?: (d: Display) => void;
  en: boolean;
  reveal?: boolean;
}) {
  const rounds = [...(poll.history ?? []), poll].map((r) => ({
    ...r,
    total: Object.values(r.counts).reduce((a, b) => a + b, 0),
  }));
  const text = !poll.options.length;
  const answer = reveal ? poll.correct : null;
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const pct = (n: number, d?: number) =>
    d ? Math.round((n / d) * 1000) / 10 + "%" : "—";
  const label = (i: number) => (en ? "Round " + (i + 1) : i + 1 + "차");
  return (
    <div className="grid gap-4 tabular-nums">
      {change && (
        <Controls text={text} display={display} change={change} en={en} />
      )}
      <div className="flex flex-wrap gap-3">
        {rounds.map((r, i) => (
          <section
            key={i}
            className="grow min-w-0 w-full rounded-xl bg-blue-500/10 p-4"
          >
            <strong className="accent">{label(i)}</strong>
            <div>
              {poll.simulated
                ? t("응시자 / 가상 학생", "Responses / Virtual students")
                : t("응시자 / QR 참여자", "Responses / Joined")}{" "}
              <b>
                {r.total} / {r.participants ?? "—"}
              </b>
            </div>
            {text ? (
              <Responses
                en={en}
                display={display}
                change={change}
                responses={r.responses ?? []}
              />
            ) : (
              display.pie && (
                <Pie
                  round={{
                    ...r,
                    options: poll.options.map((o, k) =>
                      answer === k ? o + " · " + t("정답 ✓", "Correct ✓") : o,
                    ),
                  }}
                  en={en}
                />
              )
            )}
            {!text && reveal && (
              <div>
                {answer == null ? (
                  t("정답 미지정", "No answer key")
                ) : (
                  <>
                    {t("정답률", "Correct")}{" "}
                    <b>{pct(r.counts[answer] ?? 0, r.total)}</b> (
                    {r.counts[answer] ?? 0}/{r.total})
                  </>
                )}
              </div>
            )}
          </section>
        ))}
      </div>
      {!text && (
        <p className="text-sm">
          {t(
            poll.simulated
              ? "보기 비율은 전체 가상 학생 기준입니다."
              : "보기 비율은 전체 QR 참여자 기준입니다.",
            "Option percentages use all participants.",
          )}{" "}
          {reveal &&
            answer != null &&
            t(
              "정답률은 응시자 기준입니다.",
              "Accuracy uses submitted answers.",
            )}
        </p>
      )}
      {!display.pie &&
        poll.options.map((option, k) => (
          <section
            key={k}
            className="rounded-xl border border-[var(--line)] p-4"
          >
            <div
              style={{ gridRow: "1 / span " + rounds.length }}
              className="flex gap-3 items-center"
            >
              <b className="accent">{k + 1}</b>
              <span>{option}</span>
              {answer === k && (
                <b className="ml-auto shrink-0 text-emerald-700 dark:text-emerald-300">
                  {t("정답 ✓", "Correct ✓")}
                </b>
              )}
            </div>
            {rounds.map((r, i) => {
              const count = r.counts[k] ?? 0;
              return (
                <div key={i} className="mt-2 flex items-center gap-3">
                  <span>{label(i)}</span>
                  <div className="flex-1 rounded-full bg-blue-500/10 overflow-hidden">
                    <div
                      className="h-3 rounded-full"
                      style={{
                        width:
                          (r.participants
                            ? (count / r.participants) * 100
                            : 0) + "%",
                        background: [
                          "#3973d6",
                          "#0d9488",
                          "#a06bd9",
                          "#d97706",
                        ][i % 4],
                      }}
                    />
                  </div>
                  <strong>
                    {count}
                    {t("명", " votes")}
                  </strong>
                  <span className="min-w-14 text-right">
                    {pct(count, r.participants)}
                  </span>
                </div>
              );
            })}
          </section>
        ))}
    </div>
  );
}
