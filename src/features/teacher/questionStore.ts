export type Kind = "choice" | "scale" | "text";
export type Question = {
  kind?: Kind;
  id: string;
  course: string;
  topic: string;
  prompt: string;
  options: string[];
  correct_index: number | null;
};
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const client =
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) &&
  key?.startsWith("sb_publishable_")
    ? createClient(url, key, { auth: { detectSessionInUrl: false } })
    : null;
const fields = "id,course,topic,prompt,options,correct_index,kind";
function parseQuestion(q: Question) {
  if (
    !q ||
    ![q.id, q.course, q.topic, q.prompt].every((s) => typeof s === "string") ||
    !Array.isArray(q.options) ||
    (q.correct_index !== null &&
      (!Number.isInteger(q.correct_index) ||
        q.correct_index < 0 ||
        q.correct_index >= q.options.length)) ||
    !q.options.every((s) => typeof s === "string")
  )
    throw Error("Invalid question");
  return q;
}
export async function loadQuestions() {
  if (!client) throw Error("Missing configuration");
  const items: Question[] = [];
  for (;;) {
    const { data, error } = await client
      .from("questions")
      .select(fields)
      .order("created_at", { ascending: false })
      .order("id")
      .range(items.length, items.length + 99);
    if (error) throw error;
    items.push(...data.map(parseQuestion));
    if (data.length < 100) return items;
  }
}
export async function register(q: Question) {
  if (!client) throw Error("Missing configuration");
  const { data, error } = await client
    .from("questions")
    .insert(q)
    .select(fields)
    .single();
  if (error) {
    if (error.code !== "23505") throw error;
    const existing = await client
      .from("questions")
      .select(fields)
      .eq("id", q.id)
      .single();
    if (
      !existing.data ||
      existing.data.kind !== q.kind ||
      JSON.stringify(existing.data.options) !== JSON.stringify(q.options) ||
      existing.data.correct_index !== q.correct_index ||
      existing.data.prompt !== q.prompt ||
      existing.data.topic !== q.topic ||
      existing.data.course !== q.course
    )
      throw error;
    return parseQuestion(existing.data);
  }
  return parseQuestion(data);
}

export async function updateQuestion({ id, ...values }: Question) {
  if (!client) throw Error("Missing configuration");
  const { data, error } = await client
    .from("questions")
    .update(values)
    .eq("id", id)
    .select(fields)
    .single();
  if (error) throw error;
  return parseQuestion(data);
}
