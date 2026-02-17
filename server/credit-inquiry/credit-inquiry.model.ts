import { prisma } from '../../prisma-client';
import { getISTDate } from '../../utils';
import { v4 as uuid } from 'uuid';

type CreditInquiryType = {
    userId: string;
    leadId: string;
    reportId: string;
    inquiryUniqueRefNo: string;
    customerId: string;
    aadharNumber?: string;
    panNumber?: string;
    inquiryDate?: Date;
    status?: string;
    creditScore?: number;
    data?: any; // You can define a more specific type if needed
    url?: string;
    clientId: string;
};



// Function to add a credit inquiry
const createCreditInquiry = async ({
    userId,
    leadId,
    customerId,
    reportId,
    inquiryUniqueRefNo,
    aadharNumber,
    panNumber,
    inquiryDate,
    status = 'PENDING',
    creditScore,
    data,
    url,
    clientId,
}: CreditInquiryType) => {
    let response = await prisma.credit_inquiry.create({
        data: {
            user_id: userId,
            lead_id: leadId,
            customer_id: customerId,
            report_id: reportId,
            inquiry_unique_ref_no: inquiryUniqueRefNo,
            aadhar_number: aadharNumber,
            pan_number: panNumber,
            inquiry_date: inquiryDate || new Date(),
            status,
            credit_score: creditScore,
            data,
            url,
            created_at: getISTDate(),
            updated_at: getISTDate(),
            client_id: clientId,
        },
    });
    return response
};

// Function to get a credit inquiry by inquiry_id
const getCreditInquiry = async (inquiryId: string) => {
    const response = await prisma.credit_inquiry.findUnique({
        where: { inquiry_id: inquiryId },
    });
    return response;
};

// Function to get all credit inquiries for a customer
const getCreditInquiriesByCustomerId = async (customerId: string, clientId: string) => {
    const latestInquiry = await prisma.credit_inquiry.findMany({
        where: { customer_id: customerId, client_id: clientId },
        orderBy: {
            created_at: 'desc', // Assuming you have a `created_at` field
        },
    });
    return latestInquiry;
};

// Function to get credit inquiries by leadId
const getCreditInquiriesByLeadId = async (leadId: string, clientId: string) => {
    const response = await prisma.credit_inquiry.findMany({
        where: { lead_id: leadId, client_id: clientId },
        orderBy: {
            created_at: 'desc', // Sort by `created_at` in descending order (latest first)
        },
    });
    return response;
};

// Function to get credit inquiries by PAN number or Aadhar number
const getCreditInquiriesByPanNumberOrAadharNumber = async ({
    panNumber,
    aadharNumber,
}: {
    panNumber?: string;
    aadharNumber?: string;
    }) => {
    const response = await prisma.credit_inquiry.findMany({
        where: {
            OR: [
                { pan_number: panNumber },
                { aadhar_number: aadharNumber },
            ],
        },
        orderBy: {
            created_at: 'desc', // Sort by `created_at` in descending order (latest first)
        },
    });
    return response;
};

// Function to update a credit inquiry
const updateCreditInquiry = async ({
    inquiryId,
    userId,
    leadId,
    customerId,
    aadharNumber,
    panNumber,
    inquiryDate,
    status,
    creditScore,
    data,
    url,
    clientId,
}: CreditInquiryType & { inquiryId: string }) => {
    await prisma.credit_inquiry.update({
        where: { inquiry_id: inquiryId },
        data: {
            user_id: userId,
            lead_id: leadId,
            customer_id: customerId,
            aadhar_number: aadharNumber,
            pan_number: panNumber,
            inquiry_date: inquiryDate,
            status,
            credit_score: creditScore,
            data,
            url,
            updated_at: new Date(),
            client_id: clientId,
        },
    });
};

// Function to delete a credit inquiry
const deleteCreditInquiry = async (inquiryId: string) => {
    await prisma.credit_inquiry.delete({
        where: { inquiry_id: inquiryId },
    });
};

// Exporting the credit inquiry model methods
export const creditInquiryModel = {
    createCreditInquiry,
    getCreditInquiry,
    getCreditInquiriesByCustomerId,
    getCreditInquiriesByLeadId,
    getCreditInquiriesByPanNumberOrAadharNumber,
    updateCreditInquiry,
    deleteCreditInquiry,
};
