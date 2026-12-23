import type { Question } from "../teacher/questionStore";
import type { Host } from "./usePoll";

export function sampleResponse(q: Question, random = Math.random) {
  const pick = (a: string[]) => a[Math.floor(random() * a.length)];
  const subject =
    q.prompt.match(/[「“"‘']([^」”"’']+)[」”"’']/u)?.[1] ||
    q.prompt
      .split(/\s+/)
      .find(
        (w) =>
          w.length > 1 &&
          !/^(오늘|가장|어떤|무엇|여러분|이번|생각|한|수업에서|개선할|다음|어떻게|대해|지금|우리|수업을|말해|적어|있나요|점은|부분은)/.test(
            w,
          ),
      )
      ?.replace(/(에서|으로|에|은|는|을|를|이|가|의|[?？])$/u, "") ||
    q.topic ||
    q.course;
  const focus = subject.slice(0, 35);
  const prompt = q.prompt;
  if (/기분|컨디션|감정/.test(prompt))
    return (
      pick(["오늘은 ", "지금은 ", "아침보다 "]) +
      pick([
        "설레고 기대돼요.",
        "조금 긴장돼요.",
        "편안한 기분이에요.",
        "피곤하지만 즐거워요.",
      ])
    );
  if (/기대|목표|배우고 싶/.test(prompt))
    return (
      pick(["이번에는 ", "저는 ", "수업을 통해 "]) +
      focus +
      pick([
        " 관련 사례를 직접 분석해 보고 싶어요.",
        " 개념을 다른 사람에게 설명할 수 있으면 좋겠어요.",
        " 실습을 혼자 해내는 게 목표예요.",
      ])
    );
  if (/좋아하는|선호|가장 좋아/.test(prompt)) {
    const items = /음식|메뉴/.test(prompt)
      ? ["김밥", "비빔밥", "떡볶이", "피자"]
      : /색/.test(prompt)
        ? ["파란색", "초록색", "보라색"]
        : /계절/.test(prompt)
          ? ["봄", "여름", "가을", "겨울"]
          : [];
    if (items.length)
      return (
        pick(["저는 ", "요즘은 ", ""]) +
        pick(items) +
        pick([" 쪽이 좋아요.", " 선택할게요.", " 정말 좋아해요."])
      );
  }
  const detail = pick([
    "실생활 사례",
    "모둠 토론",
    "직접 해 보는 실습",
    "시각 자료",
    "짧은 퀴즈",
    "비교 설명",
  ]);
  const start = pick(["저는 ", "개인적으로 ", "", ""]);
  if (/찬성|반대|장점|단점/.test(prompt)) {
    const positive =
      !/단점/.test(prompt) && (/장점/.test(prompt) || random() < 0.5);
    return (
      start +
      focus +
      "에 대해 " +
      (positive
        ? pick([
            "긍정적으로 봐요. 시간을 절약할 수 있어요.",
            "찬성합니다. 더 많은 사람이 참여할 수 있어요.",
          ])
        : pick([
            "신중해야 한다고 봐요. 비용이 걱정됩니다.",
            "우려가 있어요. 공정한 기준이 필요합니다.",
          ]))
    );
  }
  if (/어렵|어려|헷갈|이해되지/.test(prompt))
    return (
      start +
      focus +
      " 관련 " +
      pick(["용어 구분", "원리 설명", "응용 문제", "계산 과정"]) +
      " 부분이 " +
      pick(["조금 헷갈렸어요.", "가장 어려웠습니다."])
    );
  if (/개선|바라는|추가|보완|필요/.test(prompt))
    return (
      start +
      focus +
      " 관련 " +
      detail +
      pick([
        " 시간을 늘려 주세요.",
        " 자료가 더 필요해요.",
        " 비중을 높이면 좋겠습니다.",
      ])
    );
  if (/인상|기억|배운|재미|도움/.test(prompt))
    return (
      start +
      focus +
      " 관련 " +
      detail +
      pick([
        " 덕분에 이해가 쉬웠어요.",
        " 내용이 기억에 남아요.",
        " 부분이 인상적이었습니다.",
      ])
    );
  if (
    /환경|기후|탄소|쓰레기/.test(prompt) &&
    /실천|해결|방안|방법|줄이/.test(prompt)
  )
    return (
      start +
      pick(["대중교통 이용", "다회용기 사용", "분리배출", "전기 절약"]) +
      pick([
        "부터 시작하면 좋겠습니다.",
        " 캠페인을 제안합니다.",
        " 습관을 기르고 싶어요.",
      ])
    );
  if (/왜|이유|원인/.test(prompt))
    return (
      start +
      focus +
      " 문제는 " +
      pick(["정보 부족", "환경 변화", "경험 차이", "비용 부담"]) +
      " 때문이라고 생각해요."
    );
  return (
    start +
    focus +
    " 주제에서 " +
    pick([
      "실제 활용 방법",
      "사회적 영향",
      "장단점 비교",
      "다양한 관점",
      "문제 해결 과정",
    ]) +
    pick([
      "에 관심이 있어요.",
      "에 주목하고 싶습니다.",
      "에 대해 더 알고 싶어요.",
    ])
  );
}
export const classSize = 50;
export function planVotes(question: Question, random = Math.random) {
  const key = question.correct_index;
  const choices = question.options
    .map((_, index) => index)
    .filter((index) => index !== key);
  const probability = key === null ? null : 0.2 + random() * 0.7;
  return Array.from({ length: classSize }, () => {
    // Box–Muller, resampling nonpositive response times.
    let seconds: number;
    do {
      seconds =
        5 +
        1.5 *
          Math.sqrt(-2 * Math.log(1 - random())) *
          Math.cos(2 * Math.PI * random());
    } while (seconds <= 0);
    const choice =
      question.kind === "text"
        ? 0
        : key !== null && probability !== null && random() < probability
          ? key
          : choices[Math.floor(random() * choices.length)];
    return {
      seconds,
      choice,
      response:
        question.kind === "text" ? sampleResponse(question, random) : undefined,
    };
  });
}

export function simulateRound(
  questions: Question[],
  groupId: string | undefined,
  duration: number,
  changes: boolean,
  automatic: boolean,
  index = 0,
  previous?: Host,
) {
  const q = questions[index];
  const votes = planVotes(q);
  // A revision replaces the same student's original ballot.
  const revisions = changes ? planVotes(q) : [];

  const start = performance.now();
  const history = previous
    ? [
        ...(previous.history ?? []),
        {
          responses: previous.responses,
          counts: previous.counts,
          participants: classSize,
        },
      ]
    : [];
  const id = crypto.randomUUID();
  return (now: number): Host => {
    const elapsed = Math.min(duration, (now - start) / 1000);
    const counts: Host["counts"] = {};
    const responses: string[] = [];
    votes.forEach((first, index) => {
      const revision = revisions[index];
      const vote =
        revision &&
        index % 5 === 0 &&
        elapsed >= first.seconds + revision.seconds
          ? revision
          : first;
      if (first.seconds <= elapsed) {
        if (vote.response) responses.push(vote.response);
        counts[vote.choice] = (counts[vote.choice] ?? 0) + 1;
      }
    });
    return {
      responses,
      id,
      simulated: true,
      question: q.id,
      group_id: groupId,
      session: groupId,
      position: index + 1,
      size: questions.length,
      prompt: q.prompt,
      options: q.options,
      correct: q.correct_index,
      changes,
      automatic,
      participants: classSize,
      counts,
      history,
      remaining: duration - elapsed,
    };
  };
}
