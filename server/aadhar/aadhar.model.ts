import { prisma } from '../../prisma-client';

export const fetchAadharData = async (customerId: string) => {
  const data: any = await prisma.aadharkyc.findFirst({
    where: {
      AND: [{ customer_id: customerId as string }, { status: 'active' }],
    },
  });

  let aadharData = {
    aadharNumber: data?.aadhar_number || '',
    fullName: data?.data_aadhar?.data?.fullName || '',
    fatherName: data?.data_aadhar?.data?.FatherName || '',
    address: data?.data_aadhar?.data?.address || '',
  };

  if (!data) {
    return aadharData;
  } else {
    aadharData = {
      aadharNumber: data?.aadhar_number || '',
      fullName: data?.data_aadhar?.data?.fullName || '',
      fatherName: data?.data_aadhar?.data?.FatherName || '',
      address: data?.data_aadhar?.data?.address || '',
    };
    return aadharData;
  }
};