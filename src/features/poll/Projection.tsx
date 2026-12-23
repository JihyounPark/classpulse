import { GroupResults } from "./GroupResults";
import type { Display } from "./ResponseViews";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../components/ui/button";
import { Results } from "./Results";
import { clock, type Host } from "./usePoll";

export function Projection({
  poll: current,
  display: liveDisplay,
  review,
  displays,
  left,
  en,
  retry,
  busy,
}: {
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
  const popup = useRef<Window | null>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [shown, show] = useState<string>();
  const [key, setKey] = useState<string>();
  const [blocked, block] = useState(false);
  const selected = review?.find((item) => item.id === shown);
  const poll = selected ?? current;
  const display = selected
    ? (displays[selected.question] ?? { pie: false, raw: false, hidden: [] })
    : liveDisplay;
  const closed = poll.remaining === 0;
  const stats = closed && shown === poll.id;
  useEffect(
    () => () => {
      popup.current?.close();
    },
    [],
  );
  function open(results: boolean, item = poll) {
    let w = popup.current;
    if (!w || w.closed) {
      w = window.open("", "_blank", "width=1200,height=800");
      if (!w) {
        block(true);
        return;
      }
      block(false);
      popup.current = w;
      const doc = w.document;
      doc.title = "ClassPulse · " + t("강의실 스크린", "Classroom");
      doc.documentElement.lang = en ? "en" : "ko";
      doc.documentElement.className = document.documentElement.className;
      document
        .querySelectorAll("link[rel=stylesheet],link[rel=icon],style")
        .forEach((el) => doc.head.append(el.cloneNode(true)));
      const container = doc.createElement("div");
      doc.body.append(container);
      setTarget(container);
      w.addEventListener("pagehide", () => {
        if (popup.current === w) {
          popup.current = null;
          setTarget(null);
        }
      });
    }
    w.scrollTo(0, 0);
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
        <GroupResults
          polls={review}
          en={en}
          displays={displays}
          selected={target ? selected?.id : undefined}
          choose={(item) => open(true, item)}
        />
      ) : (
        <Button variant="outline" onClick={() => open(false)}>
          {t("강의실 스크린 · 문제 보기", "Classroom · Show question")}
        </Button>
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
          <main className="mx-auto max-w-6xl p-8 text-2xl">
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
