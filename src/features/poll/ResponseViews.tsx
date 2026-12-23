import { Button } from "../../components/ui/button";
import type { Host } from "./usePoll";

export type Display = { pie: boolean; raw: boolean; hidden: string[] };
const token = /([\p{L}\p{M}\p{N}_]+|\p{Extended_Pictographic})/gu;
const normalize = (s: string) => s.normalize("NFKC").toLowerCase();
export function words(text: string, hidden: string[]) {
  return text.split(token).map((part, i) => {
    const word = i % 2 ? normalize(part) : "";
    return word && hidden.some((h) => word.includes(h))
      ? { part: "•••", word: "" }
      : { part, word };
  });
}
export function Responses({
  responses,
  display,
  change,
  en,
}: {
  responses: string[];
  display: Display;
  change?: (d: Display) => void;
  en: boolean;
}) {
  const lines = responses.map((r) => words(r, display.hidden));
  const counts = new Map<string, number>();
  for (const line of lines)
    for (const { word } of line)
      if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  function render(part: string, word: string) {
    return change && word ? (
      <button
        type="button"
        className="max-w-full [overflow-wrap:anywhere] cursor-pointer hover:line-through hover:text-red-500"
        title={en ? "Hide word" : "단어 숨기기"}
        onClick={() =>
          change({ ...display, hidden: [...display.hidden, word] })
        }
      >
        {part}
      </button>
    ) : (
      part
    );
  }
  if (display.raw && lines.length)
    return (
      <ol className="grid gap-2">
        {lines.map((line, i) => (
          <li
            key={i}
            className="whitespace-pre-wrap rounded-xl bg-blue-500/10 p-4 [overflow-wrap:anywhere]"
          >
            {line.map(({ part, word }, j) => (
              <span key={j}>{render(part, word)}</span>
            ))}
          </li>
        ))}
      </ol>
    );
  if (!ranked.length)
    return <p>{en ? "Nothing to display" : "표시할 단어가 없습니다."}</p>;
  return (
    <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2 p-4">
      {ranked.slice(0, 100).map(([word, n], i) => (
        <span
          className="max-w-full font-bold [overflow-wrap:anywhere]"
          key={word}
          style={{
            fontSize: 1 + 1.8 * Math.sqrt(n / ranked[0][1]) + "em",
            color: ["#4982db", "#10988b", "#a372d4", "#d57821"][i % 4],
          }}
        >
          {render(word, word)}
          <sup className="text-xs ml-1">{n}</sup>
        </span>
      ))}
    </div>
  );
}
export function Controls({
  display,
  change,
  en,
  text,
}: {
  display: Display;
  change: (d: Display) => void;
  en: boolean;
  text: boolean;
}) {
  const labels = text
    ? en
      ? ["Word cloud", "Original responses"]
      : ["워드 클라우드", "원문 보기"]
    : en
      ? ["Bars", "Pie chart"]
      : ["막대그래프", "파이차트"];
  return (
    <div className="flex flex-wrap gap-2">
      {labels.map((label, i) => {
        const active = (text ? display.raw : display.pie) === !!i;
        return (
          <Button
            key={label}
            aria-pressed={active}
            variant={active ? "default" : "outline"}
            onClick={() => change({ ...display, [text ? "raw" : "pie"]: !!i })}
          >
            {label}
          </Button>
        );
      })}
      {text && (
        <>
          <p className="w-full text-sm">
            {en
              ? "Click a word to mask it in both views before sharing. Cloud shows the top 100."
              : "공개 전 단어를 클릭하면 두 화면 모두에서 가려집니다. 클라우드는 상위 100개 단어를 표시합니다."}
          </p>
          {!!display.hidden.length && (
            <Button
              variant="outline"
              onClick={() =>
                change({ ...display, hidden: display.hidden.slice(0, -1) })
              }
            >
              {en ? "Undo hide" : "숨기기 취소"} ({display.hidden.length})
            </Button>
          )}
        </>
      )}
    </div>
  );
}
export function Pie({
  round,
  en,
}: {
  round: Pick<Host, "counts" | "participants" | "options"> & { total: number };
  en: boolean;
}) {
  const base = Math.max(round.total, round.participants ?? 0);
  const slices = [
    ...round.options.map((o, i) => ({
      label: i + 1 + ". " + o,
      count: round.counts[i] ?? 0,
      color: "hsl(" + i * 137.5 + " 66% 48%)",
    })),
    {
      label: en ? "No response" : "미응답",
      count: base - round.total,
      color: "#94a3b8",
    },
  ];
  let end = 0;
  const stops = slices.map(({ color, count }) => {
    const start = end;
    end += (100 * count) / (base || 1);
    return color + " " + start + "% " + end + "%";
  });
  return (
    <div className="flex flex-wrap items-center gap-5 my-4">
      <div
        aria-hidden
        className="size-44 rounded-full"
        style={{
          background: base
            ? "conic-gradient(" + stops.join(",") + ")"
            : "#94a3b8",
        }}
      />
      <ul>
        {slices.map(({ label, color, count }) => (
          <li key={label}>
            <span
              className="inline-block size-3 rounded-full mr-2"
              style={{ background: color }}
            />
            {label} · <b>{count}</b> (
            {base ? Math.round((count / base) * 1000) / 10 + "%" : "—"})
          </li>
        ))}
      </ul>
    </div>
  );
}
