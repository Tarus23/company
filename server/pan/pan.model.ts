import { prisma } from '../../prisma-client';

export const fetchPanData = async (customerId: string) => {
  const data: any = await prisma.pan_kyc.findFirst({
    where: {
      AND: [{ customer_id: customerId as string }, { status: 'active' }],
    },
  });
  let panData = {
    panNumber: data?.pan_number || '',
    fullName: data?.data?.full_name || '',
    dob: data?.data?.dob || '',
    maskedAadhaar: data?.data?.masked_aadhaar || '',
    aadhaarLinked: data?.pan_aadhar_link_status || false,
  };

  if (!data) {
    return panData;
  } else {
    panData = {
      panNumber: data?.pan_number || '',
      fullName: data?.data?.full_name || '',
      dob: data?.data?.dob || '',
      maskedAadhaar: data?.data?.masked_aadhaar || '',
      aadhaarLinked: data?.pan_aadhar_link_status || false,
    };
    return panData;
  }
};