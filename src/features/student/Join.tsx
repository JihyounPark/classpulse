import { useState } from "react";
import { ArrowRight, ChevronDown, Ticket } from "lucide-react";
import { Button } from "../../components/ui/button";
import { demoCode, checkCode } from "../../demo/join";
import type { Copy } from "../../i18n/messages";
export function Join({ t }: { t: Copy }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<"invalid" | "expired">();
  function update(value: string) {
    setCode(value);
    setError(undefined);
  }
  return (
    <>
      <h1>{t.title}</h1>
      <p>{t.hint}</p>
      <form
        className="mt-8"
        onSubmit={(event) => {
          event.preventDefault();
          const result = checkCode(code);
          if (result === "valid") location.hash = "/join";
          else {
            setError(result);
            document.getElementById("code")?.focus();
          }
        }}
      >
        <label className="font-semibold" htmlFor="code">
          {t.label}
        </label>
        <input
          id="code"
          autoComplete="off"
          inputMode="numeric"
          value={code}
          onChange={(e) => update(e.target.value)}
          aria-invalid={!!error}
          aria-describedby="error"
          placeholder={t.placeholder}
        />
        <div id="error" role="alert" className="text-red-700 dark:text-red-300">
          {error && t[error]}
        </div>
        <Button type="submit" className="w-full mt-4 min-h-14 text-lg">
          {t.join}
          <ArrowRight />
        </Button>
        <Button
          variant="ghost"
          className="accent w-full mt-2 text-sm"
          onClick={() => update(demoCode)}
        >
          <Ticket />
          {t.example} · {demoCode}
        </Button>
      </form>
      <details className="mt-5 border-t border-[var(--line)] pt-5 text-sm">
        <summary className="flex flex-wrap items-center justify-center gap-x-2 min-h-11 cursor-pointer">
          {t.staff}
          <span className="accent inline-flex items-center font-semibold">
            {t.login}
            <ChevronDown size={16} />
          </span>
        </summary>
        <p>{t.info}</p>
      </details>
    </>
  );
}
