// Client-side export helpers for tables and reports.
export type Row = Record<string, string | number | null | undefined>;

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const cell = (v: Row[string]) => (v === null || v === undefined ? "" : String(v));

export function toCsv(rows: Row[], columns?: string[]) {
  const cols = columns ?? Object.keys(rows[0] ?? {});
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [cols.map(esc).join(","), ...rows.map((r) => cols.map((c) => esc(cell(r[c]))).join(","))].join("\n");
}

export function exportCsv(filename: string, rows: Row[], columns?: string[]) {
  download(`${filename}.csv`, new Blob(["\ufeff" + toCsv(rows, columns)], { type: "text/csv;charset=utf-8" }));
}

/** Excel-compatible workbook (SpreadsheetML), opens directly in Excel / LibreOffice. */
export function exportExcel(filename: string, sheet: string, rows: Row[], columns?: string[]) {
  const cols = columns ?? Object.keys(rows[0] ?? {});
  const x = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const c = (v: Row[string]) =>
    typeof v === "number"
      ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>`
      : `<Cell><Data ss:Type="String">${x(cell(v))}</Data></Cell>`;
  const xml = `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/></Style></Styles>
<Worksheet ss:Name="${x(sheet.slice(0, 31))}"><Table>
<Row>${cols.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${x(h)}</Data></Cell>`).join("")}</Row>
${rows.map((r) => `<Row>${cols.map((k) => c(r[k])).join("")}</Row>`).join("\n")}
</Table></Worksheet></Workbook>`;
  download(`${filename}.xls`, new Blob([xml], { type: "application/vnd.ms-excel" }));
}

export async function exportPdf(filename: string, title: string, subtitle: string, rows: Row[], columns?: string[]) {
  const cols = columns ?? Object.keys(rows[0] ?? {});
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: cols.length > 6 ? "landscape" : "portrait", unit: "pt", format: "a4" });
  doc.setFontSize(14);
  doc.text(title, 40, 40);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(subtitle, 40, 56);
  autoTable(doc, {
    startY: 70,
    head: [cols],
    body: rows.map((r) => cols.map((k) => cell(r[k]))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [22, 42, 92] },
    margin: { left: 40, right: 40 },
  });
  doc.save(`${filename}.pdf`);
}
