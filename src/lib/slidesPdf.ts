// Footer wording for the downloaded slides PDF (pure, tested).
export const PDF_NOTICE = "For personal study only. Please do not share, copy, resell or post these files.";

export function pdfFooterLines(o: { first: string; surname: string; email: string; at: Date; timeZone: string }): [string, string] {
  const name = `${o.first} ${o.surname}`.trim() || "Student";
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: o.timeZone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(o.at);
  return [PDF_NOTICE, `Downloaded by ${name} · ${o.email} · ${when}`];
}
