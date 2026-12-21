import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
it("enforces approvals, account isolation, validation and persisted reads in PostgreSQL", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema auth; create role anon; create role authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method',current_setting('app.method'))),'app_metadata',jsonb_build_object('provider',current_setting('app.provider')))$$;
grant usage on schema auth to authenticated;
insert into auth.users select md5(i::text)::uuid from generate_series(1,3)i;`);
    await db.exec(
      readFileSync("supabase/migrations/20261221125257_questions.sql", "utf8"),
    );
    await db.exec(readFileSync("supabase/migrations/20261221130708_password.sql", "utf8"));
    await db.exec(`insert into instructors select md5(i::text)::uuid,true from generate_series(1,2)i;
set role anon;`);
    await expect(db.exec("select * from questions")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec(`set role authenticated; set app.method='password'; set app.provider='email'`);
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
    await asUser(2);
    expect(await read()).toEqual([]);
    await asUser(1);
    await db.exec(
      "reset role; update instructors set active=false; set role authenticated",
    );
    expect(await read()).toEqual([]);
    await expect(save(["a", "b"], "2")).rejects.toThrow(/row-level security/);
  } finally {
    await db.close();
  }
}, 30000);
