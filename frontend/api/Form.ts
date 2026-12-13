"use server";
import { extractText } from "unpdf";

import { FormState } from "@/types/Form";
import {
  createUnixTimeStamp,
  formatUnixTimeDifference,
} from "@/api/utils/Time";
import { WorkDay } from "@/types/Day";
import { saveToGoogleCalendar } from "@/api/Calendar";

/** LOMAKKEEN VERIFIONTI JA LÄHETYS BACKENDILLE*/
export const verifyForm = async (
  previousState: any,
  formData: FormData,
): Promise<FormState> => {
  try {
    // HAETAAN PDF JA CALENDAR -KENTÄT
    const pdf = formData.get("pdf");
    const calendarId = formData.get("calendar");
    // TARKISTETAAN ONKO PDF OIKEANLAINEN
    if (!pdf || !(pdf instanceof File) || pdf.type != "application/pdf")
      throw new Error("Pdf-tiedosto vaaditaan");
    // TARKISTETAAN KOKO (NEXT HYLKÄÄ AUTOMAATTISESTI 1MB SUUREMMAT, SAMA RAJA KÄYTTÖLIITTYMÄSSÄ, MUTTA TRUST NO-ONE)
    if (pdf.size > 1 * 1024 * 1024) throw new Error("Pdf-tiedosto liian suuri");
    // TARKISTETAAN ONKO KALENTERIN TUNNUS MUKANA
    if (!calendarId || typeof calendarId !== "string")
      throw new Error("Kalenterin tunnus vaaditaan");

    // SIIRRYTÄÄN VARMENTAMISESTA KÄSITTELYYN
    const workDays: WorkDay[] = await parsePdf(formData, calendarId);
    return {
      success: true,
      message: "Työvuorot lisätty kalenteriin",
      workDays: workDays,
    };
  } catch (error) {
    // PALAUTETAAN VIRHE SERVER-SIDE-FUNKTIOLTA KÄYTTÖLIITTYMÄÄN
    console.error("verifyForm: ", error);
    if (error instanceof Error) {
      return {
        success: false,
        message: error.message,
      };
    }
    return {
      success: false,
      message: "Tuntematon virhe tapahtunut",
    };
  }
};

/** KÄSITELLÄÄN TULLUT PDF, MUODOSTETAAN TYÖPÄIVÄT */
const parsePdf = async (formData: FormData, calendarId: string) => {
  try {
    // HAETAAN PDF
    const pdf = formData.get("pdf");
    if (!calendarId) throw new Error("Kalenterin tunnus eksynyt");
    if (!pdf) throw new Error("Pdf-tiedosto eksynyt");
    // MUUNNETAAN TEKSTIKSI
    const { text: pdfTextContent } = await extractText(pdf, {
      mergePages: true,
    });
    // "PALAUTUSLAATIKKO" KÄSITELLYILLE TYÖPÄIVILLE
    let workDays: WorkDay[] = [];
    // ETSITÄÄN LÖYTYNEET PÄIVÄT
    const foundWorkDays = [
      ...pdfTextContent.matchAll(/\d{1,2}\.\d{1,2}\.\d{4}/g),
    ]
      .map((match, index, allMatches) => {
        // KÄSITELLÄÄN OSUMA KERRALLAAN
        // MATCH = NYKYINEN OSUMA, INDEX = NYKYISEN OSUMAN JÄRJESTYSLUKU, ALLMATCHES = KAIKKI OSUMAT TAULUKOSSA
        const startIndex = match.index; // OSUMAN ALKU TEKSTISTÄ
        const endIndex =
          allMatches[index + 1]?.index ??
          pdfTextContent.lastIndexOf("TYÖPÄIVÄN SISÄLTÖ"); // SEURAAVAN OSUMAN ALKU TAI VIIMEISIN "TYÖPÄIVÄN SISÄLTÖ" -MERKKIJONO TEKSTISTÄ
        // PILKOTAAN OSUMIEN VÄLIIN JÄÄVÄ TEKSTI
        const textContent = pdfTextContent.slice(startIndex, endIndex);
        // ETSITÄÄN PILKOTUSTA TEKSTISTÄ VUOROTUNNISTEITA KUTEN AIK-13....MEK-133, EARATA, HSL
        const identifier =
          textContent.match(
            /([A-ZÅÄÖ]{3}-[A-Z0-9]{1,3}|TVP|VAP|PEV|VLA|TAV|[A-ZÅÄÖ]{3,5})/,
          )?.[0] ?? null;
        // SÄILYTETÄÄN VAIN RIVIT, JOTKA ALKAVAT KELLONAJALLA (ELI ON MEILLE HYÖDYLLISTÄ)
        const rowsWithTimes = textContent
          .replace(/(\d{2}:\d{2}\s-\s\d{2}:\d{2})/g, "\n$1")
          .split("\n")
          .filter((line) => /^\d{2}:\d{2}\s-\s\d{2}:\d{2}/.test(line));
        return {
          day: match[0], // OSUMA (11.12.2026)
          identifier: identifier,
          content: rowsWithTimes.map((row) => {
            return row
              .replace(/(.*)(Siirtymä kävellen).*/, "$1 [$2]")
              .replace(
                /(.*)(Aloitusaika ja siirtyminen muulla autolla).*/,
                "$1 [Siirtyminen pikku-autolla]",
              )
              .replace(/(.*)(Aloitusaika).*/, "$1 [$2]")
              .replace(/(.*)(Ptau muunnettu työajaksi).*/, "$1 [$2]")
              .replace(/(.*)(Lopetusaika).*/, "$1 [$2]")
              .replace(
                /(.*)(Siirtymän odotus \(p\)).*/,
                "$1 [Siirtymä odotus (p)]",
              )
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
          }),
        };
      })
      .filter((day) => day.identifier);
    // JOS PÄIVIÄ EI LÖYTYNYT, PALAUTETAAN VIRHE
    if (foundWorkDays.length === 0) throw new Error("Työpäiviä ei löytynyt");
    // TARKISTETAAN, ONKO TYÖPÄIVÄLLÄ SISÄLTÖÄ

    // DAY, IDENTIFIER, CONTENT ON KUNNOSSA
    // KÄYDÄÄN YKSITTÄINEN TYÖPÄIVÄ LÄPI
    for (let workDay of foundWorkDays) {
      // TARKISTETAAN, ONKO TYÖPÄIVÄLLÄ TUNNISTETTA
      if (!workDay.identifier) continue;
      // workDay.content = TAULUKKO MERKKIJONOJA, JOTKA ALKAA KELLON AJOILLA
      // VUORON ALKU = TAULUKON ENSIMMÄINEN KELLONAIKA
      // VUORON LOPPU = TAULUKON VIIMEINEN KELLONAIKA
      // ETSITÄÄN NÄMÄ KELLONAJAT
      const workdayStartTime = workDay?.content[0]?.match(/\d{2}:\d{2}/)?.[0];
      const workdayEndTime = workDay?.content
        .at(-1)
        ?.match(/.*(\d{2}:\d{2})/)?.[1];
      // TARKISTETAAN LÖYTYIKÖ KELLONAJAT
      if (!workdayStartTime || !workdayEndTime) {
        // EI LÖYTYNYT > OHITETAAN
        workDays.push({
          day: workDay.day,
          identifier: workDay.identifier,
        });
        continue;
      }

      // ETSITÄÄN ONKO TYÖPÄIVÄSSÄ MERKITTYÄ RUOKATAUKOA
      // "PALAUTUSLAATIKKO" RUOKATAULLE
      let lunchBreak: { start: number; end: number } | undefined = undefined;
      const lunchBreakLine = workDay.content.find((line) =>
        line.includes("Ruokatauko"),
      );
      if (lunchBreakLine) {
        const match = lunchBreakLine.match(/(\d{2}:\d{2}).*(\d{2}:\d{2})/);
        if (match) {
          // RUOKATAUKO LÖYTYNYT, LISÄTÄÄN ENSIMMÄISEKSI RIVIKSI TIETO TÄSTÄ
          workDay.content.unshift(
            `Työpäivän pituus ${formatUnixTimeDifference(createUnixTimeStamp(workDay.day, workdayStartTime), createUnixTimeStamp(workDay.day, workdayEndTime))}\nRuokatauon pituus ${formatUnixTimeDifference(createUnixTimeStamp(workDay.day, match[1]), createUnixTimeStamp(workDay.day, match[2]))}\n`,
          );
          // TALLENNETAAN SE "PALAUTUSLOKEROON" MYÖHEMPÄÄ KÄYTTÖÄ VARTEN
          lunchBreak = {
            start: createUnixTimeStamp(workDay.day, match[1]),
            end: createUnixTimeStamp(workDay.day, match[2]),
          };
        }
      }
      // HAETAAN AJETUT LINJAT
      const foundLines = workDay.content.flatMap(
        (row) =>
          row.match(/(?<!:|\[.*|d)[345679]\d{1,2}?[ANVBK]?(?!\d)/g) ?? [],
      );
      // VALMIS TYÖPÄIVÄ TAULUKKOOON MUITTEN SEKAAN
      workDays.push({
        day: workDay.day,
        summary: [...new Set(foundLines)].join(" | ") || "Työvuoro",
        identifier: workDay.identifier,
        description: workDay.content.join("\n\n").trim(),
        details: {
          start: createUnixTimeStamp(workDay.day, workdayStartTime),
          end: createUnixTimeStamp(workDay.day, workdayEndTime),
          lunchBreak,
        },
      });
    }
    // TYÖPÄIVÄT KILTISTI TAULUKOSSA
    // SIIRRYTÄÄN KÄSITTELEMISESTÄ TALLENTAMISEEN
    await saveToGoogleCalendar(workDays, calendarId);
    return workDays;
  } catch (error) {
    // VÄLITETÄÄN VIRHE ETEENPÄIN VERIFYFORM-FUNKTIOLLE
    throw error;
  }
};
