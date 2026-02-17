import {UploadType} from './s3Upload.enum'


export interface IS3Upload {
  s3_upload_id?: string;      // UUID
  lead_id?: string;          // optional
  loan_no?: string;          // optional
  customer_id?: string;    
  client_id?: string; 
  original_key: string;
  success_key?: string;      // optional
  failed_key?: string;       // optional
  uploaded_by: string;       // UUID
  type: UploadType;
  repay_date?: Date;        // optional
  total_count: number;
  success_count: number;
  failed_count: number;
  created_at?: Date;
  updated_at?: Date;
  cron_processed?: boolean;         // new
  cron_processed_at?: Date; 
}


export type TSelectS3Upload = keyof IS3Upload;
