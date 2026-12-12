"use server";
import { WorkDay } from "./../types/Day";
import { PDFParse } from "pdf-parse";
// Selainkäytössä worker täytyy määrittää erikseen
PDFParse.setWorker(
  "https://cdn.jsdelivr.net/npm/pdf-parse@latest/dist/pdf-parse/web/pdf.worker.min.mjs",
);
import { saveToGoogleCalendar } from "./Calendar";
import { createUnixTimeStamp, formatUnixTimeDifference } from "./utils/Time";

type FormState = {
  error?: string;
  success?: boolean;
  workDays?: WorkDay[];
} | null;

export const handleFormSubmit = async (
  state: FormState,
  formData: FormData,
): Promise<FormState> => {
  try {
    const pdf = formData.get("pdf") as File | null;
    const calendarId = formData.get("calendar") as string | null;
    // TEHDÄÄN TARKISTUKSIA
    if (!pdf || pdf.size === 0) throw new Error("Pdf-tiedosto vaaditaan");
    if (!calendarId) throw new Error("Kalenterin valinta vaaditaan");
    if (pdf.type !== "application/pdf")
      throw new Error("Pdf-tiedosto vaaditaan");
    if (pdf.size >= 55555) throw new Error("Pdf-tiedosto on liian suuri");
    // LUODAAN PDF-PARSESTA PARSERI
    const parser = new PDFParse({ data: await pdf.arrayBuffer() });
    // "PALAUTUSLAATIKKO" KÄSITELLYILLE PÄIVILLE
    let readyWorkDays: WorkDay[] = [];
    // HAETAAN PDF-TIEDOSTON SISÄLTÖ TEKSTINÄ
    const pdfText = (await parser.getText()).text;
    // ETSITÄÄN TEKSTISTÄ PÄIVÄMÄÄRIÄ MUODOSSA 11.12.2026 TAI 1.2.2026
    const foundDays = [...pdfText.matchAll(/\d{1,2}\.\d{1,2}\.\d{4}/g)]
      .map((match, index, allMatches) => {
        // KÄSITELLÄÄN OSUMA KERRALLAAN
        // MATCH = NYKYINEN OSUMA, INDEX = NYKYISEN OSUMAN JÄRJESTYSLUKU, ALLMATCHES = KAIKKI OSUMAT TAULUKOSSA
        const startIndex = match.index; // OSUMAN ALKU TEKSTISTÄ
        const endIndex =
          allMatches[index + 1]?.index ??
          pdfText.lastIndexOf("TYÖPÄIVÄN SISÄLTÖ"); // SEURAAVAN OSUMAN ALKU TAI VIIMEISIN "TYÖPÄIVÄN SISÄLTÖ" -MERKKIJONO TEKSTISTÄ
        // PILKOTAAN OSUMIEN VÄLIIN JÄÄVÄ TEKSTI
        const textContent = pdfText.slice(startIndex, endIndex);
        // ETSITÄÄN PILKOTUSTA TEKSTISTÄ VUOROTUNNISTEITA KUTEN AIK-13....MEK-133, EARATA, HSL
        const identifier =
          textContent.match(/([A-ZÅÄÖ]{3}-[A-Z0-9]{1,3}|[A-ZÅÄÖ]{3,5})/)?.[0] ??
          null;
        // SÄILYTETÄÄN VAIN RIVIT, JOTKA ALKAVAT KELLONAJALLA (ELI ON MEILLE HYÖDYLLISTÄ)
        const rowsWithTimes = textContent
          .replace(/(\d{2}:\d{2}\s-\s\d{2}:\d{2})/g, "\n$1")
          .split("\n")
          .filter((line) => /^\d{2}:\d{2}\s-\s\d{2}:\d{2}/.test(line));
        return {
          day: match[0], // OSUMA (11.12.2026)
          identifier: identifier,
          content: rowsWithTimes,
        };
      })
      // SUODATETAAN POIS PÄIVÄT, JOISSA EI OLE MITÄÄN TUNNISTETTA (ELI VAIKKA 14.12.2026 - 27.12.2026 TURHAAN LÖYDETYT (KERTOO AJANJAKSON TYÖVUOROLISTASSA, EI TYÖPÄIVIEN SISÄLTÖÄ))
      .filter((foundDay) => foundDay.identifier);
    // LUODAAN VIRHE, JOS (työ)PÄIVIÄ EI LÖYTYNYT
    if (foundDays.length == 0) throw new Error("Työpäiviä ei löytynyt.");
    // KÄSITELLÄÄN YKSITTÄINEN LÖYTYNYT PÄIVÄ
    for (let foundDay of foundDays) {
      // TARKISTETAAN, ONKO TYÖPÄIVÄLLÄ SISÄLTÖÄ
      if (!foundDay.identifier) continue;
      if (foundDay.content.length === 0) {
        // EI SISÄLTÖÄ > OHITETAAN
        readyWorkDays.push({
          day: foundDay.day,
          identifier: foundDay.identifier,
        });
        continue;
      }
      // foundDay.content = TAULUKKO MERKKIJONOJA, JOTKA ALKAA KELLON AJOILLA
      // VUORON ALKU = TAULUKON ENSIMMÄINEN KELLONAIKA
      // VUORON LOPPU = TAULUKON VIIMEINEN KELLONAIKA
      // ETSITÄÄN KELLONAJAT

      const workdayStartTime = foundDay.content[0].match(/\d{2}:\d{2}/)?.[0];
      const workdayEndTime = foundDay.content
        .at(-1)
        ?.match(/.*(\d{2}:\d{2})/)?.[1];
      // TARKISTETAAN LÖYTYIKÖ KELLONAJAT
      if (!workdayStartTime || !workdayEndTime) {
        // EI LÖYTYNYT > OHITETAAN
        continue;
      }

      // MUOTOILLAAN RIVIT LUETTAVAKSI
      foundDay.content = foundDay.content.map((row) => {
        return row
          .replace(/(.*)(Siirtymä kävellen).*/, "$1 [$2]")
          .replace(
            /(.*)(Aloitusaika ja siirtyminen muulla autolla).*/,
            "$1 [Siirtyminen pikku-autolla]",
          )
          .replace(/(.*)(Aloitusaika).*/, "$1 [$2]")
          .replace(/(.*)(Ptau muunnettu työajaksi).*/, "$1 [$2]")
          .replace(/(.*)(Lopetusaika).*/, "$1 [$2]")
          .replace(/(.*)(Siirtymän odotus \(p\)).*/, "$1 [Siirtymä odotus (p)]")
          .replace(/(.*)(Siirtymän odotus).*/, "$1 [$2]")
          .replace(/(.*)(Ruokatauko).*/, "$1 [$2]")
          .replace(/(.*)(Varallaoloaika).*/, "$1 [$2]")
          .replace(/(.*)(Koulutus).*/, "$1 [$2]")
          .replace(/(.*)(Auto varikolle).*/, "$1 [$2]")
          .replace(/(.*)(Auto varikolta).*/, "$1 [$2]")
          .replace(/(.*)(Siirtymä matkustajana).*/, "$1 [$2]")
          .replace(
            /(.*)(Siirtyminen muulla autolla).*/,
            "$1 [Siirtyminen pikku-autolla]",
          )
          .replace(/(.*)(Matkustus vuorolla \d{3}).*/, "$1 [$2]")
          .replace(/CAR\s\d{3}\s/, "")
          .replace(/(.*)(\d{3})(.*)(?!.*\d{3})/, "$1[Vuoro : $2]$3")
          .replace(/(.*)(Linja-ajoa).*/, "$1 [$2]")
          .replaceAll("\t", "");
      });
      // HAETAAN AJETUT LINJAT
      const foundLines = foundDay.content.flatMap(
        (row) =>
          row.match(/(?<!:|\[.*|d)[345679]\d{1,2}?[ANVBK]?(?!\d)/g) ?? [],
      );
      // ETSITÄÄN ONKO TYÖPÄIVÄSSÄ MERKITTYÄ RUOKATAUKOA
      // "PALAUTUSLAATIKKO" RUOKATAULLE
      let lunchBreak: { start: number; end: number } | undefined = undefined;
      const lunchBreakLine = foundDay.content.find((line) =>
        line.includes("Ruokatauko"),
      );
      if (lunchBreakLine) {
        const match = lunchBreakLine.match(/(\d{2}:\d{2}).*(\d{2}:\d{2})/);
        if (match) {
          // RUOKATAUKO LÖYTYNYT, LISÄTÄÄN ENSIMMÄISEKSI RIVIKSI TIETO TÄSTÄ
          foundDay.content.unshift(
            `Työpäivän pituus ${formatUnixTimeDifference(createUnixTimeStamp(foundDay.day, workdayStartTime), createUnixTimeStamp(foundDay.day, workdayEndTime))}\nRuokatauon pituus ${formatUnixTimeDifference(createUnixTimeStamp(foundDay.day, match[1]), createUnixTimeStamp(foundDay.day, match[2]))}\n`,
          );
          // TALLENNETAAN SE "PALAUTUSLOKEROON" MYÖHEMPÄÄ KÄYTTÖÄ VARTEN
          lunchBreak = {
            start: createUnixTimeStamp(foundDay.day, match[1]),
            end: createUnixTimeStamp(foundDay.day, match[2]),
          };
        }
      }
      const readyWorkDay: WorkDay = {
        day: foundDay.day,
        summary: [...new Set(foundLines)].join(" | ") || "Työvuoro",
        identifier: foundDay.identifier,
        description: foundDay.content.join("\n\n").trim(),
        details: {
          start: createUnixTimeStamp(foundDay.day, workdayStartTime),
          end: createUnixTimeStamp(foundDay.day, workdayEndTime),
          lunchBreak,
        },
      };
      readyWorkDays.push(readyWorkDay);
    }
    await saveToGoogleCalendar(readyWorkDays, calendarId);
    return { success: true, workDays: readyWorkDays };
  } catch (error: any) {
    if (error instanceof Error) {
      return {
        error: error.message,
      };
    }
    return {
      error: "tuntematon virhe",
    };
  }
};
