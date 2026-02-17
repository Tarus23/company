import { creditReportModel } from '../credit-report/credit-report.model';

export const createCreditReports = async ({
  leadId,
  clientId,
  customerId,
  calculatedIncome,
}: {
  leadId: string;
  clientId: string;
  customerId: string;
  calculatedIncome: number;
}) => {
  //const leadDetails = await leadsModel.getLeadById({ leadId, clientId });

  const credit_report = await creditReportModel.getCreditReport({
    customerId,
    clientId,
  });
  if (credit_report) {
    return '';
  }
  const liabilities: any = [
    { liabilityName: 'Auto', debit: 1000, credit: 1000 },
  ];
  let credit = 0;
  let debit = 0;
  liabilities.map((liability: any) => {
    credit = credit + liability.credit;
    debit = debit + liability.debit;
  });
  const obligation = debit - credit;
  const incomes: any = [calculatedIncome, calculatedIncome, calculatedIncome];
  let grossIncome = 0;
  incomes.map((income: any) => {
    grossIncome += income;
  });
  grossIncome = grossIncome / incomes.length;

  const netIncome = grossIncome - obligation;
  const foirScore = (obligation * 100) / grossIncome;

  const eligibileAmount = netIncome * 35 * 0.01;
  if (foirScore >= 50) {
    await creditReportModel.postCreditReport({
      leadId,
      eligibileAmount: 0,
      foirScore,
      customerId,
      grossIncome: incomes,
      liabilities,
      bandPercent: 35,
      clientId,
    });
  } else {
    await creditReportModel.postCreditReport({
      leadId,
      eligibileAmount,
      foirScore: foirScore || 35,
      customerId,
      liabilities,
      grossIncome: incomes,
      bandPercent: 23.4,
      clientId,
    });
  }
};

export function getSalaryDate(day: any) {
  // Use the current year and input day for the date
  const currentDate = new Date();
  currentDate.setDate(day);

  // Subtract one month
  const previousMonthDate = new Date(
    currentDate.setMonth(currentDate.getMonth() - 1),
  );

  // Get the previous month's day, month, and year
  const previousDay = previousMonthDate.getDate().toString().padStart(2, '0');
  const previousMonth = (previousMonthDate.getMonth() + 1)
    .toString()
    .padStart(2, '0'); // Month is 0-indexed
  const previousYear = previousMonthDate.getFullYear();

  // Format the date as DD-MM-YYYY
  const formattedDate = `${previousDay}-${previousMonth}-${previousYear}`;

  return formattedDate;
}

type RepaymentResult = {
  repaymentDate: string;
  daysDifference: number;
  approval_date: Date;
};

// export function getNextRepaymentDate(
//     salaryDate: number,
//     approvalDateStr?: string
// ): RepaymentResult {
//     const repaymentSlots = [1, 3, 5, 7, 10, 15, 20, 25, 30];
//     const approvalDate = approvalDateStr ? new Date(approvalDateStr) : new Date();

//     function formatDate(date: Date): string {
//         const dd = String(date.getDate()).padStart(2, '0');
//         const mm = String(date.getMonth() + 1).padStart(2, '0');
//         const yyyy = date.getFullYear();
//         return `${dd}-${mm}-${yyyy}`;
//     }

//     function getNextRepaymentSlot(day: number): number {
//         const nextSlot = repaymentSlots.find(slot => slot > day);
//         return nextSlot !== undefined ? nextSlot : repaymentSlots[0];
//     }

//     function getDateDiffInDays(date1: Date, date2: Date): number {
//         return Math.floor((date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24));
//     }

//     // First: Try next 2 months with proper repayment slot
//     for (let monthOffset = 1; monthOffset <= 2; monthOffset++) {
//         const slotDay = getNextRepaymentSlot(salaryDate);
//         const futureDate = new Date(approvalDate);
//         futureDate.setMonth(futureDate.getMonth() + monthOffset);
//         const repaymentDate = new Date(futureDate.getFullYear(), futureDate.getMonth(), slotDay);
//         const daysDiff = getDateDiffInDays(approvalDate, repaymentDate);

//         if (daysDiff >= 16 && daysDiff <= 45) {
//             return {
//                 repaymentDate: formatDate(repaymentDate),
//                 daysDifference: daysDiff,
//                 approval_date: approvalDate,
//             };
//         }
//     }

//     // Try 30th of current month (e.g., 30-Apr)
//     const april30 = new Date(approvalDate.getFullYear(), approvalDate.getMonth(), 30);
//     const april30Diff = getDateDiffInDays(approvalDate, april30);
//     if (april30Diff >= 16 && april30Diff <= 45) {
//         return {
//             repaymentDate: formatDate(april30),
//             daysDifference: april30Diff,
//             approval_date: approvalDate,
//         };
//     }

//     // Try 30th of next month (e.g., 30-May)
//     const may30 = new Date(approvalDate.getFullYear(), approvalDate.getMonth() + 1, 30);
//     const may30Diff = getDateDiffInDays(approvalDate, may30);
//     if (may30Diff >= 16 && may30Diff <= 45) {
//         return {
//             repaymentDate: formatDate(may30),
//             daysDifference: may30Diff,
//             approval_date: approvalDate,
//         };
//     }

//     // Final fallback: +3 months, next valid slot
//     const finalMonth = new Date(approvalDate);
//     finalMonth.setMonth(finalMonth.getMonth() + 3);
//     const finalSlot = getNextRepaymentSlot(salaryDate);
//     const finalDate = new Date(finalMonth.getFullYear(), finalMonth.getMonth(), finalSlot);
//     const finalDiff = getDateDiffInDays(approvalDate, finalDate);

//     return {
//         repaymentDate: formatDate(finalDate),
//         daysDifference: finalDiff,
//         approval_date: approvalDate,
//     };
// }

// export function getNextRepaymentDate(
//   salaryDate: number,
//   approvalDateStr?: string,
// ): RepaymentResult {
//   const repaymentSlots = [1, 3, 5, 7, 10, 12, 14, 16, 18, 20, 22, 24, 26, 27, 28, 30];
//   const approvalDate = approvalDateStr ? new Date(approvalDateStr) : new Date();

//   function formatDate(date: Date): string {
//     const dd = String(date.getDate()).padStart(2, '0');
//     const mm = String(date.getMonth() + 1).padStart(2, '0');
//     const yyyy = date.getFullYear();
//     return `${dd}-${mm}-${yyyy}`;
//   }

//   function getNextRepaymentSlot(day: number): number {
//     const nextSlot = repaymentSlots.find((slot) => slot > day);
//     return nextSlot !== undefined ? nextSlot : repaymentSlots[0];
//   }

//   function getDateDiffInDays(date1: Date, date2: Date): number {
//     return Math.floor(
//       (date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24),
//     );
//   }

//   // Array to store all valid candidates within 16-45 days range
//   const validCandidates: { date: Date; diff: number }[] = [];

//   // Strategy 1: Try all repayment slots in next 2 months
//   for (let monthOffset = 1; monthOffset <= 2; monthOffset++) {
//     for (const slot of repaymentSlots) {
//       const futureDate = new Date(approvalDate);
//       futureDate.setMonth(futureDate.getMonth() + monthOffset);
//       const repaymentDate = new Date(
//         futureDate.getFullYear(),
//         futureDate.getMonth(),
//         slot,
//       );
//       const daysDiff = getDateDiffInDays(approvalDate, repaymentDate);

//       if (daysDiff >= 16 && daysDiff <= 45) {
//         validCandidates.push({ date: repaymentDate, diff: daysDiff });
//       }
//     }
//   }

//   // Strategy 2: Try specific dates (30th of current and next month)
//   const currentMonth30 = new Date(
//     approvalDate.getFullYear(),
//     approvalDate.getMonth(),
//     30,
//   );
//   const currentMonth30Diff = getDateDiffInDays(approvalDate, currentMonth30);
//   if (currentMonth30Diff >= 16 && currentMonth30Diff <= 45) {
//     validCandidates.push({ date: currentMonth30, diff: currentMonth30Diff });
//   }

//   const nextMonth30 = new Date(
//     approvalDate.getFullYear(),
//     approvalDate.getMonth() + 1,
//     30,
//   );
//   const nextMonth30Diff = getDateDiffInDays(approvalDate, nextMonth30);
//   if (nextMonth30Diff >= 16 && nextMonth30Diff <= 45) {
//     validCandidates.push({ date: nextMonth30, diff: nextMonth30Diff });
//   }

//   // If we have valid candidates, return the one closest to the preferred salary date
//   if (validCandidates.length > 0) {
//     const preferredSlot = getNextRepaymentSlot(salaryDate);

//     // First try to find a candidate with the preferred slot
//     const preferredCandidate = validCandidates.find(
//       (candidate) => candidate.date.getDate() === preferredSlot,
//     );

//     if (preferredCandidate) {
//       return {
//         repaymentDate: formatDate(preferredCandidate.date),
//         daysDifference: preferredCandidate.diff,
//         approval_date: approvalDate,
//       };
//     }

//     // If no preferred slot found, return the one with minimum days difference
//     const bestCandidate = validCandidates.reduce((best, current) =>
//       Math.abs(current.diff - 30) < Math.abs(best.diff - 30) ? current : best,
//     );

//     return {
//       repaymentDate: formatDate(bestCandidate.date),
//       daysDifference: bestCandidate.diff,
//       approval_date: approvalDate,
//     };
//   }

//   // Emergency fallback: If no valid date found within 16-45 days,
//   // return the closest valid repayment slot that's at least 16 days away
//   console.warn(
//     'No valid repayment date found within 16-45 days range. Using emergency fallback.',
//   );

//   const emergencyDate = new Date(approvalDate);
//   emergencyDate.setDate(emergencyDate.getDate() + 16); // Minimum 16 days

//   // Find the next valid repayment slot after emergency date
//   const emergencySlot = getNextRepaymentSlot(emergencyDate.getDate());
//   const finalEmergencyDate = new Date(
//     emergencyDate.getFullYear(),
//     emergencyDate.getMonth(),
//     emergencySlot,
//   );
//   const emergencyDiff = getDateDiffInDays(approvalDate, finalEmergencyDate);

//   // If emergency date is still too far, adjust to 45 days max
//   if (emergencyDiff > 45) {
//     const maxDate = new Date(approvalDate);
//     maxDate.setDate(maxDate.getDate() + 45);
//     return {
//       repaymentDate: formatDate(maxDate),
//       daysDifference: 45,
//       approval_date: approvalDate,
//     };
//   }

//   return {
//     repaymentDate: formatDate(finalEmergencyDate),
//     daysDifference: emergencyDiff,
//     approval_date: approvalDate,
//   };
// }
// export function getNextRepaymentDate(
//   salaryDate: number,
//   approvalDateStr?: string,
// ): RepaymentResult {
//   const approvalDate = approvalDateStr ? new Date(approvalDateStr) : new Date();

//   // Holiday list (YYYY-MM-DD format for simplicity)
//   const holidays = [
//     "2026-01-26", // Republic Day
//     "2026-08-15", // Independence Day
//     // add more holidays here...
//   ];

//   function formatDate(date: Date): string {
//     const dd = String(date.getDate()).padStart(2, "0");
//     const mm = String(date.getMonth() + 1).padStart(2, "0");
//     const yyyy = date.getFullYear();
//     return `${dd}-${mm}-${yyyy}`;
//   }

//   // Salary → Repayment mapping
//   function getRepaymentDay(salaryDay: number): number {
//     const mapping: Record<number, number> = {
//       1: 2, 2: 3, 3: 4, 4: 5, 5: 6,
//       6: 7, 7: 8, 8: 9, 9: 10, 10: 12,
//       11: 13, 12: 14, 13: 15, 14: 16, 15: 17,
//       16: 18, 17: 19, 18: 20, 19: 21, 20: 22,
//       21: 23, 22: 24, 23: 25, 24: 26, 25: 26,
//       26: 27, 27: 28, 28: 29, 29: 30, 30: 1, 31: 1,
//     };
//     return mapping[salaryDay] ?? salaryDay + 1;
//   }

//   function isHoliday(date: Date): boolean {
//     return holidays.includes(formatDate(date).split("-").reverse().join("-"));
//     // converts to YYYY-MM-DD for comparison
//   }

//   function adjustForHolidayAndSunday(date: Date): Date {
//     let adjustedDate = new Date(date);

//     while (true) {
//       const formatted = `${adjustedDate.getFullYear()}-${String(
//         adjustedDate.getMonth() + 1
//       ).padStart(2, "0")}-${String(adjustedDate.getDate()).padStart(2, "0")}`;

//       // If holiday → move 1 day forward
//       if (holidays.includes(formatted)) {
//         adjustedDate.setDate(adjustedDate.getDate() + 1);
//         continue;
//       }

//       // If Sunday → move 1 day forward
//       if (adjustedDate.getDay() === 0) {
//         adjustedDate.setDate(adjustedDate.getDate() + 1);
//         continue;
//       }

//       break;
//     }

//     return adjustedDate;
//   }

//   // Build repayment date based on salary mapping
//   const repaymentDay = getRepaymentDay(salaryDate);
//   let repaymentDate = new Date(
//     approvalDate.getFullYear(),
//     approvalDate.getMonth(),
//     repaymentDay
//   );

//   // If repayment date is before approval, shift to next month
//   if (repaymentDate <= approvalDate) {
//     repaymentDate.setMonth(repaymentDate.getMonth() + 1);
//   }

//   // Adjust for holidays and Sundays
//   repaymentDate = adjustForHolidayAndSunday(repaymentDate);

//   const daysDifference = Math.floor(
//     (repaymentDate.getTime() - approvalDate.getTime()) / (1000 * 60 * 60 * 24)
//   );

//   return {
//     repaymentDate: formatDate(repaymentDate),
//     daysDifference,
//     approval_date: approvalDate,
//   };
// }


export function getNextRepaymentDate(
  salaryDate: number,
  approvalDateStr?: string,
) {
  const approvalDate = approvalDateStr ? new Date(approvalDateStr) : new Date();

  // Holidays
  const holidays = ["01-26", "08-15", "10-02","10-18","10-19","10-20","10-21","10-22"];

  function formatDate(date: Date): string {
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function getDiff(date1: Date, date2: Date): number {
    return Math.floor(
      (date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24),
    );
  }

  function isHoliday(d: Date): boolean {
    const key = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate(),
    ).padStart(2, "0")}`;
    return holidays.includes(key);
  }

  function adjustWeekendHoliday(d: Date): Date {
    let result = new Date(d);
    while (result.getDay() === 0 || isHoliday(result)) {
      result.setDate(result.getDate() + 1); // push forward
    }
    return result;
  }

  // Step 1: Salary offset
  let offset = 1;
  if (salaryDate >= 11 && salaryDate <= 20) offset = 2;
  let repayDay = salaryDate + offset;

  // Step 2: Start with next month
  let repaymentDate = new Date(
    approvalDate.getFullYear(),
    approvalDate.getMonth() + 1,
    Math.min(repayDay, 31),
  );

  repaymentDate = adjustWeekendHoliday(repaymentDate);
  let diff = getDiff(approvalDate, repaymentDate);

  // Step 3: If <15 → move to next+1 month
  if (diff < 15) {
    repaymentDate = new Date(
      approvalDate.getFullYear(),
      approvalDate.getMonth() + 2,
      Math.min(repayDay, 31),
    );
    repaymentDate = adjustWeekendHoliday(repaymentDate);
    diff = getDiff(approvalDate, repaymentDate);
  }

  // Step 4: If >45 → cap at 45th day (backward adjust)
  if (diff > 45) {
    repaymentDate = new Date(approvalDate);
    repaymentDate.setDate(repaymentDate.getDate() + 45);
    repaymentDate = adjustWeekendHoliday(repaymentDate);
    diff = 45;
  }

  return {
    repaymentDate: formatDate(repaymentDate),
    daysDifference: diff,
    approval_date: approvalDate,
  };
}


