import { useEffect, useState, useRef } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Poll = {
  position?: number;
  size?: number;
  waiting?: boolean;
  lobby?: boolean;
  entry_closed?: boolean;
  round?: string;
  remaining: number;
  prompt: string;
  options: string[];
  changes: boolean;
};
export type Host = Poll & {
  review?: Host[];
  skipped?: boolean;
  simulated?: boolean;
  title?: string;
  copy?: import("../teacher/questionStore").Question;
  participants?: number;
  correct?: number | null;
  responses?: string[];
  history?: {
    responses?: string[];
    participants: number;
    counts: Record<number, number>;
  }[];
  session?: string;
  automatic?: boolean;
  prepared?: boolean;
  room?: string;
  code?: string;
  group_id?: string;
  group_name?: string;
  blocked?: boolean;
  finished?: boolean;
  id: string;
  question: string;
  counts: Record<number, number>;
};
export type Ballot = Poll & { mine: number | null };

export function clock(seconds: number) {
  const fmt = (v: number) => String(v).padStart(2, "0");
  return fmt(Math.floor(seconds / 60)) + ":" + fmt(seconds % 60);
}

// Keep only the latest server response. A submission supersedes an in-flight read.
export function usePoll<T extends Poll>(
  client: SupabaseClient | null,
  args: Record<string, unknown>,
  student = false,
  grouped = false,
  paused = false,
) {
  const [state, setState] = useState<T | null>(null);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const room = useRef<string | undefined>(undefined);
  const round = useRef<string | undefined>(undefined);
  const generation = useRef(0);
  const timer = useRef<number>(0);
  async function request(body: Record<string, unknown> = {}, action = false) {
    const ticket = ++generation.current;
    window.clearTimeout(timer.current);
    if (action) setBusy(true);
    try {
      if (!client) throw Error();
      const roomStudent = student && location.hash.startsWith("#room/");
      const rpc = !student
        ? "manage_quiz"
        : roomStudent
          ? "room_ballot"
          : grouped
            ? "group_ballot"
            : "respond_poll";
      const { data, error } = await client
        .rpc(rpc, {
          ...args,
          ...body,
          ...(!student
            ? { grouped, room: room.current ?? args.room ?? null }
            : {}),
          ...(student && (grouped || roomStudent)
            ? { seen: body.seen ?? round.current ?? null }
            : {}),
        })
        .abortSignal(AbortSignal.timeout(10000));
      if (ticket !== generation.current) return;
      if (error || !data || (!data.idle && typeof data.remaining !== "number"))
        throw Error();
      setFailed(false);
      setReady(true);
      if (data.idle) {
        setState(null);
        return;
      }
      if (student && (grouped || roomStudent)) round.current = data.round;
      if (!student && data.room) room.current = data.room;
      const ms = data.remaining * 1000;
      setEnd(ms > 0 ? Date.now() + ms : 0);
      setLeft(Math.ceil(data.remaining));
      setState((prev) => (student ? { ...prev, ...data } : data));
      if (
        ms > 0 ||
        data.prepared ||
        data.waiting ||
        (data.automatic && data.position < data.size)
      ) {
        const next = student
          ? grouped || roomStudent
            ? {}
            : { brief: true }
          : { action: "status", poll: data.id };
        timer.current = window.setTimeout(
          () => request(next),
          data.waiting || data.prepared
            ? 1500
            : Math.min(student ? 3500 : 1000, ms + 40),
        );
      }
      return true;
    } catch {
      if (ticket !== generation.current) return;
      setFailed(true);
      // Retry reads only. Never repeat a vote, start or close operation.
      if (!action) timer.current = window.setTimeout(() => request(body), 3500);
    } finally {
      if (ticket === generation.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (paused) return;
    void request();
    return () => {
      generation.current++;
      window.clearTimeout(timer.current);
    };
  }, [paused]);
  useEffect(() => {
    if (end <= Date.now()) return;
    const id = window.setInterval(
      () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))),
      250,
    );
    return () => window.clearInterval(id);
  }, [end]);
  return {
    state,
    busy,
    failed,
    ready,
    left,
    send: (body: Record<string, unknown>) => request(body, true),
    refresh: () =>
      request(
        state && "id" in state && !student
          ? { action: "status", poll: state.id }
          : {},
      ),
  };
}
