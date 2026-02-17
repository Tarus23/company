export interface IMandateLog {
  mandate_log_id?: string; // UUID - Primary Key
  customer_id: string; // UUID - FK to customer
  lead_id?: string | null; // UUID - optional
  approval_id?: string | null; // UUID - optional
  approval_created_at?: Date | null; // Timestamp - optional
  mandate_skipped: boolean; // Whether mandate was skipped
  created_at?: Date; // Auto-generated
  updated_at?: Date; // Auto-updated
}

export type TSelectMandateLog = keyof IMandateLog;
