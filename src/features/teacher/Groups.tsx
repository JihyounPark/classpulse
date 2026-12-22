import { useEffect, useRef, useState } from "react";
import { Layers, Plus, ChevronDown, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { client, type Question } from "./questionStore";

export type Group = { id: string; name: string; question_ids: string[] };
const fields = "id,name,question_ids";
async function loadGroups() {
  if (!client) throw Error();
  const all: Group[] = [];
  for (;;) {
    const { data, error } = await client
      .from("question_groups")
      .select(fields)
      .order("created_at", { ascending: false })
      .order("id")
      .range(all.length, all.length + 99);
    if (error) throw error;
    all.push(...data);
    if (data.length < 100) return all;
  }
}
type Props = {
  questions: Question[];
  en: boolean;
  present: boolean;
  startGroup: (group: Group, first: Question) => void;
  busy: boolean;
  open: (q: Question) => void;
};
export function Groups({
  questions,
  en,
  present,
  startGroup,
  busy,
  open,
}: Props) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const groupTitle = present
    ? t("그룹에서 내기", "From a group")
    : t("그룹 목록", "Group list");
  const [groups, setGroups] = useState<Group[]>([]);
  const [failed, fail] = useState(false);
  const [retry, reload] = useState(0);
  const [loaded, ready] = useState(false);
  const [expanded, expand] = useState("");
  const [draft, edit] = useState<Group | null>(null);
  const [saving, saveBusy] = useState(false);
  const [error, setError] = useState<"duplicate" | "save" | null>(null);
  const [search, filter] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    loadGroups()
      .then((list) => {
        if (active) {
          setGroups(list);
          ready(true);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  function start(group?: Group) {
    setError(null);
    filter("");
    edit(group ?? { id: crypto.randomUUID(), name: "", question_ids: [] });
    dialog.current?.showModal();
  }
  async function save() {
    if (!draft || !client || saving) return;
    saveBusy(true);
    setError(null);
    const { id, question_ids } = draft;
    const name = draft.name.trim();
    try {
      const table = client.from("question_groups");
      const request = groups.some((g) => g.id === id)
        ? table.update({ name, question_ids }).eq("id", id)
        : table.insert({ id, name, question_ids });
      const { data, error } = await request.select(fields).single();
      if (error) {
        if (error.code === "23505") {
          const list = await loadGroups();
          setGroups(list);
          if (
            !list.some(
              (g) =>
                g.id === id &&
                g.name === name &&
                JSON.stringify(g.question_ids) === JSON.stringify(question_ids),
            )
          )
            return setError("duplicate");
        } else throw error;
      } else setGroups((old) => [data, ...old.filter((g) => g.id !== id)]);
      expand(id);
      dialog.current?.close();
    } catch {
      setError("save");
    } finally {
      saveBusy(false);
    }
  }
  const byId = new Map(questions.map((q) => [q.id, q]));
  const editing = groups.some((g) => g.id === draft?.id);
  const query = search.trim().toLowerCase();
  const courses = new Map<string, Question[]>();
  const selected = new Set(draft?.question_ids);
  if (draft)
    for (const q of questions) {
      if (
        query &&
        ![q.course, q.topic, q.prompt].join(" ").toLowerCase().includes(query)
      )
        continue;
      const list = courses.get(q.course);
      if (list) list.push(q);
      else courses.set(q.course, [q]);
    }
  return (
    <>
      <section aria-label={groupTitle} className="mb-5">
        {!present && (
          <Button
            className="w-full mb-5"
            disabled={!loaded || busy}
            onClick={() => start()}
          >
            <Plus />
            {t("그룹 만들기", "Create group")}
          </Button>
        )}
        <h2>{groupTitle}</h2>
        {failed ? (
          <p role="alert">
            {t("그룹을 불러오지 못했습니다.", "Could not load groups.")}
            <Button
              variant="ghost"
              onClick={() => {
                fail(false);
                reload(retry + 1);
              }}
            >
              {t("다시 시도", "Retry")}
            </Button>
          </p>
        ) : loaded && !groups.length ? (
          <p className="text-sm">
            {t("아직 그룹이 없습니다.", "No groups yet.")}
          </p>
        ) : null}
        {groups.map((g) => {
          if (present) {
            const first = byId.get(g.question_ids[0]);
            return (
              <button
                key={g.id}
                className="entry border-t border-[var(--line)] font-semibold"
                disabled={!first}
                onClick={() => first && startGroup(g, first)}
              >
                {g.name}
              </button>
            );
          }
          const visible = expanded === g.id;
          return (
            <div className="border-t border-[var(--line)]" key={g.id}>
              <button
                className="w-full flex items-center gap-2 min-h-12 text-left font-semibold cursor-pointer"
                aria-expanded={visible}
                onClick={() => expand(visible ? "" : g.id)}
              >
                <Layers className="accent shrink-0" size={18} />
                {g.name}
                <span className="ml-auto text-sm font-normal">
                  {g.question_ids.length}
                </span>
                <ChevronDown
                  size={16}
                  className={visible ? "" : "-rotate-90"}
                />
              </button>
              {visible && (
                <>
                  {!present && (
                    <Button
                      variant="ghost"
                      disabled={busy}
                      className="accent text-sm"
                      onClick={() => start(g)}
                    >
                      {t("그룹 수정", "Edit group")}
                    </Button>
                  )}
                  {g.question_ids.map((id) => {
                    const q = byId.get(id);
                    return (
                      q && (
                        <button
                          key={id}
                          disabled={busy}
                          className="entry"
                          onClick={() => open(q)}
                        >
                          <small>{q.course}</small>
                          <span className="line-clamp-2">{q.prompt}</span>
                        </button>
                      )
                    );
                  })}
                </>
              )}
            </div>
          );
        })}
      </section>
      {!present && (
        <dialog
          className="group-dialog"
          ref={dialog}
          aria-labelledby="group-heading"
          onCancel={(e) => {
            if (saving) e.preventDefault();
          }}
          onClose={() => edit(null)}
        >
          {draft && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <fieldset disabled={saving} className="min-w-0">
                <div className="flex justify-between items-center">
                  <h1 id="group-heading">
                    {editing
                      ? t("그룹 수정", "Edit group")
                      : t("그룹 만들기", "Create group")}
                  </h1>
                  <Button
                    variant="ghost"
                    aria-label={t("닫기", "Close")}
                    onClick={() => dialog.current?.close()}
                  >
                    <X />
                  </Button>
                </div>
                <label>
                  {t("그룹 이름", "Group name")}
                  <input
                    required
                    maxLength={100}
                    value={draft.name}
                    onChange={(e) => {
                      edit({ ...draft, name: e.target.value });
                      setError(null);
                    }}
                  />
                </label>
                <input
                  type="search"
                  aria-label={t("문제 검색", "Find questions")}
                  placeholder={t(
                    "교과목, 단원, 문제 검색",
                    "Search course, topic or question",
                  )}
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
                <div key={query} className="overflow-y-auto max-h-[36dvh]">
                  {!courses.size && (
                    <p>
                      {questions.length
                        ? t("검색 결과가 없습니다.", "No matches.")
                        : t(
                            "먼저 문제를 등록하세요.",
                            "Create a question first.",
                          )}
                    </p>
                  )}
                  {Array.from(courses, ([course, items]) => {
                    const count = items.filter((q) =>
                      selected.has(q.id),
                    ).length;
                    return (
                      <details
                        key={course}
                        open
                        className="border-t border-[var(--line)]"
                      >
                        <summary className="cursor-pointer py-3 font-semibold">
                          <span className="float-right ml-2 text-sm font-normal">
                            {count > 0 && (
                              <span className="accent">
                                {count}
                                {t("개 선택 · ", " selected · ")}
                              </span>
                            )}
                            {items.length}
                            {t("문제", " questions")}
                          </span>
                          {course}
                        </summary>
                        {items.map((q) => {
                          const checked = selected.has(q.id);
                          return (
                            <label
                              key={q.id}
                              className="flex gap-3 cursor-pointer py-3 border-t border-[var(--line)] items-center"
                            >
                              <input
                                type="checkbox"
                                aria-label={[course, q.topic, q.prompt]
                                  .filter(Boolean)
                                  .join(" › ")}
                                checked={checked}
                                onChange={() =>
                                  edit({
                                    ...draft,
                                    question_ids: checked
                                      ? draft.question_ids.filter(
                                          (id) => id !== q.id,
                                        )
                                      : [...draft.question_ids, q.id],
                                  })
                                }
                              />
                              <span>
                                {q.topic && (
                                  <small className="block accent">
                                    {q.topic}
                                  </small>
                                )}
                                {q.prompt}
                              </span>
                            </label>
                          );
                        })}
                      </details>
                    );
                  })}
                </div>
                {error && (
                  <p role="alert">
                    {error === "duplicate"
                      ? t(
                          "이미 사용 중인 그룹 이름입니다.",
                          "Group name already used.",
                        )
                      : t(
                          "저장하지 못했습니다. 다시 시도하세요.",
                          "Save failed. Try again.",
                        )}
                  </p>
                )}
                <div className="flex items-center justify-between gap-2 pt-4">
                  <span aria-live="polite">
                    {draft.question_ids.length}
                    {t("개 선택", " selected")}
                  </span>
                  <Button
                    type="submit"
                    disabled={!draft.name.trim() || !draft.question_ids.length}
                  >
                    {saving
                      ? t("저장 중…", "Saving…")
                      : t("그룹 저장", "Save group")}
                  </Button>
                </div>
              </fieldset>
            </form>
          )}
        </dialog>
      )}
    </>
  );
}
