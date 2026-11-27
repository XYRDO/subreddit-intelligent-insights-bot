import ExcelJS from 'exceljs';

async function verify() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile('./data/XiaomiGlobal_Master_2026_Nov_Dec.xlsx');
  
  console.log("=== REGIONAL DEMOGRAPHICS TAB ===");
  const regSheet = wb.getWorksheet('Regional Demographics');
  regSheet.eachRow((r, i) => {
    if (i <= 8) {
      console.log(`Row ${i}: [${r.getCell(1).value}] "${(r.getCell(2).value?.text || '').slice(0, 32)}"`);
      console.log(`  -> 1: ${r.getCell(4).value} (${r.getCell(5).value}) | 2: ${r.getCell(6).value} (${r.getCell(7).value}) | 3: ${r.getCell(8).value} (${r.getCell(9).value}) | Others: ${r.getCell(10).value}`);
    }
  });

  console.log("\n=== TOP COMMENTS TAB ===");
  const comSheet = wb.getWorksheet('Top Comments & Discourse');
  console.log(`Total comment rows in sheet: ${comSheet.rowCount - 1}`);
  comSheet.eachRow((r, i) => {
    if (i > 1 && i <= 6) {
      console.log(`- [${r.getCell(1).value}] ${r.getCell(3).value?.text || r.getCell(3).value} (${r.getCell(4).value} votes) [${r.getCell(5).value}]:`);
      console.log(`  "${(r.getCell(6).value || '').slice(0, 70)}..."`);
    }
  });
}

verify().catch(console.error);
