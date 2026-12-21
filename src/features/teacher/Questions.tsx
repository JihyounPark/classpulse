import { useState, useRef, useEffect } from "react";
import {
  Plus,
  ChevronDown,
  Folder,
  ArrowLeft,
  LogOut,
  X,
  Eye,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { register, type Question } from "./questionStore";

function Category({
  label,
  values,
  value,
  change,
  en,
  required = false,
  disabled = false,
}: {
  label: string;
  values: string[];
  value: string;
  change: (s: string) => void;
  en: boolean;
  required?: boolean;
  disabled?: boolean;
}) {
  const [custom, setCustom] = useState(!!value && !values.includes(value));
  return (
    <div>
      <label>
        {label}
        <select
          disabled={disabled}
          required={required}
          value={custom ? "new" : value ? "item:" + value : ""}
          onChange={(e) => {
            setCustom(e.target.value === "new");
            change(e.target.value.slice(5));
          }}
        >
          <option value="">
            {required
              ? en
                ? "Select course"
                : "교과목 선택"
              : en
                ? "None"
                : "선택 안 함"}
          </option>
          {values.map((v) => (
            <option key={v} value={"item:" + v}>
              {v}
            </option>
          ))}
          <option value="new">{en ? "+ Enter new name" : "+ 직접 입력"}</option>
        </select>
      </label>
      {custom && (
        <input
          maxLength={200}
          autoFocus
          required
          aria-label={label + (en ? " name" : " 이름")}
          placeholder={en ? "Enter name" : "이름 입력"}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </div>
  );
}

export function Questions({
  en,
  initial,
  logout,
}: {
  en: boolean;
  initial: Question[];
  logout: () => void;
}) {
  const t = (ko: string, english: string) => (en ? english : ko);
  const [questions, setQuestions] = useState(initial);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ body: string; id: string } | null>(null);
  const courses = [...new Set(questions.map((q) => q.course))];
  const [selected, setSelected] = useState<Question | null>(
    questions[0] ?? null,
  );
  const [detail, setDetail] = useState(false);
  const [course, setCourse] = useState("");
  const [topic, setTopic] = useState("");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [error, setError] = useState<"blank" | "save" | "duplicate" | null>(
    null,
  );
  const [saved, setSaved] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const topics = [
    ...new Set(
      questions
        .filter((q) => q.course === course.trim())
        .map((q) => q.topic)
        .filter(Boolean),
    ),
  ];
  const pane = useRef<HTMLElement>(null);
  const create = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (detail) {
      pane.current?.focus();
      window.scrollTo(0, 0);
    }
  }, [detail, selected]);
  function open(q: Question | null) {
    setSelected(q);
    setDetail(true);
    setSaved(false);
  }
  async function save() {
    if (busy) return;
    const choices = options.map((o) => o.trim());
    if (!course.trim() || !prompt.trim() || choices.some((o) => !o))
      return setError("blank");
    if (new Set(choices).size !== choices.length) return setError("duplicate");
    const values = {
      course: course.trim(),
      topic: topic.trim(),
      prompt: prompt.trim(),
      options: choices,
    };
    const body = JSON.stringify(values);
    if (attempt.current?.body !== body)
      attempt.current = { body, id: crypto.randomUUID() };
    let q: Question;
    setBusy(true);
    try {
      q = await register({ id: attempt.current.id, ...values });
      setQuestions((old) => [q, ...old.filter((item) => item.id !== q.id)]);
      attempt.current = null;
    } catch {
      return setError("save");
    } finally {
      setBusy(false);
    }
    setCollapsed(collapsed.filter((c) => c !== q.course));
    setCourse("");
    setTopic("");
    setPrompt("");
    setOptions(["", ""]);
    setError(null);
    open(q);
    setSaved(true);
  }
  return (
    <div className="questions">
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="accent text-sm font-semibold">
          {t("교수자", "Instructor")}
        </span>
        <Button
          variant="outline"
          className="bg-[var(--panel)]"
          disabled={busy}
          onClick={logout}
        >
          <LogOut />
          {t("로그아웃", "Log out")}
        </Button>
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(255px,32%)_1fr] items-start">
        <aside className={"panel " + (detail ? "hidden md:block" : "")}>
          <div ref={create}>
            <Button
              className="w-full min-h-13"
              disabled={busy}
              onClick={() => open(null)}
            >
              <Plus />
              {t("문제 출제", "New question")}
            </Button>
          </div>
          <h2 className="mt-6">{t("내 문제", "My questions")}</h2>
          {!courses.length && (
            <p>{t("등록된 문제가 없습니다.", "No questions yet.")}</p>
          )}
          {courses.map((c) => {
            const items = questions.filter((q) => q.course === c);
            const closed = collapsed.includes(c);
            return (
              <section className="border-t border-[var(--line)] py-2" key={c}>
                <button
                  className="flex w-full text-left gap-2 items-center min-h-12 font-bold cursor-pointer"
                  aria-expanded={!closed}
                  onClick={() =>
                    setCollapsed(
                      closed
                        ? collapsed.filter((x) => x !== c)
                        : [...collapsed, c],
                    )
                  }
                >
                  <Folder size={18} className="accent shrink-0" />
                  {c}
                  <span className="ml-auto font-normal text-sm">
                    {items.length}
                  </span>
                  <ChevronDown
                    size={16}
                    className={closed ? "-rotate-90" : ""}
                  />
                </button>
                {!closed &&
                  items.map((q) => (
                    <button
                      disabled={busy}
                      className="entry"
                      key={q.id}
                      aria-current={selected?.id === q.id}
                      onClick={() => open(q)}
                    >
                      {q.topic && <small>{q.topic}</small>}
                      <span className="line-clamp-2">{q.prompt}</span>
                    </button>
                  ))}
              </section>
            );
          })}
        </aside>
        <section
          tabIndex={-1}
          ref={pane}
          className={"panel outline-none " + (detail ? "" : "hidden md:block")}
        >
          <Button
            variant="ghost"
            disabled={busy}
            className="md:hidden mb-3 px-0 accent"
            onClick={() => {
              setDetail(false);
              requestAnimationFrame(() =>
                create.current?.querySelector("button")?.focus(),
              );
            }}
          >
            <ArrowLeft />
            {t("문제 목록", "Questions")}
          </Button>
          {selected ? (
            <>
              <div className="row text-sm accent font-semibold">
                <Eye size={18} />
                {t("미리보기", "Preview")}
              </div>
              {saved && (
                <p role="status">
                  {t("문제를 저장했습니다.", "Question saved.")}
                </p>
              )}
              <p className="mt-7 text-sm">
                {[selected.course, selected.topic].filter(Boolean).join(" › ")}
              </p>
              <h1 className="mt-2 mb-7 whitespace-pre-wrap">
                {selected.prompt}
              </h1>
              {selected.options.map((o, i) => (
                <div
                  key={i}
                  className="flex gap-4 items-center border border-[var(--line)] p-4 rounded-xl mb-3"
                >
                  <strong className="accent bg-blue-500/10 shrink-0 rounded-full size-8 grid place-items-center">
                    {i + 1}
                  </strong>
                  {o}
                </div>
              ))}
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              onChange={() => setError(null)}
            >
              <fieldset disabled={busy}>
                <h1>{t("문제 만들기", "Create a question")}</h1>
                <p className="text-sm">
                  {t(
                    "단일 선택 · 보기를 두 개 이상 입력하세요.",
                    "Single choice · Enter at least two choices.",
                  )}
                </p>
                <div className="grid sm:grid-cols-2 gap-4 my-6">
                  <Category
                    en={en}
                    label={t("교과목 (필수)", "Course (required)")}
                    required
                    values={courses}
                    value={course}
                    change={(v) => {
                      setCourse(v);
                      setTopic("");
                    }}
                  />
                  <Category
                    key={course}
                    disabled={!course.trim()}
                    en={en}
                    label={t("단원 (선택)", "Topic (optional)")}
                    values={topics}
                    value={topic}
                    change={setTopic}
                  />
                </div>
                <label>
                  {t("문제", "Question")}
                  <textarea
                    maxLength={10000}
                    required
                    rows={3}
                    value={prompt}
                    placeholder={t("질문을 입력하세요", "Enter your question")}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                </label>
                <fieldset className="mt-5">
                  <legend className="font-semibold">
                    {t("보기", "Choices")}
                  </legend>
                  {options.map((o, i) => (
                    <div className="flex items-center gap-2" key={i}>
                      <span className="accent font-semibold">{i + 1}</span>
                      <input
                        maxLength={2000}
                        required
                        aria-label={t("보기 ", "Choice ") + (i + 1)}
                        value={o}
                        placeholder={t("보기 입력", "Enter choice")}
                        onChange={(e) =>
                          setOptions(
                            options.map((v, j) =>
                              i === j ? e.target.value : v,
                            ),
                          )
                        }
                      />
                      {options.length > 2 && (
                        <Button
                          variant="ghost"
                          aria-label={
                            t("보기 삭제 ", "Remove choice ") + (i + 1)
                          }
                          onClick={() =>
                            setOptions(options.filter((_, j) => i !== j))
                          }
                        >
                          <X />
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    className="accent"
                    variant="ghost"
                    disabled={options.length >= 100}
                    onClick={() => setOptions([...options, ""])}
                  >
                    <Plus />
                    {t("보기 추가", "Add choice")}
                  </Button>
                </fieldset>
                {error && (
                  <p role="alert">
                    {error === "save"
                      ? t(
                          "저장 여부를 확인할 수 없습니다. 연결과 권한을 확인한 뒤 다시 시도하세요.",
                          "Save unconfirmed. Check connection and permissions, then retry.",
                        )
                      : error === "duplicate"
                        ? t(
                            "서로 다른 보기를 입력하세요.",
                            "Enter distinct choices.",
                          )
                        : t(
                            "교과목과 문제, 보기를 모두 입력하세요.",
                            "Complete the course, question and choices.",
                          )}
                  </p>
                )}
                <div className="flex justify-end mt-5">
                  <Button type="submit" className="px-8 min-h-12">
                    {busy
                      ? t("저장 중…", "Saving…")
                      : t("문제 등록", "Save question")}
                  </Button>
                </div>
              </fieldset>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
