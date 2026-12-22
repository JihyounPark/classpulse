import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, QrCode, X } from "lucide-react";
import { Button } from "../../components/ui/button";

export function Invitation({
  start,
  participants,
  canStart,
  failed,
  room,
  code,
  en,
}: {
  start?: () => void;
  participants?: number;
  canStart: boolean;
  failed: boolean;
  room: string;
  code: string;
  en: boolean;
}) {
  const screen = useRef<HTMLDialogElement>(null);
  const entered = useRef(false);
  const starting = useRef(false);
  function leaveFullscreen() {
    if (
      entered.current &&
      document.fullscreenElement === document.documentElement
    )
      void document.exitFullscreen().catch(() => {});
    entered.current = false;
  }
  useEffect(() => () => leaveFullscreen(), []);
  useEffect(() => {
    if (starting.current && !start) screen.current?.close();
  }, [start]);
  const [copied, copy] = useState(false);
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const url =
    import.meta.env.VITE_STUDENT_URL ||
    new URL("student.html", location.href).href;
  const link = url + "#room/" + room;
  const formatted = code.slice(0, 5) + " " + code.slice(5);
  function project() {
    const el = screen.current;
    if (!el) return;
    starting.current = false;
    el.showModal();
    if (
      !document.fullscreenElement &&
      document.documentElement.requestFullscreen
    )
      document.documentElement
        .requestFullscreen()
        .then(() => {
          entered.current = true;
          if (!el.open) leaveFullscreen();
        })
        .catch(() => {});
  }
  return (
    <>
      <Button className="px-2 text-sm" onClick={project}>
        <QrCode />
        {t("참여코드/QR코드 보여주기", "Show code / QR")}
      </Button>
      <label>
        {t("학생 참여 링크", "Student link")}
        <input readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              copy(true);
            } catch {
              window.prompt(t("링크 복사", "Copy link"), link);
            }
          }}
        >
          <Copy />
          {copied ? t("복사 완료", "Copied") : t("링크 복사", "Copy link")}
        </Button>
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="accent underline text-sm"
        >
          {t("학생 화면 열기", "Open student view")}
        </a>
      </div>
      <dialog
        ref={screen}
        className="join-screen"
        aria-label={t("학생 참여", "Join poll")}
        onClose={leaveFullscreen}
      >
        <div className="absolute right-4 top-3 flex gap-2">
          {start && (
            <div className="grid gap-1 text-center">
              <span>
                {t("QR 참여자", "Joined")} {participants ?? "—"}
                {t("명", "")}
              </span>
              <Button
                disabled={!canStart}
                onClick={() => {
                  starting.current = true;
                  start();
                }}
              >
                {t("시작하기", "Start")}
              </Button>
            </div>
          )}
          <Button variant="outline" onClick={() => screen.current?.close()}>
            <X />
            {t("닫기", "Close")}
          </Button>
        </div>
        <div className="grid place-items-center gap-2 text-center">
          {failed && (
            <p role="alert">
              {t("연결을 확인하세요.", "Check your connection.")}
            </p>
          )}
          <h1>ClassPulse</h1>
          <QRCodeSVG
            value={link}
            level="M"
            marginSize={4}
            size={512}
            title={t("학생 참여 QR 코드", "Join QR code")}
          />
          <p>
            {t(
              "QR 코드를 스캔하거나 아래 주소에서 참여코드를 입력하세요.",
              "Scan the QR code or enter the code at this address.",
            )}
          </p>
          <strong>{url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</strong>
          <b className="font-mono tracking-wide">{formatted}</b>
        </div>
      </dialog>
    </>
  );
}
