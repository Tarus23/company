// import { getSignedURLForS3 } from '../../utils';
import { customerModel } from '../customer/customer.model';
import { documentsModel } from '../documents/documents.model';
import { leadsModel } from '../leads/leads.model';
import { getISTDate } from '../../utils';
import { prisma } from '../../prisma-client';
import { fetchPanData } from '../pan/pan.model';
import { fetchAadharData } from '../aadhar/aadhar.model';

const getCustomerByLeadId = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const lead = await leadsModel.getLeadById({ leadId, clientId });
  const customer = await customerModel.getCustomerById({
    customer_id: lead?.customer_id || '',
    clientId,
  });

  const panData: any = await fetchPanData(customer?.customer_id || '')
  const aadharData: any = await fetchAadharData(customer?.customer_id || '')

  const documents = await documentsModel.getDocumentsByCustomerId({
    customerId: customer?.customer_id || '',
    clientId,
  });

  let customerPictureUrl = '';
  const customerPicture = documents.filter(
    (document: any) => document.document_type === 'Selfie',
  );

  if (customerPicture.length === 0) {
    customerPictureUrl = '';
  } else {
    // const signedUrl = await getSignedURLForS3(
    //   customerPicture[0]?.document_url || '',
    // );

    const signedUrl = 'HELLOURL';

    customerPictureUrl = signedUrl;
  }

  return {
    id: customer?.customer_id || '',
    customerName: customer?.name || '',
    customerPicture: customerPictureUrl || '',
    email: customer?.email || '',
    phoneNo: customer?.mobile || '',
    gender: customer?.gender || 'Male',
    createdAt: customer?.created_at || getISTDate(),
    pan: customer?.pancard || '',
    aadhar: customer?.aadhar_no || '',
    dob: customer?.dob || '',
    city: lead?.city || '',
    status: lead?.status || 'Fresh_Lead',
    panData: panData,
    aadharData: aadharData,
    salaryDate:lead?.salary_date
  };
};

// New search customer service
const searchCustomer = async ({
  type,
  query,
  clientId,
}: {
  type: string;
  query: string;
  clientId: string;
}) => {
  const customer = await customerModel.searchCustomer({ type, query, clientId });
  
  if (!customer) return null;

  // Get the latest lead for this customer
  const latestLead = await prisma.leads.findFirst({
    where: { 
      customer_id: customer.customer_id,
      client_id: customer.client_id
    },
    orderBy: { created_at: 'desc' }
  });

  return {
    customerName: customer.name,
    latestLeadId: latestLead?.lead_id || null,
  };
};

const processAutoWithdrawalByLeadId = async (leadId: string) => {
  try {
    const lead: any = await prisma.$queryRaw`
      SELECT l.lead_id, l.customer_id, l.client_id, l.status as lead_status,
             a.status as approval_status, a.created_at as approval_created_at
      FROM leads l
      JOIN approval a ON l.lead_id = a.lead_id
      WHERE l.lead_id = ${leadId}::uuid
        AND l.status = 'Approved'
        AND a.status = 'Approved'
        AND NOT EXISTS (SELECT 1 FROM loan lo WHERE lo.lead_id = l.lead_id)
      LIMIT 1
    `;

    if (!lead || lead.length === 0) {
      return {
        success: false,
        message: 'Lead not eligible for auto withdrawal. Either lead does not exist, criteria not met, or loan already exists.',
      };
    }

    const leadData = lead[0];

    await prisma.$transaction(async (tx) => {
      await tx.leads.update({
        where: { lead_id: leadId },
        data: { status: 'Auto_Withdrawal' },
      });

      await tx.approval.updateMany({
        where: { lead_id: leadId },
        data: { status: 'Pending' },
      });

      await tx.call_history.create({
        data: {
          customer_id: leadData.customer_id || '',
          lead_id: leadId,
          called_by: process.env.USER_ID|| 'c47f5ae9-a6a6-4592-ae92-a210fbdd434d',
          call_type: 'AutoWithdrawal',
          status: 'Auto_Withdrawal',
          remark: 'Auto withdrawn  with no loan',
          client_id: leadData.client_id,
        },
      });
    });

    return {
      success: true,
      message: 'Lead successfully marked as Auto_Withdrawal',
      lead_id: leadId,
    };
  } catch (error) {
    console.error('Error in auto withdrawal process:', error);
    throw error;
  }
};

export const customerService = {
  getCustomerByLeadId,
  searchCustomer,
  processAutoWithdrawalByLeadId,
};