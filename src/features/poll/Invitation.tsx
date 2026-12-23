import { createPortal } from "react-dom";
import type { useClassroom } from "./useClassroom";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Activity, Copy, QrCode, X } from "lucide-react";
import { Button } from "../../components/ui/button";

export function Invitation({
  locked,
  busy,
  closeEntry,
  screen,
  start,
  participants,
  canStart,
  failed,
  room,
  code,
  en,
}: {
  locked: boolean;
  busy: boolean;
  closeEntry: () => void;
  screen: ReturnType<typeof useClassroom>;
  start?: () => void;
  participants?: number;
  canStart: boolean;
  failed: boolean;
  room: string;
  code: string;
  en: boolean;
}) {
  const [showQR, setQR] = useState(false);
  const [copied, copy] = useState(false);
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const url =
    import.meta.env.VITE_STUDENT_URL ||
    new URL("student.html", location.href).href;
  const link = url + "#room/" + room;
  const formatted =
    code.slice(0, code.length / 2) + " " + code.slice(code.length / 2);
  function project() {
    setQR(!start);
    screen.open();
  }
  const admission = locked ? (
    <strong className="accent" role="status">
      {t("입장 마감됨", "Entry closed")}
    </strong>
  ) : (
    <Button variant="outline" disabled={busy} onClick={closeEntry}>
      {t("입장 마감", "Close entry")}
    </Button>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {!locked && (
          <Button className="px-2 text-sm grow" onClick={project}>
            <QrCode />
            {t("참여코드/QR코드 보여주기", "Show code / QR")}
          </Button>
        )}{" "}
        {admission}
      </div>
      <details hidden={locked}>
        <summary className="cursor-pointer text-sm accent">
          {t("참여 링크", "Join link")} · {formatted}
        </summary>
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
      </details>
      {start && screen.blocked && (
        <p role="alert">
          {t(
            "팝업을 허용하고 다시 눌러 주세요.",
            "Allow pop-ups and try again.",
          )}
        </p>
      )}
      {screen.target &&
        (start || showQR) &&
        createPortal(
          <div
            className="join-screen"
            role="dialog"
            aria-label={t("학생 참여", "Join poll")}
          >
            <div className="absolute right-4 top-3 flex gap-2 items-center">
              {screen.target.ownerDocument.fullscreenEnabled && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    const doc = screen.target?.ownerDocument;
                    if (!doc) return;
                    try {
                      if (doc.fullscreenElement) await doc.exitFullscreen();
                      else await doc.documentElement.requestFullscreen();
                    } catch {
                      /* The classroom window remains usable without fullscreen. */
                    }
                  }}
                >
                  {t("전체 화면", "Full screen")}
                </Button>
              )}
              {!locked && admission}
              {start && (
                <div className="grid gap-1 text-center">
                  <span>
                    {t("QR 참여자", "Joined")} {participants ?? "—"}
                    {t("명", "")}
                  </span>
                  <Button
                    disabled={!canStart}
                    onClick={() => {
                      start();
                    }}
                  >
                    {t("시작하기", "Start")}
                  </Button>
                </div>
              )}
              <Button
                variant="outline"
                onClick={() => (start ? screen.close() : setQR(false))}
              >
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
              <h1 className="flex items-center gap-3">
                <Activity
                  aria-hidden="true"
                  className="bg-[#224F9E] text-white rounded-xl p-1.5 size-12"
                />
                ClassPulse
              </h1>
              {locked ? (
                <h2 className="text-4xl font-bold">
                  {t("신규 입장이 마감되었습니다.", "Entry is closed.")}
                </h2>
              ) : (
                <>
                  {" "}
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
                  <strong>
                    {url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                  </strong>
                  <b className="font-mono tracking-wide">{formatted}</b>
                </>
              )}
            </div>
          </div>,
          screen.target,
        )}
    </>
  );
}
