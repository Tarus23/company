import { genders, marital_status, employee_types } from '@prisma/client';
import { prisma } from '../../prisma-client';
import { v4 as uuid } from 'uuid';
import { novuNotification } from '../novu/novu.model';

//update customer by pancard

type getCustomerWithoutClientIdParams = {
  phoneNo: string;
};

// Search customer types
type SearchCustomerParams = {
  type: string;
  query: string;
  clientId: string;
};

const updateCustomer = async ({
  name,
  gender,
  dob,
  mobile,
  email,
  pancard,
  aadhar_no,
  marital_status,
  customerId,
  clientId,
}: {
  name: string;
  gender: genders;
  dob: Date;
  mobile: string;
  email: string;
  pancard: string;
  aadhar_no: string;
  marital_status: marital_status;
  customerId: string;
  clientId: string;
}) => {
  const response = await prisma.customers.update({
    where: { customer_id: customerId, client_id: clientId },
    data: {
      name,
      gender,
      dob,
      mobile,
      email,
      aadhar_no,
      pancard,
      marital_status,
      updated_at: new Date(),
    },
  });
  // await novuNotification.updateSubscriber({
  //   email: email,
  //   phone: mobile,
  //   subscriberId: response.customer_id,
  //   clientId,
  // });
  return response.customer_id;
};

const updateCustomerPhoneNo = async ({
  mobile,
  customerId,
  clientId,
}: {
  mobile: string;
  customerId: string;
  clientId: string;
}) => {
  const response = await prisma.customers.update({
    where: { customer_id: customerId, client_id: clientId },
    data: {
      mobile,
      updated_at: new Date(),
    },
  });
  // await novuNotification.updateSubscriber({
  //   email: response.email,
  //   phone: mobile,
  //   subscriberId: response.customer_id,
  //   clientId,
  // });
  return response.customer_id;
};

//create customer
const createCustomer = async ({
  name,
  gender,
  dob,
  mobile,
  email,
  pancard,
  employee_type,
  aadhar_no,
  marital_status,
  clientId,
}: {
  name: string;
  gender: genders;
  dob: Date;
  mobile: string;
  email: string;
  pancard: string;
  employee_type: employee_types;
  aadhar_no: string;
  marital_status: marital_status;
  clientId: string;
}) => {
  const createdCustomer = await prisma.customers.create({
    data: {
      customer_id: uuid(),
      name,
      gender,
      dob,
      mobile,
      email,
      pancard,
      employee_type,
      aadhar_no,
      marital_status,
      client_id: clientId,
    },
  });

  // //creating novu subscribers for email services
  // await novuNotification.createSubscriber({
  //   email: createdCustomer.email,
  //   phone: createdCustomer.mobile,
  //   subscriberId: createdCustomer.customer_id,
  //   clientId,
  // });
  return createdCustomer.customer_id;
};

//gte customer details by customerId
const getCustomerById = async ({
  customer_id,
  clientId,
}: {
  customer_id: string;
  clientId: string;
}) => {
  const response = await prisma.customers.findFirst({
    where: {
      customer_id,
      client_id: clientId,
    },
  });
  return response;
};

const getCustomerByPhoneNo = async ({
  phoneNo,
  clientId,
}: {
  phoneNo: string;
  clientId: string;
}) => {
  const response = await prisma.customers.findFirst({
    where: {
      mobile: phoneNo,
      client_id: clientId,
    },
  });
  return response;
};

const getCustomerByPANOrAadhaar = async ({
  pan,
  aadhaar,
  clientId,
}: {
  pan: string;
  aadhaar: string;
  clientId: string;
}) => {
  const response = await prisma.customers.findFirst({
    where: {
      OR: [
        {
          pancard: pan,
        },
        {
          aadhar_no: aadhaar,
        },
      ],
      client_id: clientId,
    },
  });

  return response;
};

const getCustomerWithoutClientId = async ({
  phoneNo,
}: getCustomerWithoutClientIdParams): Promise<any> => {
  // console.log('phoneNo from getCustomerWithoutPhoneNo:', phoneNo);

  const response = await prisma.customers.findFirst({
    where: {
      mobile: phoneNo,
    },
  });
  return response;
};

const getLeadsByIds = async ({
  leadIds,
  clientId,
}: {
  leadIds: string[];
  clientId: string;
}) => {
  const leads = await prisma.leads.findMany({
    where: {
      lead_id: { in: leadIds },
      client_id: clientId,
    },
    include: {
      customers: true,
    },
  });
  return leads;
};

const getCustomersByIds = async ({
  customerIds,
  clientId,
}: {
  customerIds: string[];
  clientId: string;
}) => {
  const customers = await prisma.customers.findMany({
    where: {
      customer_id: { in: customerIds },
      client_id: clientId,
    },
  });
  return customers;
};

const updateCustomerDobEmp = async ({
  name,
  gender,
  dob,
  mobile,
  email,
  pancard,
  aadhar_no,
  employee_type,
  marital_status,
  customerId,
  clientId,
}: {
  name: string;
  gender: genders;
  dob: Date;
  mobile: string;
  email: string;
  pancard: string;
  employee_type: employee_types;
  aadhar_no: string;
  marital_status: marital_status;
  customerId: string;
  clientId: string;
}) => {
  const response = await prisma.customers.update({
    where: { customer_id: customerId, client_id: clientId },
    data: {
      name,
      gender,
      dob,
      mobile,
      email,
      aadhar_no,
      employee_type,
      pancard,
      marital_status,
      updated_at: new Date(),
    },
  });
  await novuNotification.updateSubscriber({
    email: email,
    phone: mobile,
    subscriberId: response.customer_id,
    clientId,
  });
  return response;
};




const updateCustomerDobEmpv2 = async ({
  email,
  mobile,
  marital_status,
  customerId,
  clientId,
}: {
  mobile: string;
  email: string;

  marital_status: marital_status;
  customerId: string;
  clientId: string;
}) => {
  const response = await prisma.customers.update({
    where: { customer_id: customerId, client_id: clientId },
    data: {
      email,

      marital_status,
      updated_at: new Date(),
    },
  });
  await novuNotification.updateSubscriber({
    email: email,
    phone: mobile,
    subscriberId: response.customer_id,
    clientId,
  });
  return response;
};



const searchCustomer = async ({
  type,
  query,
  clientId,
}: SearchCustomerParams) => {
  switch (type) {
    case 'loanNumber': {
      const loan = await prisma.loan.findFirst({
        where: {
          loan_no: query,
          client_id: clientId,
        },
        include: {
          customers: true,
        },
      });
      return loan?.customers || null;
    }

    case 'lead_id': {
      const lead = await prisma.leads.findFirst({
        where: {
          lead_id: query,
          client_id: clientId,
        },
        include: {
          customers: true,
        },
      });
      return lead?.customers || null;
    }

    case 'customer_id': {
      return await prisma.customers.findUnique({
        where: {
          customer_id: query,
          client_id: clientId,
        },
      });
    }

    default: {
      const searchFields = ['mobile', 'email', 'pan', 'aadhar'];
      if (!searchFields.includes(type)) {
        return null;
      }

      const fieldMap: { [key: string]: string } = {
        mobile: 'mobile',
        email: 'email',
        pan: 'pancard',
        aadhar: 'aadhar_no',
      };

      return await prisma.customers.findFirst({
        where: {
          [fieldMap[type]]: query,
          client_id: clientId,
        },
        orderBy: { created_at: 'desc' },
      });
    }
  }
};

export const customerModel = {
  createCustomer,
  updateCustomer,
  updateCustomerPhoneNo,
  updateCustomerDobEmp,
  getCustomerById,
  getCustomerByPhoneNo,
  getCustomerByPANOrAadhaar,
  getCustomerWithoutClientId,
  getLeadsByIds,
  getCustomersByIds,
  searchCustomer,
  updateCustomerDobEmpv2
};
