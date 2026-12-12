"use client";
import { getAndRedirectToAuthUrl } from "@/api/Auth";
import { handleFormSubmit } from "@/api/Form";
import { formatUnixTime, formatUnixTimeDifference } from "@/api/utils/Time";
import { useActionState, useEffect, useState } from "react";
export const Container = ({
  isLoggedIn,
  calendars,
}: {
  isLoggedIn: boolean;
  calendars: { id: string; name: string }[];
}) => {
  const [verifyButtonIsPressed, setVerifyButtonIsPressed] = useState(false);
  const [state, formAction, isPending] = useActionState(handleFormSubmit, null);
  const [showError, setShowError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [fileAdded, setFileAdded] = useState(false);
  useEffect(() => {
    setShowError(state?.error ?? null);
    setShowSuccess(state?.success ?? false);
  }, [state]);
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
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-screen bg-zinc-950 text-zinc-200 p-2">
      <div className="border border-zinc-800 w-full max-w-250 rounded-xl  shadow-lg bg-zinc-900">
        <div className="p-3 border-b border-zinc-700">
          <h3 className="text-lg ">Tallenna työvuorot kalenteriin</h3>
        </div>
        <div className="p-2 flex flex-col gap-2">
          <div className="flex justify-between  bg-zinc-900 p-2 py-3 rounded-xl shadow-lg border border-zinc-800">
            {isLoggedIn ? (
              <>
                <p>Yhteys Googleen kunnossa</p>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="size-6 text-emerald-800"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  />
                </svg>
              </>
            ) : (
              <>
                <div className="flex gap-2 items-center">
                  <p>Ei yhteyttä Googleen</p>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="size-6 text-rose-800"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                    />
                  </svg>
                </div>
                <button
                  disabled={verifyButtonIsPressed}
                  onClick={() => handleVerifyButtonClick()}
                  className="bg-sky-800 rounded-xl p-1 flex gap-2 items-center cursor-pointer hover:bg-sky-900 transition disabled:bg-sky-800/80 disabled:text-zinc-500"
                >
                  Tunnistaudu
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
                      d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                    />
                  </svg>
                </button>
              </>
            )}
          </div>
          {showError && (
            <div className="border border-rose-800/20 bg-rose-800/10 p-2 rounded-xl text-zinc-400 flex justify-between">
              <p>{showError}</p>
              <svg
                onClick={() => setShowError(null)}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="size-6 text-rose-700 cursor-pointer transition hover:scale-125"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18 18 6M6 6l12 12"
                />
              </svg>
            </div>
          )}
          {showSuccess && (
            <div className="border border-emerald-800/20 bg-emerald-800/10 p-2 rounded-xl text-zinc-200 flex justify-between">
              <p>Työvuorojen tallentaminen onnistui</p>
              <svg
                onClick={() => setShowSuccess(false)}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="size-6 text-emerald-700 cursor-pointer transition hover:scale-125"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18 18 6M6 6l12 12"
                />
              </svg>
            </div>
          )}
          <form action={formAction}>
            <div>
              <div className="p-2 rounded-xl shadow-lg">
                <label className="text-xs" htmlFor="">
                  Valitse työvuorolista
                </label>
                <input
                  onChange={() => setFileAdded(true)}
                  disabled={!isLoggedIn}
                  type="file"
                  name="pdf"
                  id=""
                  className="border border-zinc-800 w-full rounded-xl bg-zinc-900 file:bg-zinc-800 file:p-2 cursor-pointer hover:bg-zinc-800 transition
                disabled:bg-zinc-900/60
                disabled:text-zinc-600
                disabled:border-zinc-800
                disabled:cursor-not-allowed
                disabled:file:bg-zinc-800/70
                disabled:file:text-zinc-500
                disabled:file:border-zinc-800
                disabled:file:cursor-not-allowed"
                />
              </div>
              <div className="p-2 rounded-xl shadow-lg">
                <label className="text-xs" htmlFor="">
                  Valitse kalenteri
                </label>
                <select
                  disabled={!isLoggedIn}
                  name="calendar"
                  id=""
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-2 transition hover:bg-zinc-800 cursor-pointer
                  disabled:cursor-not-allowed
                  disabled:border-zinc-800
                  disabled:bg-zinc-900/60
                  disabled:text-zinc-600"
                >
                  {!isLoggedIn && <option>Ei valittua kalenteria.</option>}
                  {calendars &&
                    calendars.map((calendar) => (
                      <option key={calendar.id} value={calendar.id}>
                        {calendar.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="p-2">
              <button
                type="submit"
                disabled={isPending || !isLoggedIn || !fileAdded}
                className="p-2 cursor-pointer bg-sky-900 hover:bg-sky-950 transition w-full rounded-xl flex justify-between items-center disabled:hover:cursor-not-allowed disabled:bg-sky-950 disabled:text-zinc-400"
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
                    className="size-5"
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
          {state?.workDays && (
            <div className="p-2 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
              {state.workDays.map((workDay) => (
                <div
                  key={workDay.day}
                  className="border border-zinc-800 rounded-xl shadow-lg p-2 text-center flex flex-col items-center gap-1 h-fit"
                >
                  <h2 className="text-xl border-b border-zinc-700">
                    {workDay.day}
                  </h2>
                  <p className="text-xs">{workDay?.identifier}</p>
                  <p className="text-xs">{workDay?.summary}</p>
                  {workDay.details?.start && workDay.details.end && (
                    <div className="flex flex-col items-center pt-2  border-t border-zinc-800">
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
                      <p>{`(${formatUnixTimeDifference(workDay.details.start, workDay.details.end)})`}</p>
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
                          <span className="text-nowrap">{`(${(workDay.details.lunchBreak.end - workDay.details.lunchBreak.start) / 60} min)`}</span>
                        </p>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
