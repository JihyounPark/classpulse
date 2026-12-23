import { PGlite } from "@electric-sql/pglite";
import { setup } from "../database";
import { it, expect } from "vitest";
it("enforces approvals, account isolation, validation and persisted reads in PostgreSQL", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await expect(db.exec("select * from questions")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec(
      `set role authenticated; set app.method='password'; set app.provider='email'`,
    );
    const asUser = (i: number) =>
      db.query("select set_config('app.uid',md5($1),false)", [String(i)]);
    const save = (opts: string[], id = "1") =>
      db.query(
        "insert into questions(id,course,prompt,options) values(md5($1)::uuid,$2,$3,$4) returning prompt",
        [id, "course", "poll", opts],
      );
    const read = async () =>
      (await db.query("select prompt from questions")).rows;
    await asUser(3);
    await expect(save(["a", "b"])).rejects.toThrow(/row-level security/);
    await expect(
      db.exec("insert into instructors values(auth.uid(),true)"),
    ).rejects.toThrow(/permission denied/);
    await asUser(1);
    await db.exec("set app.provider='google'");
    await expect(save(["a", "b"])).rejects.toThrow(/row-level security/);
    await db.exec("set app.provider='email'; set app.method='otp'");
    await expect(save(["a", "b"])).rejects.toThrow(/row-level security/);
    await db.exec("set app.method='password'");
    for (const options of [[], ["a"], ["a", " a"], ["a", " "]])
      await expect(save(options)).rejects.toThrow(/check constraint/);
    await save(["a", "b"]);
    await expect(save(["a", "b"])).rejects.toThrow(/duplicate/);
    expect(await read()).toEqual([{ prompt: "poll" }]);
    await expect(
      db.exec("update questions set correct_index=2"),
    ).rejects.toThrow(/check constraint/);
    await db.exec("update questions set correct_index=1,prompt='updated'");
    await expect(
      db.exec("update questions set owner_id=auth.uid()"),
    ).rejects.toThrow(/permission denied/);
    const group =
      "insert into question_groups(id,name,question_ids) values(gen_random_uuid(),'quiz',array[md5('1')::uuid])";
    await db.exec(group);
    await expect(db.exec(group)).rejects.toThrow(/duplicate/);
    await db.exec("update question_groups set name='revised'");
    await db.exec("set role anon");
    await expect(db.exec("select * from question_groups")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("set role authenticated");
    await asUser(2);
    await expect(db.exec(group)).rejects.toThrow(/row-level security/);
    expect((await db.query("select * from question_groups")).rows).toEqual([]);
    expect(
      (await db.query("update question_groups set name='other' returning id"))
        .rows,
    ).toEqual([]);
    expect(
      (await db.query("update questions set correct_index=0 returning id"))
        .rows,
    ).toEqual([]);
    expect(await read()).toEqual([]);
    await asUser(1);
    expect(
      (await db.query("select correct_index,prompt from questions")).rows,
    ).toEqual([{ correct_index: 1, prompt: "updated" }]);
    await db.exec(
      "reset role; update instructors set active=false; set role authenticated",
    );
    expect(await read()).toEqual([]);
    await expect(save(["a", "b"], "2")).rejects.toThrow(/row-level security/);
  } finally {
    await db.close();
  }
}, 30000);

it("enforces poll isolation, one vote, changes, and deadlines", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await expect(db.exec("select * from live_votes")).rejects.toThrow(
      /permission denied/,
    );
    await expect(db.exec("select manage_poll('resume',null)")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec(`set role authenticated; set app.method='password'; set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,options,correct_index) values(md5('q')::uuid,'course','question',array['a','b'],0)`);
    const run = async (sql: string) =>
      (
        await db.query<{
          result: {
            id: string;
            mine: number;
            counts: Record<string, number>;
            remaining: number;
          };
        }>("select " + sql + " as result")
      ).rows[0].result;
    for (const changes of [false, true]) {
      const start =
        "manage_poll('start',md5('q')::uuid,null,60," + changes + ")";
      const { id } = await run(start);
      expect((await run(start)).id).toBe(id);
      await db.exec("select set_config('app.uid',md5('2'),false)");
      const close = "manage_poll('close',null,'" + id + "')";
      await expect(run(close)).rejects.toThrow();
      await db.exec("set role anon");
      expect(
        await run("respond_poll(gen_random_uuid(),gen_random_uuid())"),
      ).toEqual({ remaining: 0 });
      await expect(db.exec("select * from live_polls")).rejects.toThrow(
        /permission denied/,
      );
      const vote = (i: number) =>
        run("respond_poll('" + id + "',md5('v')::uuid," + i + ")");
      await expect(vote(2)).rejects.toThrow();
      const first = await vote(0);
      expect(first.mine).toBe(0);
      expect(Object.keys(first).sort()).toEqual([
        "changes",
        "mine",
        "options",
        "prompt",
        "remaining",
      ]);
      expect((await vote(1)).mine).toEqual(changes ? 1 : 0);
      await db.exec(
        "set role authenticated; select set_config('app.uid',md5('1'),false)",
      );
      const result = await run(close);
      expect(result.counts).toEqual({ [changes ? 1 : 0]: 1 });
      expect(await vote(1)).toEqual({ remaining: 0 });
    }
    const timed = await run("manage_poll('start',md5('q')::uuid,null,1,true)");
    await db.exec("select pg_sleep(1.05)");
    expect(
      await run("respond_poll('" + timed.id + "',gen_random_uuid(),0)"),
    ).toEqual({ remaining: 0 });
  } finally {
    await db.close();
  }
}, 30000);

it("separates group rounds, rejects stale votes and expires the shared link", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await db.exec(`set role authenticated; set app.method='password'; set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,options,correct_index) select md5(i::text)::uuid,'c',i::text,array['a','b'],0 from generate_series(1,3)i;
 insert into question_groups(id,name,question_ids) values(md5('g')::uuid,'test',array[md5('2')::uuid,md5('1')::uuid,md5('3')::uuid]);`);
    async function run(sql: string) {
      return (
        await db.query<{
          v: {
            id: string;
            session: string;
            prompt: string;
            mine: number;
            remaining: number;
          };
        }>("select " + sql + " as v")
      ).rows[0].v;
    }
    const host = (action: string, id?: string) =>
      run(
        "manage_group_poll('" +
          action +
          "',md5('g')::uuid," +
          (id ? "'" + id + "'" : "null") +
          ",60,false)",
      );
    const first = await host("start");
    expect(first.prompt).toBe("2");
    await expect(host("next", first.id)).rejects.toThrow();
    const read = (seen?: string) =>
      run(
        "group_ballot('" +
          first.session +
          "',md5('v')::uuid" +
          (seen ? ",'" + seen + "',1" : "") +
          ")",
      );
    await db.exec("set role anon");
    await expect(host("resume")).rejects.toThrow();
    await expect(db.exec("select * from group_sessions")).rejects.toThrow();
    expect(Object.keys(await read()).sort()).toEqual([
      "changes",
      "mine",
      "options",
      "position",
      "prompt",
      "remaining",
      "round",
      "size",
      "waiting",
    ]);
    expect((await read(first.id)).mine).toBe(1);
    await db.exec(
      "set role authenticated; select set_config('app.uid',md5('2'),false)",
    );
    await expect(host("start")).rejects.toThrow();
    await db.exec("select set_config('app.uid',md5('1'),false)");
    await host("close", first.id);
    expect(await read()).toEqual({ waiting: true, remaining: 0 });
    expect((await host("resume")).id).toBe(first.id);
    const second = await host("next", first.id);
    expect(second.prompt).toBe("1");
    await expect(host("next", first.id)).rejects.toThrow();
    expect((await read(first.id)).mine).toBeNull();
    await host("close", second.id);
    await host("finish", second.id);
    expect(await read()).toEqual({ remaining: 0 });
  } finally {
    await db.close();
  }
}, 30000);

it("keeps rooms private until start, honors order, skips unchecked questions and advances on server time", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await db.exec(`set role authenticated; set app.method='password'; set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,options,correct_index) select md5(i::text)::uuid,'c',i::text,array['a','b'],0 from generate_series(1,3)i;
 insert into question_groups(id,name,question_ids) values(md5('g')::uuid,'test',array[md5('2')::uuid,md5('1')::uuid,md5('3')::uuid]);`);
    async function run(sql: string) {
      return (
        await db.query<{
          v: {
            id: string;
            room: string;
            code: string;
            prompt: string;
            mine: number;
            remaining: number;
            position: number;
          };
        }>("select " + sql + " as v")
      ).rows[0].v;
    }
    const prepared = await run("manage_room('resume',md5('g')::uuid,true)");
    const room = "'" + prepared.room + "'";
    const host = (action: string, items: string, poll = "null") =>
      run(
        "manage_room('" +
          action +
          "',md5('g')::uuid,true," +
          room +
          "," +
          poll +
          ",2,false,true," +
          items +
          ")",
      );
    const ballot = (seen = "null", selection = "null") =>
      run(
        "room_ballot(" +
          room +
          ",md5('vote')::uuid," +
          seen +
          "," +
          selection +
          ")",
      );
    await db.exec("set role anon");
    await expect(db.exec("select * from poll_rooms")).rejects.toThrow();
    await expect(run("advance_room(" + room + ")")).rejects.toThrow();
    expect(await run("join_room('" + prepared.code + "')")).toEqual(
      prepared.room,
    );
    expect(await ballot("null", "0")).toEqual({
      remaining: 0,
      waiting: true,
      lobby: true,
    });
    await db.exec("set role authenticated");
    await expect(host("start", "array[gen_random_uuid()]")).rejects.toThrow();
    await expect(
      host("start", "array[md5('1')::uuid,md5('1')::uuid]"),
    ).rejects.toThrow();
    const first = await host("start", "array[md5('3')::uuid,md5('1')::uuid]");
    expect(first.prompt).toBe("3");
    const id = "'" + first.id + "'";
    expect((await ballot(id, "0")).mine).toBe(0);
    await db.exec("set role anon; select pg_sleep(2.05)");
    const next = await ballot(id, "0");
    expect(next.prompt).toBe("1");
    expect(next.mine).toBeNull();
    expect(next.position).toBe(2);
    await db.exec("set role authenticated");
    const last = await host("status", "null", id);
    expect(last.position).toBe(2);
    await host("close", "null", "'" + last.id + "'");
    expect(await run("join_room('" + prepared.code + "')")).toBeNull();
    expect(await ballot()).toMatchObject({ remaining: 0, waiting: true });
    const lastId = "'" + last.id + "'";
    await db.exec("set role anon");
    await expect(db.exec("select * from room_entries")).rejects.toThrow();
    await expect(host("retry", "null", lastId)).rejects.toThrow();
    await db.exec("set role authenticated");
    const attempt = await host("retry", "null", lastId);
    expect(attempt).toMatchObject({
      participants: 1,
      correct: 0,
      history: [{ counts: {}, participants: 1 }],
    });
    const attemptId = "'" + attempt.id + "'";
    await expect(host("retry", "null", lastId)).rejects.toThrow();
    await db.exec("set role anon");
    const stale = await ballot(lastId, "1");
    expect(stale.mine).toBeNull();
    expect(stale).not.toHaveProperty("correct");
    expect(stale).not.toHaveProperty("history");
    expect((await ballot(attemptId, "1")).mine).toBe(1);
    await run("room_ballot(" + room + ",md5('late')::uuid)");
    await db.exec("set role authenticated");
    await host("close", "null", attemptId);
    const third = await host("retry", "null", attemptId);
    expect(third).toMatchObject({
      participants: 2,
      counts: {},
      history: [
        { participants: 1, counts: {} },
        { participants: 2, counts: { 1: 1 } },
      ],
    });
    await host("close", "null", "'" + third.id + "'");
    const summary = await host("review", "null", "'" + third.id + "'");
    expect(summary).toMatchObject({
      review: [
        { prompt: "3", counts: { 0: 1 } },
        { prompt: "1", history: [{ counts: {} }, { counts: { 1: 1 } }] },
      ],
    });
    expect(await host("resume", "null")).toEqual(summary);
    expect(await ballot()).toMatchObject({ waiting: false });
  } finally {
    await db.close();
  }
}, 30000);

it("limits free responses to the current round and gives only the owner access to text", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await db.exec(`set role authenticated;set app.method='password';set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,kind,options) values
 (md5('text')::uuid,'demo','example','text','{}'),
 (md5('scale')::uuid,'demo','example','scale',array['전혀 그렇지 않다','그렇지 않다','보통이다','그렇다','매우 그렇다'])`);
    await expect(
      db.exec("update questions set correct_index=1 where kind='scale'"),
    ).rejects.toThrow(/check constraint/);
    const host = async (action: string, room?: string, id?: string) =>
      (
        await db.query<{
          v: {
            id: string;
            room: string;
            responses: string[];
            history: { responses: string[] }[];
          };
        }>("select manage_room($1,md5('text')::uuid,false,$2,$3,60) v", [
          action,
          room ?? null,
          id ?? null,
        ])
      ).rows[0].v;
    const { room } = await host("resume");
    const { id } = await host("start", room);
    await db.exec("set role anon");
    const reply = (s: string, seen = id) =>
      db.query("select room_ballot($1,md5('v')::uuid,$2,null,$3) v", [
        room,
        seen,
        s,
      ]);
    await expect(reply("   ")).rejects.toThrow(/invalid response/);
    await expect(reply("x".repeat(501))).rejects.toThrow(/invalid response/);
    await expect(reply("wrong", room)).rejects.toThrow(/invalid response/);
    await expect(
      db.query("select room_ballot($1,md5('v')::uuid,$2,0)", [room, id]),
    ).rejects.toThrow(/invalid choice/);
    const result = await reply("  sample text!  ");
    expect(result.rows[0]).toMatchObject({ v: { mine: 0 } });
    expect(JSON.stringify(result.rows)).not.toContain("sample text");
    await reply("duplicate");
    await expect(db.query("select poll_responses($1)", [id])).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("set role authenticated");
    expect((await host("close", room, id)).responses).toEqual([
      "  sample text!  ",
    ]);
    await db.exec("set role anon");
    await expect(reply("late")).rejects.toThrow(/invalid response/);
    await db.exec("set role authenticated");
    const retry = await host("retry", room, id);
    expect(retry.responses).toEqual([]);
    expect(retry.history[0].responses).toEqual(["  sample text!  "]);
  } finally {
    await db.close();
  }
}, 30000);

it("restores final free text after automatic advance without a host refresh", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await db.exec(`set role authenticated;set app.method='password';set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,kind,options) select md5(i::text)::uuid,'demo',i::text,'text','{}' from generate_series(1,2)i;
 insert into question_groups(id,name,question_ids) values(md5('g')::uuid,'demo',array[md5('1')::uuid,md5('2')::uuid]);`);
    const host = async (action: string, room?: string, poll?: string) =>
      (
        await db.query<{ v: { room: string; id: string } }>(
          "select manage_room($1,md5('g')::uuid,true,$2,$3,10,false,true,array[md5('1')::uuid,md5('2')::uuid]) v",
          [action, room ?? null, poll ?? null],
        )
      ).rows[0].v;
    const { room } = await host("resume");
    const first = await host("start", room);
    await expect(host("review", room, first.id)).rejects.toThrow();
    await db.exec("set role anon");
    await db.query(
      "select room_ballot($1,md5('v')::uuid,$2,null,'last answer')",
      [room, first.id],
    );
    await db.exec(
      "reset role; update live_polls set deadline=clock_timestamp();set role anon",
    );
    await db.query("select room_ballot($1,md5('v')::uuid)", [room]);
    await db.exec("set role authenticated");
    const last = await host("resume", room);
    await host("close", room, last.id);
    expect(await host("resume", room)).toMatchObject({
      id: last.id,
      remaining: 0,
    });
    const summary = await host("review", room, last.id);
    expect(summary).toMatchObject({
      review: [
        { responses: ["last answer"], counts: { 0: 1 } },
        { responses: [] },
      ],
    });
    expect(await host("resume", room)).toEqual(summary);
    await db.exec("set role anon");
    await expect(host("resume", room)).rejects.toThrow(/permission denied/);
    await db.exec(
      "set role authenticated;select set_config('app.uid',md5('2'),false)",
    );
    await expect(host("resume", room)).rejects.toThrow();
    await expect(db.query("select group_review(null)")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      db.query("select manage_room_live('resume',null,true)"),
    ).rejects.toThrow(/permission denied/);
  } finally {
    await db.close();
  }
}, 30000);

it("archives independent named copies, six-digit codes and owner-only results", async () => {
  const db = new PGlite();
  try {
    await setup(db);
    await db.exec(`set role authenticated;set app.method='password';set app.provider='email';
 select set_config('app.uid',md5('1'),false);
 insert into questions(id,course,prompt,options,correct_index) values(md5('q')::uuid,'course','original',array['a','b'],0)`);
    const run = async (
      action: string,
      room?: string,
      poll?: string,
      title?: string,
    ) =>
      (
        await db.query<{ v: { id: string; room: string; code: string } }>(
          "select manage_quiz($1,md5('q')::uuid,false,$2,$3,60,true,false,null,$4) v",
          [action, room ?? null, poll ?? null, title ?? null],
        )
      ).rows[0].v;
    const { room, code } = await run("resume");
    expect(code).toMatch(/^\d{6}$/);
    await db.exec("update questions set prompt='edited',correct_index=1");
    const live = await run("start", room, undefined, "Class A");
    expect(live).toMatchObject({
      prompt: "original",
      correct: 0,
      title: "Class A",
    });
    await expect(run("results", room)).rejects.toThrow();
    await db.exec("set role anon");
    expect((await db.query("select join_room($1) id", [code])).rows[0]).toEqual(
      { id: room },
    );
    await db.query("select room_ballot($1,md5('student')::uuid,$2,1)", [
      room,
      live.id,
    ]);
    await expect(run("rooms")).rejects.toThrow(/permission denied/);
    await db.exec("set role authenticated");
    await db.exec("select set_config('app.uid',md5('2'),false)");
    await expect(run("close_entry", room)).rejects.toThrow();
    await db.exec("select set_config('app.uid',md5('1'),false)");
    expect(await run("close_entry", room)).toMatchObject({
      entry_closed: true,
      participants: 1,
    });
    await db.exec("set role anon");
    await expect(run("close_entry", room)).rejects.toThrow();
    expect((await db.query("select join_room($1) id", [code])).rows[0]).toEqual(
      { id: null },
    );
    for (const [fn, id] of [
      ["room_ballot", room],
      ["respond_poll", live.id],
    ]) {
      expect(
        (await db.query("select " + fn + "($1,md5('late')::uuid) v", [id]))
          .rows[0],
      ).toMatchObject({ v: { entry_closed: true, remaining: 0 } });
    }
    expect(
      (await db.query("select room_ballot($1,md5('student')::uuid) v", [room]))
        .rows[0],
    ).toMatchObject({ v: { mine: 1 } });
    await db.exec("set role authenticated");
    await run("close", room, live.id);
    await run("finish", room, live.id);
    const next = await run("resume");
    expect(next.room).not.toBe(room);
    expect(next.code).not.toBe(code);
    expect(await run("rooms")).toMatchObject([{ name: "Class A", id: room }]);
    expect(await run("results", room)).toMatchObject({
      review: [{ prompt: "original", counts: { 1: 1 }, correct: 0 }],
    });
    await db.exec("select set_config('app.uid',md5('2'),false)");
    expect(await run("rooms")).toEqual([]);
    await expect(run("results", room)).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 30000);
