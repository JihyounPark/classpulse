import { useClassroom } from "./useClassroom";
import { simulateRound, classSize } from "./simulation";
import type { Display } from "./ResponseViews";
import { Results } from "./Results";
import { Projection } from "./Projection";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, ChartColumn } from "lucide-react";
import { Invitation } from "./Invitation";
import { RunOrder } from "./RunOrder";
import { Button } from "../../components/ui/button";
import { client, type Question } from "../teacher/questionStore";
import { clock, usePoll, type Host } from "./usePoll";

export function HostPoll({
  q,
  group,
  questions,
  en,
  back,
  menu,
}: {
  q: Question;
  questions: Question[];
  group: { id: string; name: string; question_ids: string[] } | null;
  en: boolean;
  back: () => void;
  menu: () => void;
}) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const screen = useClassroom(en);
  const [title, setTitle] = useState("");
  const roomKey = (id: string) => "classpulse:group-room:" + id;
  const [savedRoom] = useState(() =>
    group ? sessionStorage.getItem(roomKey(group.id)) : null,
  );
  const [simulation, setSimulation] = useState<Host | null>(null);
  const sample = useRef<ReturnType<typeof simulateRound> | null>(null);
  const {
    state: live,
    busy,
    failed,
    ready,
    left: liveLeft,
    send: sendLive,
    refresh,
  } = usePoll<Host>(
    client,
    { question: group?.id ?? q.id, action: "resume", room: savedRoom },
    false,
    !!group,
    !!simulation,
  );
  const room = simulation ?? live;
  const left = simulation ? Math.ceil(simulation.remaining) : liveLeft;
  const p = room?.prepared ? null : room;
  const [displays, setDisplays] = useState<Record<string, Display>>({});
  const display = displays[p?.question ?? ""] ?? {
    pie: false,
    raw: false,
    hidden: [],
  };
  const snapshots = useRef(new Map<number, Host>());
  const [simulationReview, setSimulationReview] = useState<Host[]>();
  const review = simulation ? simulationReview : live?.review;
  useEffect(() => {
    if (p?.simulated && p.position) snapshots.current.set(p.position, p);
    if (p?.session && p.group_id && !p.simulated)
      sessionStorage.setItem(roomKey(p.group_id), p.session);
  }, [p]);
  async function complete(last: Host) {
    if (simulation) {
      snapshots.current.set(last.position!, last);
      setSimulationReview(
        [...snapshots.current.values()].sort(
          (a, b) => a.position! - b.position!,
        ),
      );
    } else if (
      !(await sendLive({
        action: "review",
        question: last.group_id,
        grouped: true,
        poll: last.id,
      }))
    )
      return;
    window.scrollTo(0, 0);
  }
  const [automatic, setAutomatic] = useState(!!group);
  const [items, update] = useState(() => {
    const byId = new Map(questions.map((item) => [item.id, item]));
    return (group?.question_ids ?? [q.id]).flatMap((id) => {
      const question = byId.get(id);
      return question ? [{ question, included: true }] : [];
    });
  });
  const chosen = items
    .filter((item) => item.included)
    .map((item) => (!group && live?.copy ? live.copy : item.question));
  const first = chosen[0];
  const [previewId, setPreviewId] = useState<string>();
  const preview =
    items.find((item) => item.question.id === previewId)?.question ?? first;
  const missing = group && items.length !== group.question_ids.length;
  const [seconds, duration] = useState("60");
  const [changes, allow] = useState(true);
  const [view, setView] = useState<{ id?: string; stats: boolean }>({
    stats: false,
  });
  const stats = view.id === p?.id ? view.stats : !!p;
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (p?.id && window.matchMedia("(max-width: 767px)").matches)
      panel.current?.scrollIntoView({ block: "start" });
  }, [p?.id]);

  const [resume, confirmResume] = useState(false);
  const closed = p?.remaining === 0;
  const active = p && !closed;
  const total = Object.values(p?.counts ?? {}).reduce((a, b) => a + b, 0);
  const n = Number(seconds);
  const valid = Number.isInteger(n) && n >= 1 && n <= 86400;
  const canStart = ready && !failed && !busy && valid && !!first && !missing;
  function simulate(index = 0, previous?: Host, auto = automatic) {
    const read = simulateRound(
      chosen,
      group?.id,
      n,
      changes,
      auto,
      index,
      previous,
    );
    if (!index && !previous) snapshots.current.clear();
    sample.current = read;
    setSimulation(read(performance.now()));
  }
  function stopSimulation() {
    sample.current = null;
    screen.close();
    setSimulation(null);
    setView({ stats: false });
  }
  const running = !!simulation && simulation.remaining > 0;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const current = sample.current?.(performance.now());
      if (!current) return;
      if (
        !current.remaining &&
        current.automatic &&
        current.position !== undefined &&
        current.position < chosen.length
      ) {
        snapshots.current.set(current.position, current);
        simulate(current.position);
      } else setSimulation(current);
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, simulation?.id]);
  async function send(body: Record<string, unknown>) {
    if (!simulation) {
      const ok = await sendLive(body);
      if (ok && body.action === "finish" && p?.group_id)
        sessionStorage.removeItem(roomKey(p.group_id));
      return ok;
    }
    const index = (simulation.position ?? 1) - 1;
    switch (body.action) {
      case "close": {
        const current = sample.current?.(performance.now()) ?? simulation;
        const final = { ...current, remaining: 0, automatic: false };
        sample.current = null;
        setSimulation(final);
        break;
      }
      case "retry":
        simulate(index, simulation, false);
        break;
      case "next":
        simulate(index + 1, undefined, false);
        break;
      case "finish":
        stopSimulation();
        break;
    }
    return true;
  }
  function start() {
    if (!canStart) return;
    screen.open();
    void send({
      room_title: title.trim(),
      action: "start",
      seconds: n,
      changes,
      automatic,
      selected: chosen.map((item) => item.id),
    });
  }
  const other =
    p && (group ? p.group_id !== group.id : p.question !== q.id) && !resume;
  const hasNext = !!p?.session && (p.position ?? 0) < (p.size ?? 0);
  async function leave(destination: () => void) {
    if (
      !review &&
      !simulation &&
      p &&
      closed &&
      !hasNext &&
      !p.finished &&
      !p.blocked
    ) {
      if (!(await send({ action: "finish", poll: p.id }))) return;
    }
    if (!simulation && p?.group_id && (review || (closed && !hasNext)))
      sessionStorage.removeItem(roomKey(p.group_id));
    destination();
  }
  const progress = group && (
    <strong className="accent">
      {p?.group_name ?? group.name} · {p?.position ?? (first ? 1 : 0)} /{" "}
      {p?.size ?? chosen.length}
    </strong>
  );
  return (
    <div className="questions">
      <div className="flex justify-between mb-4">
        <Button disabled={busy} variant="outline" onClick={() => leave(back)}>
          <ArrowLeft />
          {t("문제 목록", "Questions")}
        </Button>
        <Button disabled={busy} variant="ghost" onClick={() => leave(menu)}>
          {t("메뉴", "Menu")}
        </Button>
      </div>
      {failed && (
        <div role="alert" className="panel mb-4">
          {t(
            "서버 확인 실패 · 투표 상태를 다시 확인하세요.",
            "Server unavailable. Check the poll status.",
          )}{" "}
          <Button variant="outline" onClick={refresh}>
            {t("다시 확인", "Retry")}
          </Button>
        </div>
      )}
      {!review && (p?.blocked || p?.finished) ? (
        <section className="panel">
          <h1>
            {p.blocked
              ? t(
                  "다른 투표가 진행 중입니다. 먼저 해당 문제를 마감하세요.",
                  "Close the other live poll first.",
                )
              : t("그룹 투표가 종료되었습니다.", "Group ended.")}
          </h1>
          <Button onClick={() => leave(back)}>
            {t("목록으로", "Back to list")}
          </Button>
        </section>
      ) : other && !review ? (
        <section className="panel">
          <h1>{t("다른 문제가 진행 중입니다.", "Another poll is running.")}</h1>
          <Button className="mt-4" onClick={() => confirmResume(true)}>
            {t("진행 중인 투표 열기", "Resume live poll")}
          </Button>
        </section>
      ) : (
        <div
          className={
            review
              ? ""
              : "grid gap-5 md:grid-cols-[minmax(270px,32%)_1fr] items-start"
          }
        >
          <aside
            className={
              review ? "panel grid gap-4" : "panel poll-settings grid gap-2"
            }
          >
            {!review && (
              <>
                {progress}
                {p && <strong>{p.title ?? title}</strong>}
                {simulation && (
                  <div className="grid gap-2 rounded-xl bg-blue-500/10 p-3">
                    <strong className="accent">
                      {t(
                        "시뮬레이션 · 가상 학생 " + classSize + "명",
                        "Simulation · " + classSize + " virtual students",
                      )}
                    </strong>
                    <span className="text-sm">
                      {t(
                        "실제 투표에는 저장되지 않습니다.",
                        "No live votes are recorded.",
                      )}
                    </span>
                    <Button variant="outline" onClick={stopSimulation}>
                      {t("시뮬레이션 종료", "End simulation")}
                    </Button>
                  </div>
                )}
                {room?.room && room.code && (!p || active || hasNext) && (
                  <Invitation
                    locked={!!room.entry_closed}
                    busy={busy}
                    closeEntry={() =>
                      void send({ action: "close_entry", poll: p?.id })
                    }
                    screen={screen}
                    key={room.room}
                    participants={room.participants}
                    room={room.room}
                    code={room.code}
                    en={en}
                    start={p ? undefined : start}
                    canStart={canStart}
                    failed={failed}
                  />
                )}
                {missing && !p && (
                  <p role="alert">
                    {t(
                      "목록이 변경되었습니다. 메뉴에서 다시 열어 주세요.",
                      "Questions changed. Reopen from the menu.",
                    )}
                  </p>
                )}
                {p ? (
                  <div className="flex items-center justify-between rounded-xl bg-blue-500/10 px-3 py-2">
                    <strong>
                      {closed
                        ? t("투표 마감", "Closed")
                        : t("남은 시간", "Time left")}
                    </strong>
                    <b className="text-2xl tabular-nums">{clock(left)}</b>
                  </div>
                ) : (
                  <label>
                    {t("방 이름", "Room name")}
                    <input
                      maxLength={80}
                      value={title}
                      placeholder={
                        room?.title ?? group?.name ?? q.prompt.slice(0, 40)
                      }
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </label>
                )}
                {!p ? (
                  <>
                    <div className="flex items-end gap-2">
                      <label className="min-w-0 flex-1">
                        {t("문제당 시간(초)", "Seconds per question")}
                        <input
                          type="number"
                          min="1"
                          max="86400"
                          value={seconds}
                          disabled={busy}
                          onChange={(e) => duration(e.target.value)}
                        />
                      </label>
                      <div className="flex gap-2">
                        {[30, 60, 180].map((x) => (
                          <Button
                            key={x}
                            variant={n === x ? "default" : "outline"}
                            className="flex-1 px-2 text-sm"
                            disabled={busy}
                            onClick={() => duration(String(x))}
                          >
                            {x < 60 ? x + t("초", "s") : x / 60 + t("분", "m")}
                          </Button>
                        ))}
                      </div>
                    </div>
                    {!valid && (
                      <p role="alert">
                        {t(
                          "1~86400초 사이의 정수를 입력하세요.",
                          "Enter 1–86400 seconds.",
                        )}
                      </p>
                    )}
                    <label>
                      {t("응답 방식", "Response mode")}
                      <select
                        disabled={busy}
                        value={changes ? "edit" : "once"}
                        onChange={(e) => allow(e.target.value === "edit")}
                      >
                        <option value="once">
                          {t("한 번만 응답", "One response")}
                        </option>
                        <option value="edit">
                          {t(
                            "마감 전까지 변경 가능",
                            "Allow changes until close",
                          )}
                        </option>
                      </select>
                    </label>
                    {group && (
                      <label>
                        {t("문제 넘기기", "Advance questions")}
                        <select
                          disabled={busy}
                          value={automatic ? "auto" : "manual"}
                          onChange={(e) =>
                            setAutomatic(e.target.value === "auto")
                          }
                        >
                          <option value="manual">
                            {t("수동으로 넘기기", "Manual")}
                          </option>
                          <option value="auto">
                            {t("자동으로 넘기기", "Automatic")}
                          </option>
                        </select>
                      </label>
                    )}
                    <strong
                      className="accent text-center text-sm"
                      role="status"
                    >
                      {t("QR 참여자", "Joined")} {room?.participants ?? "—"}
                      {t("명", "")}
                    </strong>
                    <div className="grid grid-cols-[1.5fr_1fr] gap-2">
                      <Button
                        className="text-sm px-1"
                        variant="outline"
                        disabled={!canStart}
                        onClick={() => {
                          screen.open();
                          simulate();
                        }}
                      >
                        {t("시뮬레이션 시작하기", "Start simulation")}
                      </Button>
                      <Button
                        className="px-2"
                        disabled={!canStart}
                        onClick={start}
                      >
                        {t("시작하기", "Start")}
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <strong>
                      {total}
                      {t("명 응답", " responses")}
                    </strong>
                    <span>
                      {p.changes
                        ? t("마감 전까지 변경 가능", "Changes allowed")
                        : t("한 번만 응답", "One response")}
                    </span>
                    {p.session && (
                      <strong>
                        {p.automatic
                          ? t("자동 넘기기", "Automatic")
                          : t("수동 넘기기", "Manual")}
                      </strong>
                    )}
                  </>
                )}
              </>
            )}
            {p && (
              <Projection
                screen={screen}
                review={review}
                displays={displays}
                display={display}
                poll={p}
                left={left}
                en={en}
                busy={busy || failed}
                retry={() => {
                  setView({ stats: true });
                  void send({ action: "retry", poll: p.id });
                }}
              />
            )}
            {!review && (
              <>
                {active && (
                  <Button
                    disabled={!active || busy}
                    variant="outline"
                    onClick={() => send({ action: "close", poll: p?.id })}
                  >
                    {t("마감하기", "Close poll")}
                  </Button>
                )}
                {closed && hasNext ? (
                  <>
                    <Button
                      disabled={busy}
                      onClick={() => send({ action: "next", poll: p.id })}
                    >
                      {t("다음 문제 시작", "Start next question")}
                    </Button>
                    {!simulation && (
                      <p>
                        {t(
                          "학생들은 같은 링크에서 대기합니다. 30분 내에 다음 문제를 시작하세요.",
                          "Students stay on the same link. Start the next question within 30 minutes.",
                        )}
                      </p>
                    )}
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => send({ action: "finish", poll: p.id })}
                    >
                      {t("그룹 종료", "End group")}
                    </Button>
                  </>
                ) : (
                  closed && (
                    <Button
                      disabled={busy}
                      onClick={() => (p.session ? complete(p) : leave(back))}
                    >
                      {p.session
                        ? t("그룹 완료 · 결과 보기", "Group complete · Results")
                        : t("목록으로", "Back to list")}
                    </Button>
                  )
                )}
              </>
            )}
          </aside>
          {!review && (
            <section ref={panel} className="panel scroll-mt-3">
              {group && !p && (
                <fieldset disabled={busy} className="min-w-0">
                  <RunOrder
                    activeId={preview?.id}
                    preview={(id) => {
                      setPreviewId(id);
                      setView({ stats: false });
                    }}
                    items={items}
                    update={update}
                    en={en}
                  />
                </fieldset>
              )}
              {!first && !p ? (
                <p role="alert">
                  {t(
                    "문제를 한 개 이상 선택하세요.",
                    "Select at least one question.",
                  )}
                </p>
              ) : null}
              {(preview || p) && (
                <>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      aria-pressed={!stats}
                      variant={stats ? "outline" : "default"}
                      onClick={() => setView({ id: p?.id, stats: false })}
                    >
                      <Eye />
                      {t("미리보기", "Preview")}
                    </Button>
                    {p && (
                      <Button
                        aria-pressed={stats}
                        variant={stats ? "default" : "outline"}
                        onClick={() => setView({ id: p.id, stats: true })}
                      >
                        <ChartColumn />
                        {t("실시간 통계", "Live statistics")}
                      </Button>
                    )}
                  </div>
                  {stats && closed && <p>{t("최종 집계", "Final results")}</p>}
                  <h1 className="my-6 whitespace-pre-wrap">
                    {p?.prompt ?? preview?.prompt}
                  </h1>
                  {stats && p ? (
                    <Results
                      display={display}
                      change={(d) =>
                        setDisplays({ ...displays, [p.question]: d })
                      }
                      poll={p}
                      en={en}
                    />
                  ) : (
                    (p?.options ?? preview?.options ?? []).map((o, i) => (
                      <div
                        key={i}
                        className="mb-3 rounded-xl border border-[var(--line)] p-4 flex items-center gap-3"
                      >
                        <strong className="accent bg-blue-500/10 shrink-0 rounded-full size-8 grid place-items-center">
                          {i + 1}
                        </strong>
                        <span>{o}</span>
                        {(p ? p.correct : preview?.correct_index) === i && (
                          <strong className="ml-auto accent">
                            {t("정답 ✓", "Correct ✓")}
                          </strong>
                        )}
                      </div>
                    ))
                  )}
                </>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
