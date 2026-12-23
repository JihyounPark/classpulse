import { useEffect, useRef, useState } from "react";
export function useClassroom(en: boolean) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const popup = useRef<Window | null>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [blocked, block] = useState(false);
  useEffect(
    () => () => {
      popup.current?.close();
    },
    [],
  );
  function open() {
    let w = popup.current;
    if (!w || w.closed) {
      w = window.open("", "_blank", "width=1280,height=720");
      if (!w) {
        block(true);
        return;
      }
      block(false);
      popup.current = w;
      const doc = w.document;
      doc.title = "ClassPulse · " + t("강의실 스크린", "Classroom");
      doc.documentElement.lang = en ? "en" : "ko";
      doc.documentElement.className = document.documentElement.className;
      document
        .querySelectorAll("link[rel=stylesheet],link[rel=icon],style")
        .forEach((el) => {
          if (
            el instanceof HTMLLinkElement &&
            el.rel === "stylesheet" &&
            el.sheet &&
            new URL(el.href).origin === location.origin
          ) {
            // The blank popup has no independent application document or route.
            const style = doc.createElement("style");
            style.textContent = Array.from(
              el.sheet.cssRules,
              (rule) => rule.cssText,
            ).join("\n");
            doc.head.append(style);
          } else doc.head.append(el.cloneNode(true));
        });
      doc.body.style.margin = "0";
      const container = doc.createElement("div");
      doc.body.append(container);
      setTarget(container);
      w.addEventListener("pagehide", () => {
        if (popup.current === w) {
          popup.current = null;
          setTarget(null);
        }
      });
    }
    w.scrollTo(0, 0);
  }
  function close() {
    popup.current?.close();
    popup.current = null;
    setTarget(null);
    block(false);
  }
  return { open, close, target, blocked };
}
