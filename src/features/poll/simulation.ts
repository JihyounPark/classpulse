import type { Question } from "../teacher/questionStore";
import type { Host } from "./usePoll";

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
      key !== null && probability !== null && random() < probability
        ? key
        : choices[Math.floor(random() * choices.length)];
    return { seconds, choice };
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
  const start = performance.now();
  const history = previous
    ? [
        ...(previous.history ?? []),
        { counts: previous.counts, participants: classSize },
      ]
    : [];
  const id = crypto.randomUUID();
  return (now: number): Host => {
    const elapsed = Math.min(duration, (now - start) / 1000);
    const counts: Host["counts"] = {};
    for (const vote of votes)
      if (vote.seconds <= elapsed)
        counts[vote.choice] = (counts[vote.choice] ?? 0) + 1;
    return {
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
