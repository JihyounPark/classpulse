import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
export async function setup(db: PGlite) {
  await db.exec(`create schema auth; create role anon; create role authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method',current_setting('app.method'))),'app_metadata',jsonb_build_object('provider',current_setting('app.provider')))$$;
grant usage on schema auth to authenticated;
insert into auth.users select md5(i::text)::uuid from generate_series(1,3)i;`);
  await db.exec(
    readFileSync("supabase/migrations/20261221125257_questions.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261221130708_password.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261221135923_question_answers.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261222030845_live_poll.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261222031423_student_voting.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261222041038_question_groups.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261222044014_group_sessions.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261222045455_poll_rooms.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261222090000_poll_attempts.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261223040000_responses.sql", "utf8"),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/20261223065031_group_results.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261223155236_quiz_rooms.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261223155902_close_entry.sql", "utf8"),
  );
  await db.exec(`insert into instructors select md5(i::text)::uuid,true from generate_series(1,2)i;
set role anon;`);
}
