export type Question = {
  id: string;
  course: string;
  topic: string;
  prompt: string;
  options: string[];
};
export const examples: Question[] = [
  {
    id: "a",
    course: "컴퓨팅 기초",
    topic: "변수와 자료형",
    prompt: "값을 저장할 때 사용하는 것은?",
    options: ["변수", "조건문", "반복문", "주석"],
  },
  {
    id: "b",
    course: "컴퓨팅 기초",
    topic: "변수와 자료형",
    prompt: "정수형의 예를 고르세요.",
    options: ["42", "3.14", "“Hello”"],
  },
  {
    id: "c",
    course: "컴퓨팅 기초",
    topic: "조건과 반복",
    prompt: "어떤 개념을 더 연습하고 싶나요?",
    options: ["조건문", "반복문", "함수"],
  },
  {
    id: "d",
    course: "데이터 읽기",
    topic: "",
    prompt: "시간에 따른 변화를 어떻게 표현할까요?",
    options: ["선 그래프", "원 그래프", "표"],
  },
];
const key = "classpulse.demo.questions.v1";
export function loadQuestions(): Question[] {
  const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (
    !Array.isArray(data) ||
    !data.every(
      (q) =>
        q &&
        [q.id, q.course, q.topic, q.prompt].every(
          (x) => typeof x === "string",
        ) &&
        Array.isArray(q.options) &&
        q.options.every((x: unknown) => typeof x === "string"),
    )
  )
    throw Error("Invalid question data");
  return data;
}
export function register(question: Question) {
  const next = [question, ...loadQuestions()];
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}
