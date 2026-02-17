import ExcelJS from "exceljs";
import { Response } from "express";

export interface ExcelColumn {
  header: string;
  key: string;
  width?: number;
}

export async function exportToExcel({
  res,
  sheetName,
  fileName,
  columns,
  data,
}: {
  res: Response;
  sheetName: string;
  fileName: string;
  columns: ExcelColumn[];
  data: any[];
}) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  // Set columns
  worksheet.columns = columns;

  // Add data
  data.forEach((row) => {
    worksheet.addRow(row);
  });

  // Style header row
  worksheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "4472C4" }, // blue background
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const finalFileName = `${fileName}_${today}.xlsx`;

  // Set response headers
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename=${finalFileName}`);

  // Write workbook to response
  await workbook.xlsx.write(res);
  res.end();
}
