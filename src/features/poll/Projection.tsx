import { GroupResults } from "./GroupResults";
import type { Display } from "./ResponseViews";
import type { useClassroom } from "./useClassroom";
import { Controls } from "./ResponseViews";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../components/ui/button";
import { Results } from "./Results";
import { clock, type Host } from "./usePoll";

export function Projection({
  screen,
  poll: current,
  display: liveDisplay,
  review,
  displays,
  left,
  en,
  retry,
  busy,
}: {
  screen: ReturnType<typeof useClassroom>;
  poll: Host;
  review?: Host[];
  displays: Record<string, Display>;
  display: Display;
  left: number;
  en: boolean;
  retry: () => void;
  busy: boolean;
}) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const { target, blocked } = screen;
  const [chart, setChart] = useState(false);
  const [shown, show] = useState<string>();
  const [key, setKey] = useState<string>();
  const selected = review?.find((item) => item.id === shown);
  const poll = selected ?? current;
  const display = selected
    ? {
        ...(displays[selected.question] ?? { raw: false, hidden: [] }),
        pie: chart,
      }
    : liveDisplay;
  const closed = poll.remaining === 0;
  const stats = closed && shown === poll.id;
  function open(results: boolean, item = poll) {
    screen.open();
    show(results ? item.id : undefined);
    setKey(undefined);
  }
  return (
    <>
      {!review && closed && (
        <Button disabled={busy} onClick={retry}>
          {t("재응시", "Retry question")}
        </Button>
      )}
      {!review && closed && (
        <Button variant="outline" onClick={() => open(true)}>
          {t("통계 보여주기", "Show statistics")}
        </Button>
      )}
      {target && stats && poll.correct != null && (
        <Button
          variant="outline"
          onClick={() => setKey(key === poll.id ? undefined : poll.id)}
        >
          {key === poll.id
            ? t("정답 숨기기", "Hide answer")
            : t("정답 공개", "Reveal answer")}
        </Button>
      )}
      {review ? (
        <>
          {review.some((r) => r.options.length > 0) && (
            <Controls
              en={en}
              text={false}
              display={{ pie: chart, raw: false, hidden: [] }}
              change={(d) => setChart(d.pie)}
            />
          )}
          <GroupResults
            pie={chart}
            polls={review}
            en={en}
            displays={displays}
            selected={target ? selected?.id : undefined}
            choose={(item) => open(true, item)}
          />
        </>
      ) : (
        !target && (
          <Button variant="outline" onClick={() => open(false)}>
            {t("강의실 스크린 다시 열기", "Reopen classroom")}
          </Button>
        )
      )}
      {blocked && (
        <p role="alert">
          {t(
            "팝업을 허용한 뒤 다시 눌러 주세요.",
            "Allow pop-ups and try again.",
          )}
        </p>
      )}
      {target &&
        (!review || selected) &&
        createPortal(
          <main key={poll.id} className="projector">
            <div className="flex justify-between accent font-bold">
              <span>
                ClassPulse ·{" "}
                {poll.simulated && t("시뮬레이션 · ", "Simulation · ")}
                {poll.position} / {poll.size}
              </span>
              <span>{closed ? t("마감", "Closed") : clock(left)}</span>
            </div>
            <h1 className="my-6 whitespace-pre-wrap text-4xl font-bold">
              {poll.prompt}
            </h1>
            {stats ? (
              <Results
                display={display}
                poll={poll}
                en={en}
                reveal={key === poll.id}
              />
            ) : (
              poll.options.map((o, i) => (
                <div key={i} className="mb-4 bg-blue-500/10 p-5 rounded-xl">
                  <b className="accent mr-4">{i + 1}</b>
                  {o}
                </div>
              ))
            )}
          </main>,
          target,
        )}
    </>
  );
}
