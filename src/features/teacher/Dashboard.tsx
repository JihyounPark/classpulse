import { useEffect, useState } from "react";
import {
  BookOpen,
  Play,
  Settings2,
  Star,
  Library,
  Pencil,
  Zap,
} from "lucide-react";
import { availableCourses } from "../../demo/classes";
import { Button } from "../../components/ui/button";
import { Session } from "./Session";

export function Dashboard({ lang, ta }: { lang: "ko" | "en"; ta: boolean }) {
  const en = lang === "en";
  const t = (ko: string, english: string) => (en ? english : ko);
  const [view, setView] = useState<
    "home" | "settings" | "bank" | "editor" | "live"
  >("home");
  const courses = availableCourses(ta);
  const [course, setCourse] = useState(courses[0]);
  const [section, setSection] = useState("A");
  const [selected, setSelected] = useState(0);
  const [duration, setDuration] = useState(60);
  const [stars, setStars] = useState([courses[0].quizzes[0].title]);
  const [favorites, setFavorites] = useState(false);
  const [draft, setDraft] = useState("");
  const [failed, setFailed] = useState(false);
  const [instant, setInstant] = useState(false);
  const quiz = course.quizzes[selected];
  const list = course.quizzes.filter(
    (q) => !favorites || stars.includes(q.title),
  );
  function edit(question: string, quick = false) {
    setDraft(question);
    setInstant(quick);
    setFailed(false);
    setView("editor");
  }
  function start(quick = false) {
    setInstant(quick);
    setView("live");
  }
  const home = view === "home";
  useEffect(() => {
    document.querySelector("main")?.focus();
    window.scrollTo(0, 0);
  }, [view]);
  return (
    <>
      <div className="row justify-between mb-6">
        <h1>
          {ta
            ? t("조교 대시보드", "TA dashboard")
            : t("교수자 대시보드", "Instructor dashboard")}
        </h1>
        <div className="row">
          {home ? (
            <>
              <a className="accent py-3 px-2" href="#/">
                {t("학생 화면", "Student view")}
              </a>
              <Button
                variant="outline"
                onClick={() => (location.hash = ta ? "/teacher" : "/ta")}
              >
                {ta
                  ? t("교수자 데모", "Instructor demo")
                  : t("조교 데모", "TA demo")}
              </Button>
            </>
          ) : (
            view !== "live" && (
              <Button variant="outline" onClick={() => setView("home")}>
                {t("대시보드로", "Dashboard")}
              </Button>
            )
          )}
        </div>
      </div>
      {home ? (
        <div className="grid gap-5 md:grid-cols-[1.7fr_1fr]">
          <div className="grid gap-5 content-start">
            <section className="rounded-3xl bg-linear-to-br from-blue-700 to-indigo-900 text-white p-6 sm:p-8">
              <div className="row text-sm">
                <BookOpen size={18} />
                {course.title} · {t(section + "분반", "Section " + section)}
              </div>
              <div className="font-bold text-3xl mt-6">
                {quiz?.title ?? t("퀴즈가 없습니다", "No quizzes yet")}
              </div>
              {quiz && (
                <div className="mt-2">
                  {t(
                    quiz.questions.length + "문제 · 문제당 " + duration + "초",
                    quiz.questions.length +
                      " questions · " +
                      duration +
                      "s each",
                  )}
                </div>
              )}
              <div className="row mt-7">
                {quiz ? (
                  <>
                    <Button
                      className="bg-white text-blue-800 hover:bg-blue-50"
                      onClick={() => start()}
                    >
                      <Play />
                      {t("빠른 시작", "Quick start")}
                    </Button>
                    <Button
                      variant="outline"
                      className="border-white/60 hover:bg-white/10"
                      onClick={() => setView("settings")}
                    >
                      <Settings2 />
                      {t("상세 설정", "Class settings")}
                    </Button>
                  </>
                ) : (
                  <Button
                    className="bg-white text-blue-800 hover:bg-blue-50"
                    onClick={() => edit("", true)}
                  >
                    {t("즉석 출제", "Ask now")}
                  </Button>
                )}
              </div>
            </section>
            <section className="panel">
              <div className="row justify-between mb-3">
                <strong className="text-xl">
                  {t("최근 퀴즈", "Recent quizzes")}
                </strong>
                <Button
                  variant="ghost"
                  aria-pressed={favorites}
                  onClick={() => setFavorites(!favorites)}
                >
                  <Star fill={favorites ? "currentColor" : "none"} />
                  {t("즐겨찾기", "Favorites")}
                </Button>
              </div>
              {!list.length && (
                <p>{t("표시할 퀴즈가 없습니다.", "No quizzes to show.")}</p>
              )}
              {list.map((q) => (
                <div key={q.title} className="row item">
                  <Button
                    className="px-3 accent"
                    variant="ghost"
                    aria-label={q.title + " " + t("즐겨찾기", "favorite")}
                    aria-pressed={stars.includes(q.title)}
                    onClick={() =>
                      setStars(
                        stars.includes(q.title)
                          ? stars.filter((x) => x !== q.title)
                          : [...stars, q.title],
                      )
                    }
                  >
                    <Star
                      fill={stars.includes(q.title) ? "currentColor" : "none"}
                    />
                  </Button>
                  <Button
                    className="px-1 mr-auto"
                    variant="ghost"
                    aria-pressed={q === quiz}
                    onClick={() => setSelected(course.quizzes.indexOf(q))}
                  >
                    {q.title}
                    {q === quiz ? " ✓" : ""}
                  </Button>
                  <Button
                    variant="outline"
                    className="px-3"
                    aria-label={
                      q.title + " " + t("편집 미리보기", "editor preview")
                    }
                    onClick={() => {
                      setSelected(course.quizzes.indexOf(q));
                      edit(q.questions[0]);
                    }}
                  >
                    <Pencil />
                  </Button>
                </div>
              ))}
            </section>
          </div>
          <aside className="panel self-start">
            <h2>{t("내 과목", "My courses")}</h2>
            <p className="mb-4 text-sm">
              {t("2026년 2학기", "Fall 2026")}
              {ta && t(" · 배정 과목만 관리", " · Assigned courses only")}
            </p>
            {courses.map((c) => (
              <div className="item" key={c.title}>
                <strong>{c.title}</strong>
                <div className="row mt-3">
                  {c.sections.map((s) => (
                    <Button
                      key={s}
                      variant={
                        course === c && section === s ? "default" : "outline"
                      }
                      aria-pressed={course === c && section === s}
                      onClick={() => {
                        if (c !== course) setSelected(0);
                        setCourse(c);
                        setSection(s);
                      }}
                    >
                      {t(s + "분반", "Section " + s)}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            <div className="grid gap-3 mt-4">
              <Button variant="outline" onClick={() => setView("bank")}>
                <Library />
                {t("공통 문제은행", "Question bank")}
              </Button>
              <Button variant="outline" onClick={() => edit("", true)}>
                <Zap />
                {t("즉석 출제", "Ask now")}
              </Button>
            </div>
          </aside>
        </div>
      ) : (
        <>
          <p className="mb-4">
            {course.title} · {section} ·{" "}
            {view === "bank"
              ? t("공통 문제은행", "Question bank")
              : instant
                ? t("즉석 출제", "Ask now")
                : quiz?.title}
          </p>
          {view === "live" ? (
            <Session
              en={en}
              duration={duration}
              questions={instant ? [draft] : quiz.questions}
              end={() => setView("home")}
            />
          ) : (
            <section className="panel">
              {view === "settings" && (
                <div className="grid gap-5 max-w-lg">
                  <h2>{t("상세 설정", "Class settings")}</h2>
                  <label>
                    {t("분반", "Section")}
                    <select
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                    >
                      {course.sections.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("퀴즈", "Quiz")}
                    <select
                      value={selected}
                      onChange={(e) => setSelected(Number(e.target.value))}
                    >
                      {course.quizzes.map((q, i) => (
                        <option key={q.title} value={i}>
                          {q.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("문제별 제한 시간(초)", "Seconds per question")}
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                    >
                      {[30, 60, 90, 120].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <Button onClick={() => start()}>
                    {t("대기실 열기", "Open lobby")}
                  </Button>
                </div>
              )}
              {view === "bank" && (
                <>
                  <h2>{t("공통 문제은행", "Question bank")}</h2>
                  {courses
                    .flatMap((c) => c.quizzes.flatMap((q) => q.questions))
                    .map((prompt) => (
                      <div className="row item justify-between" key={prompt}>
                        {prompt}
                        <Button
                          variant="outline"
                          onClick={() => edit(prompt, true)}
                        >
                          {t("즉석 출제", "Ask now")}
                        </Button>
                      </div>
                    ))}
                </>
              )}
              {view === "editor" && (
                <div className="grid gap-4">
                  <h2>{t("편집 미리보기", "Editor preview")}</h2>
                  {!instant && (
                    <div className="row">
                      {quiz.questions.map((q, i) => (
                        <Button
                          variant="outline"
                          key={q}
                          onClick={() => edit(q)}
                        >
                          Q{i + 1}
                        </Button>
                      ))}
                    </div>
                  )}
                  <label>
                    {t(
                      "문제 내용 · 화면을 나가면 초기화됩니다",
                      "Question · Changes reset on exit",
                    )}
                    <textarea
                      rows={3}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setFailed(false);
                      }}
                    />
                  </label>
                  <div className="bg-blue-500/10 p-5 rounded-xl whitespace-pre-wrap">
                    {draft || t("문제를 입력하세요.", "Enter a question.")}
                  </div>
                  <div className="row">
                    <Button variant="outline" onClick={() => setFailed(true)}>
                      {t("저장 실패 예시", "Simulate save failure")}
                    </Button>
                    <Button
                      disabled={!draft.trim()}
                      onClick={() => start(true)}
                    >
                      {t(
                        "이 문제로 대기실 열기",
                        "Open lobby with this question",
                      )}
                    </Button>
                  </div>
                  {failed && (
                    <p role="alert">
                      {t(
                        "저장 실패 예시입니다. 입력한 내용은 화면에 유지됩니다.",
                        "Simulated save failure. Your draft remains here.",
                      )}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
      <p className="text-sm mt-4">
        {t(
          "가상 데이터로 체험하는 화면입니다. 변경 사항은 서버에 저장되지 않습니다.",
          "Demo data only. Changes are not saved to a server.",
        )}
      </p>
    </>
  );
}
