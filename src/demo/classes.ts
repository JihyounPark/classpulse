export const courses = [
  {
    title: "컴퓨팅 기초",
    sections: ["A", "B"],
    quizzes: [
      {
        title: "변수와 자료형",
        questions: [
          "값을 저장할 때 사용하는 것은?",
          "정수형의 예를 고르세요.",
          "문자열은 어떻게 표현할까요?",
        ],
      },
      {
        title: "조건과 반복",
        questions: ["반복이 필요한 상황은?", "조건식의 역할은 무엇일까요?"],
      },
    ],
  },
  { title: "데이터 읽기", sections: ["A"], quizzes: [] },
];
export function availableCourses(ta: boolean) {
  return ta ? courses.slice(0, 1) : courses;
}
