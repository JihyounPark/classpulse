import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join } from "node:path";

const root = "dist";
for (const entry of ["index.html", "student.html", "students/index.html"]) {
  const html = readFileSync(join(root, entry), "utf8");
  if (!html.includes("/classpulse/assets/") || !html.includes('id="root"')) {
    throw Error("Missing Pages entry or base path: " + entry);
  }
}
function inspect(dir) {
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    const stat = lstatSync(file);
    if (stat.isSymbolicLink()) throw Error("Unexpected symlink in Pages artifact");
    if (stat.isDirectory()) {
      inspect(file);
      continue;
    }
    if (/\.(map|sql|env|pem|key|bak|zip|sqlite|db)$/i.test(name) || /^\.env(?:\.|$)/i.test(name)) {
      throw Error("Forbidden file type in Pages artifact");
    }
    if (!/\.(?:js|mjs|html|css|json|txt|svg)$/i.test(name)) continue;
    const text = readFileSync(file, "utf8");
    if (/sb_secret_[A-Za-z0-9_-]{16,}/.test(text)) {
      throw Error("Possible Supabase secret in Pages artifact");
    }
    for (const candidate of text.matchAll(/eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
      let payload;
      try {
        payload = JSON.parse(Buffer.from(candidate[1], "base64url").toString("utf8"));
      } catch {
        continue;
      }
      if (payload?.role === "service_role") throw Error("Service-role JWT in Pages artifact");
    }
  }
}
inspect(root);
console.log("Pages entries, base path and basic artifact secret checks passed.");
