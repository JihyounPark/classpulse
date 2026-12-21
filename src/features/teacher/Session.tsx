import { useState, useEffect } from "react";
import { Timer, Users } from "lucide-react";
import { Button } from "../../components/ui/button";
import { demoCode } from "../../demo/join";
export function Session({
  en,
  questions,
  duration,
  end,
}: {
  en: boolean;
  questions: string[];
  duration: number;
  end: () => void;
}) {
  const t = (ko: string, english: string) => (en ? english : ko);
  const [index, setIndex] = useState(-1);
  const [round, setRound] = useState(1);
  const [seconds, setSeconds] = useState(duration);
  const [phase, setPhase] = useState<"open" | "paused" | "closed">("closed");
  const [ending, setEnding] = useState(false);
  useEffect(() => {
    if (phase !== "open") return;
    const id = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [phase]);
  useEffect(() => {
    if (seconds === 0) setPhase("closed");
  }, [seconds]);
  function open(next: number) {
    setRound(next === index ? round + 1 : 1);
    setIndex(next);
    setSeconds(duration);
    setPhase("open");
  }
  const closed = phase === "closed";
  return (
    <div className="grid md:grid-cols-[2fr_1fr] gap-5">
      <section className="panel">
        {index < 0 ? (
          <>
            <h2>{t("대기실", "Lobby")}</h2>
            <p>{t("데모 참여 코드", "Demo code")}</p>
            <strong className="text-4xl tracking-widest accent">
              {demoCode}
            </strong>
            <p className="mb-6">
              {t(
                "가상 참여자 12명 · 기기 간 연결 없음",
                "12 simulated participants · No device sync",
              )}
            </p>
            <Button onClick={() => open(0)}>
              {t("첫 문제 열기", "Open first question")}
            </Button>
          </>
        ) : (
          <>
            <p>
              Q{index + 1} / {questions.length} ·{" "}
              {t(round + "회차", "Round " + round)}
            </p>
            <h2>{questions[index]}</h2>
            <div className="row my-6">
              <Timer />
              <strong className="text-3xl tabular-nums">
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, "0")}
              </strong>
              <span role="status">
                {closed
                  ? t("마감", "Closed")
                  : phase === "paused"
                    ? t("일시 정지", "Paused")
                    : t("수집 중", "Collecting")}
              </span>
            </div>
            <div className="row">
              {closed ? (
                <>
                  <Button onClick={() => open(index)}>
                    {t("재응답", "New round")}
                  </Button>
                  {index + 1 < questions.length && (
                    <Button variant="outline" onClick={() => open(index + 1)}>
                      {t("다음 문제", "Next question")}
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() =>
                      setPhase(phase === "open" ? "paused" : "open")
                    }
                  >
                    {phase === "open"
                      ? t("정지", "Pause")
                      : t("계속", "Resume")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setSeconds((s) => s + 30)}
                  >
                    {t("+30초", "+30s")}
                  </Button>
                  <Button onClick={() => setPhase("closed")}>
                    {t("마감", "Close")}
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </section>
      <aside className="panel">
        <h2 className="row">
          <Users />
          {t("가상 참여 현황", "Sample participation")}
        </h2>
        {index >= 0 && (
          <>
            <p>{t("응답", "Responses")} 9 / 12</p>
            <progress className="w-full accent-blue-700" value={9} max={12} />
            <details>
              <summary className="py-3 cursor-pointer">
                {t("미응답 3명", "3 awaiting response")}
              </summary>
              Demo 10 · Demo 11 · Demo 12
            </details>
          </>
        )}
        {ending ? (
          <div className="row mt-4">
            <Button onClick={end}>{t("종료 확인", "Confirm end")}</Button>
            <Button variant="outline" onClick={() => setEnding(false)}>
              {t("취소", "Cancel")}
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => setEnding(true)}
          >
            {t("수업 종료", "End class")}
          </Button>
        )}
      </aside>
    </div>
  );
}
