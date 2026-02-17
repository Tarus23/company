export interface CreditInquiry {
    inquiry_id: string;
    user_id: string;
    lead_id: string;
    customer_id: string;
    aadhar_number?: string;
    pan_number?: string;
    inquiry_date: Date;
    status: string;
    credit_score?: number;
    data?: any; // Adjust as needed
    url?: string;
    created_at: Date;
    updated_at: Date;
}

export interface CreateCreditInquiryRequest {
    user_id: string;
    lead_id: string;
    customer_id: string;
    aadhar_number?: string;
    pan_number?: string;
    client_id: string;
}

export interface UpdateCreditInquiryRequest {
    status?: string;
    credit_score?: number;
    data?: any;
    url?: string;
}

export interface ErrorResponse {
    error: string;
}
