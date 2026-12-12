import { verifySessionIsActive } from "@/api/Session";
import { getGoogleCalendars } from "@/api/Calendar";
import { connection } from "next/server";
import { Container } from "./components/Container";
export const instant = false;
export default async function Home() {
  await connection();
  // TARKISTETAAN ONKO SESSIO AKTIIVINEN ALUSSA
  const isLoggedIn = await verifySessionIsActive();
  const calendars = isLoggedIn ? await getGoogleCalendars() : [];
  return (
    <div className="h-full min-h-screen flex flex-col gap-2 bg-zinc-950 text-zinc-200 p-2">
      <Container isLoggedIn={isLoggedIn} calendars={calendars} />
    </div>
  );
}
