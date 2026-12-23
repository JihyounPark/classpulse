import { expect, it, vi } from "vitest";
import { planVotes, simulateRound } from "../../src/features/poll/simulation";
const q = {
  id: "q",
  prompt: "test",
  course: "test",
  topic: "",
  options: ["a", "b", "c"],
  correct_index: 1,
};
it("uses 50 independent positive normal response times and varies accuracy by run", () => {
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const runs = Array.from({ length: 500 }, () => planVotes(q, random));
  const votes = runs.flat();
  expect(votes).toHaveLength(25000);
  expect(
    votes.every((v) => v.seconds > 0 && [0, 1, 2].includes(v.choice)),
  ).toBe(true);
  const mean = votes.reduce((s, v) => s + v.seconds, 0) / votes.length;
  expect(mean).toBeCloseTo(5, 1);
  expect(
    Math.sqrt(
      votes.reduce((s, v) => s + (v.seconds - mean) ** 2, 0) / votes.length,
    ),
  ).toBeCloseTo(1.5, 1);
  const hits = runs.map((run) => run.filter((v) => v.choice === 1).length);
  expect(Math.min(...hits)).toBeLessThan(15);
  expect(Math.max(...hits)).toBeGreaterThan(40);
});
it("freezes totals at deadline and retains the first round on retry", () => {
  const read = simulateRound([q], undefined, 5, false, false);
  const first = read(performance.now() + 10000);
  expect(first.remaining).toBe(0);
  expect(read(performance.now() + 50000).counts).toEqual(first.counts);
  const retry = simulateRound(
    [q],
    undefined,
    60,
    false,
    false,
    0,
    first,
  )(performance.now() + 60000);
  expect(retry.history?.[0].counts).toEqual(first.counts);
  expect(Object.values(retry.counts).reduce((a, b) => a + b, 0)).toBe(50);
});

it("simulates topical sentences once per participant and retains them across retries", () => {
  const read = simulateRound(
    [
      {
        ...q,
        kind: "text",
        prompt: "가장 좋아하는 계절은?",
        options: [],
        correct_index: null,
      },
    ],
    undefined,
    60,
    false,
    false,
  );
  const now = performance.now() + 70000;
  const first = read(now);
  expect(first.responses).toHaveLength(50);
  expect(first.responses?.every((r) => /봄|여름|가을|겨울/.test(r))).toBe(true);
  expect(new Set(first.responses).size).toBeGreaterThan(1);
  expect(read(now).responses).toEqual(first.responses);
  const retry = simulateRound(
    [
      {
        ...q,
        kind: "text",
        prompt: "가장 좋아하는 계절은?",
        options: [],
        correct_index: null,
      },
    ],
    undefined,
    60,
    false,
    false,
    0,
    first,
  );
  expect(retry(now).history?.[0].responses).toEqual(first.responses);
});

it("applies the room timer, advance mode and edits without counting a voter twice", () => {
  const random = vi.spyOn(Math, "random");
  try {
    for (const changes of [true, false]) {
      let draws = 0;
      random.mockImplementation(() => (draws++ < 151 ? 0.5 : 0.9));
      const read = simulateRound([q, q], "group", 30, changes, true);
      const now = performance.now();
      expect(read(now + 5000)).toMatchObject({
        counts: { 1: 50 },
        changes,
        automatic: true,
        position: 1,
        size: 2,
      });
      const closed = read(now + 31000);
      expect(closed.remaining).toBe(0);
      expect(closed.counts).toEqual(changes ? { 1: 40, 2: 10 } : { 1: 50 });
    }
  } finally {
    random.mockRestore();
  }
});
