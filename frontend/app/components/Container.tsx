"use client";

import { getAndRedirectToAuthUrl } from "@/api/Auth";
import { formatUnixTime, formatUnixTimeDifference } from "@/api/utils/Time";
import { verifyForm } from "@/api/Form";
import { Calendar } from "@/types/Calendar";
import { useState, useActionState, useEffect, startTransition } from "react";

export const Container = ({
  isLoggedIn,
  calendars,
}: {
  isLoggedIn: boolean;
  calendars: Calendar[];
}) => {
  const [verifyButtonIsPressed, setVerifyButtonIsPressed] = useState(false);
  const [showError, setShowError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState<string | null>(null);
  const [state, dispatchAction, isPending] = useActionState(verifyForm, null);

  /** KÄSITELLÄÄN TUNNISTAUTUMISEN ALOITUS */
  const handleVerifyButtonClick = async () => {
    // POISTETAAN PAINIKE KÄYTÖSTÄ
    setVerifyButtonIsPressed(true);
    // KUTSUTAAN PALVELIMELLA AJETTAVAA FUNKTIOTA, PYYDETÄÄN KIRJAUTUMISLINKKIÄ
    const err: { message: string } | undefined =
      await getAndRedirectToAuthUrl();

    if (err) {
      // NÄYTETÄÄN VIRHE SIVULLA
      setShowError(err.message);
      // AKTIVOIDAAN TUNNISTAUDU NAPPI UUDELLEN
      setVerifyButtonIsPressed(false);
    }
  };
  // KUUNNELLAAN STATEN VAIHTUMISTA (ELI LOMAKKEEN LÄHETYSFUNKTION PALAUTUSTA)
  useEffect(() => {
    if (!state?.success && state?.message) {
      setShowError(state.message);
      setShowSuccess(null);
    }
    if (state?.success && state.message) {
      setShowSuccess(state.message);
      setShowError(null);
    }
  }, [state]);

  // TARKISTETAAN SELAIMESSA MAKSIMIKOKO ENNEN SIIRTYMISTÄ SERVER-SIDE-FUNKTIOON
  const handleFormAction = (formdata: FormData) => {
    const pdf = formdata.get("pdf");
    if (
      !pdf ||
      !(pdf instanceof File) ||
      pdf.size === 0 ||
      pdf.size > 1 * 1024 * 1024 || // 1MB
      pdf.type != "application/pdf"
    ) {
      setShowSuccess(null);
      setShowError("Tarkista työvuorolista");
      return;
    }
    startTransition(() => {
      dispatchAction(formdata);
    });
  };
  return (
    <div className="border border-border rounded-xl shadow-lg bg-surface text-foreground ">
      <div className="border-b border-border p-2">
        <h2 className="text-xl">Tallenna työvuorot kalenteriin</h2>
      </div>
      <div className="flex flex-col space-y-3 p-2">
        <div className="pb-4">
          {/* SISÄÄNKIRJAUTUMISEN TILA*/}
          {isLoggedIn ? (
            <div className="flex justify-between items-center border border-border rounded-xl p-2 shadow-md shadow-background">
              <p>Yhteys Googleen kunnossa</p>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="size-6 text-success"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                />
              </svg>
            </div>
          ) : (
            <div className="flex justify-between items-center border border-border rounded-xl  shadow-md shadow-background p-2">
              <span className="flex gap-2">
                <p className="text-nowrap">Ei yhteyttä Googleen</p>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="size-6 text-error"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                  />
                </svg>
              </span>
              <button
                disabled={verifyButtonIsPressed}
                onClick={() => handleVerifyButtonClick()}
                className="flex gap-2 items-center bg-highlight/40 rounded-xl  cursor-pointer hover:bg-highlight/20 transition p-2
                disabled:cursor-not-allowed
                disabled:bg-highlight/20
                disabled:text-foreground/20
                "
              >
                {!verifyButtonIsPressed ? (
                  <>
                    Tunnistaudu
                    <span>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                        className="size-4"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25"
                        />
                      </svg>
                    </span>
                  </>
                ) : (
                  <>
                    Tunnistaudutaan
                    <div className="loader"></div>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
        {/* VIRHEEN NÄYTTÄMINEN */}
        {showError && (
          <div className="p-2 rounded-xl bg-error/20 text-error flex justify-between">
            <span className="flex gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="size-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                />
              </svg>
              <p>{showError}</p>
            </span>
            <svg
              onClick={() => setShowError(null)}
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="size-6 cursor-pointer hover:scale-150 transition"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18 18 6M6 6l12 12"
              />
            </svg>
          </div>
        )}{" "}
        {/* ONNISTUMISEN NÄYTTÄMINEN */}
        {showSuccess && (
          <div className="p-2 rounded-xl bg-success/20 text-success flex justify-between">
            <span className="flex gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="size-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                />
              </svg>
              <p>{showSuccess}</p>
            </span>
            <svg
              onClick={() => setShowSuccess(null)}
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="size-6 cursor-pointer hover:scale-150 transition"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18 18 6M6 6l12 12"
              />
            </svg>
          </div>
        )}
        <form action={handleFormAction}>
          {/* INPUTIT */}
          <div className="flex flex-col gap-2 ">
            <div className="flex flex-col w-full ">
              <label htmlFor="pdf" className="text-xs">
                Valitse työvuorolista
              </label>
              <input
                disabled={!isLoggedIn}
                type="file"
                name="pdf"
                id="pdf"
                className="border border-border rounded-xl  shadow-lg cursor-pointer transition hover:bg-background file:bg-background/60  file:p-2
                disabled:bg-background/50
                disabled:text-foreground/30
                disabled:cursor-not-allowed
                "
              />
            </div>
            <div className="flex flex-col w-full">
              <label htmlFor="calendar" className="text-xs">
                Valitse kalenteri
              </label>
              <select
                disabled={!isLoggedIn}
                name="calendar"
                id="calendar"
                className="p-2 border border-border rounded-xl  shadow-lg cursor-pointer transition hover:bg-background
                disabled:bg-background/50
                disabled:text-foreground/30
                disabled:cursor-not-allowed
                "
              >
                {isLoggedIn ? (
                  calendars.map((calendar) => (
                    <option key={calendar.id} value={calendar.id}>
                      {calendar.name}
                    </option>
                  ))
                ) : (
                  <option>Ei valittua kalenteria.</option>
                )}
              </select>
            </div>
          </div>
          {/* PAINIKE */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={!isLoggedIn || isPending}
              className="bg-highlight/30 p-2 rounded-xl cursor-pointer w-full transition hover:bg-highlight/20 flex justify-between
              disabled:cursor-not-allowed
              disabled:bg-highlight/10
              disabled:text-foreground/30
              "
            >
              Vie työvuorot kalenteriin
              {isPending ? (
                <div className="loader"></div>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="size-6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
                  />
                </svg>
              )}
            </button>
          </div>
        </form>
      </div>
      {state?.workDays && (
        <div className="p-2 w-full min-w-0 overflow-x-auto text-foreground/80">
          <div className="grid grid-cols-[repeat(7,minmax(160px,1fr))] min-w-full gap-2 items-stretch text-center italic text-xs uppercase pb-2">
            <div>Ma</div>
            <div>Ti</div>
            <div>Ke</div>
            <div>To</div>
            <div>Pe</div>
            <div>La</div>
            <div>Su</div>
          </div>
          <div className="grid grid-cols-[repeat(7,minmax(160px,1fr))] min-w-full gap-2 items-stretch">
            {state.workDays.map((workDay) => (
              <div
                key={workDay.day}
                className=" border border-border rounded-xl shadow-lg shadow-background/70 flex h-fit w-full"
              >
                <div className="border-r border-border p-2 h-full w-fit flex items-center justify-center my-auto ">
                  <p className="h-fit text-md text-nowrap [writing-mode:vertical-rl] rotate-180">
                    {workDay?.summary}
                  </p>
                </div>
                <div className="p-2 flex flex-col gap-2 text-center">
                  <h2 className="text-xl border-b border-zinc-700">
                    {workDay.day}
                  </h2>
                  <p className="text-xs">{workDay?.identifier}</p>
                  {workDay.details?.start && workDay.details.end && (
                    <div className="flex flex-col items-center">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                        className="size-5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                        />
                      </svg>
                      <p>{`${formatUnixTime(workDay.details.start)} - ${formatUnixTime(workDay.details.end)}`}</p>
                      <p className="text-xs">{`(${formatUnixTimeDifference(workDay.details.start, workDay.details.end)})`}</p>
                    </div>
                  )}
                  {workDay.details?.lunchBreak?.start &&
                    workDay.details?.lunchBreak?.end && (
                      <div className="flex flex-col items-center pt-2  border-t border-zinc-800">
                        <svg
                          stroke="currentColor"
                          fill="currentColor"
                          strokeWidth="0"
                          role="img"
                          viewBox="0 0 24 24"
                          height="1em"
                          width="1em"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path d="M6.619 13.59 1.444 8.427c-1.925-1.939-1.925-5.063 0-6.989l8.666 8.642-3.491 3.51m6.551-.42 8.51 8.49-1.76 1.74-8.48-8.48-8.502 8.48-1.741-1.74L13.12 9.739l-.25-.272a2.448 2.448 0 0 1 0-3.472L18.23.6l1.14 1.135-3.99 4.024 1.18 1.161 3.99-4.012 1.15 1.136-4.01 4 1.15 1.189 4.03-4.017L24 6.377l-5.4 5.353c-.95.96-2.51.96-3.46 0l-.27-.25z"></path>
                        </svg>
                        <p>
                          {`${formatUnixTime(workDay.details?.lunchBreak?.start)} - ${formatUnixTime(workDay.details?.lunchBreak?.end)} `}
                          <span className="text-nowrap text-xs">{`(${(workDay.details.lunchBreak.end - workDay.details.lunchBreak.start) / 60} min)`}</span>
                        </p>
                      </div>
                    )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
