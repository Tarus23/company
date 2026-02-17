import { prisma } from '../../../prisma-client';
import { v4 as uuid } from 'uuid';

const getCustomerByPhone = async ({
  phoneNo,
  clientId,
}: {
  phoneNo: string;
  clientId: string;
}) => {
  const response = await prisma.customer_otp.findFirst({
    where: {
      customer_mobile_no: phoneNo,
      client_id: clientId,
    },
  });
  return response;
};

const updateCustomerOTP = async ({
  phoneNo,
  otp,
  clientId,
  gclid,
}: {
  phoneNo: string;
  otp: number;
  clientId: string;
  gclid: string;
}) => {
  //console.log('++++++++++++++++++', new Date().getTime().toString());
  const response = await prisma.customer_otp.upsert({
    where: {
      customer_mobile_no: phoneNo,
    },
    create: {
      otp_id: uuid(),
      customer_mobile_no: phoneNo,
      otp: otp,
      otp_timestamp: new Date().getTime().toString(),
      client_id: clientId,
      gclid: gclid,
    },
    update: {
      otp: otp,
      otp_timestamp: new Date().getTime().toString(),
      client_id: clientId,
    },
  });

  return response;
};

const updateCustomerOtpValidated = async ({
  phoneNo,
  clientId,
  isOtpValid,
}: {
  phoneNo: string;
  clientId: string;
  isOtpValid: boolean;
}) => {
  let response = await prisma.customer_otp.update({
    where: {
      customer_mobile_no: phoneNo,
      client_id: clientId,
    },
    data: { isOtpValid: true },
  });

  return response;
};
const updateCustomerOtpUtm = async ({
  phoneNo,
  clientId,
  utmSource,
}: {
  phoneNo: string;
  clientId: string;
  utmSource: string;
}) => {
  let response = await prisma.customer_otp.update({
    where: {
      customer_mobile_no: phoneNo,
      client_id: clientId,
    },
    data: { utm_source: utmSource },
  });

  return response;
};
export const customerOtpModel = {
  getCustomerByPhone,
  updateCustomerOTP,
  updateCustomerOtpValidated,
  updateCustomerOtpUtm,
};
