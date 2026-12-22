import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "../../components/ui/button";
import type { Question } from "../teacher/questionStore";
export type Item = { question: Question; included: boolean };
export function RunOrder({
  items,
  preview,
  activeId,
  update,
  en,
}: {
  items: Item[];
  preview: (id: string) => void;
  activeId?: string;
  update: (list: Item[]) => void;
  en: boolean;
}) {
  const move = (i: number, d: number) => {
    const next = items.slice();
    const [item] = next.splice(i, 1);
    next.splice(i + d, 0, item);
    update(next);
  };
  return (
    <div className="run-order border-b border-[var(--line)] mb-5 pb-4">
      <h2>{en ? "Questions for this run" : "이번 수업 문제 설정"}</h2>
      <p className="text-sm">
        {en
          ? "Click a question to preview it. Use the checkboxes to include questions. The saved group stays unchanged."
          : "문제를 누르면 미리보기가 열립니다. 출제할 문제는 체크박스로 선택하세요. 저장한 그룹에는 영향을 주지 않습니다."}
      </p>
      <div className="max-h-[34dvh] overflow-auto mt-3">
        {items.map(({ question, included }, i) => (
          <div
            key={question.id}
            className="flex gap-1 items-center py-1 border-t border-[var(--line)]"
          >
            <input
              type="checkbox"
              aria-label={`${i + 1}. ${question.prompt}`}
              checked={included}
              onChange={() =>
                update(
                  items.map((item, j) =>
                    j === i ? { ...item, included: !included } : item,
                  ),
                )
              }
            />
            <button
              type="button"
              onClick={() => preview(question.id)}
              aria-pressed={activeId === question.id}
              className="flex-1 min-w-0 text-left rounded-lg py-2 px-2 cursor-pointer hover:bg-blue-500/5 aria-pressed:bg-blue-500/10"
            >
              <span className={included ? "" : "opacity-60"}>
                {i + 1}. {question.prompt}
              </span>
            </button>
            {[-1, 1].map((d) => (
              <Button
                key={d}
                variant="ghost"
                className="px-2"
                aria-label={
                  i +
                  1 +
                  (d === 1
                    ? en
                      ? " Move down"
                      : "번 아래로"
                    : en
                      ? " Move up"
                      : "번 위로")
                }
                disabled={!items[i + d]}
                onClick={() => move(i, d)}
              >
                {d === 1 ? <ArrowDown /> : <ArrowUp />}
              </Button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
