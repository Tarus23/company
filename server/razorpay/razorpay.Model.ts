import { OrderStatus, PaymentStatus } from '@prisma/client';
import { prisma } from '../../prisma-client';
import { loanService } from '../loan/loan.service';
import Razorpay from 'razorpay';
let razorpay: Razorpay | null = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
} else {
  console.warn('Razorpay credentials not found in environment variables. Razorpay functionality will be disabled.');
}

interface CreateOrderInput {
  razorpay_order_id: string;
  amount: number;
  currency: string;
  receipt: string;
  client_id: string;
  notes: Record<string, any>;
  customer_id: string;
  lead_id: string;
  status?: OrderStatus;
}
interface CreatePaymentInput {
  razorpay_order_id: string;
  amount: number;
  razorpay_signature: string;
  razorpay_payment_id: string;
  status: PaymentStatus;
  payment_method: string;
  error_code?: string;
  error_description?: string;
}
// Find is order is created
export const getExistingOrderByLead = async ({
  lead_id,
}: {
  lead_id: string;
}) => {
  if (!lead_id) {
    throw new Error('lead_id is required');
  }
  try {
    const response = await prisma.razorpay_orders.findFirst({
      where: { lead_id, status: OrderStatus.created },
      orderBy: { created_at: 'desc' },
    });
    return response;
  } catch (error) {
    console.error(`No Razorpay Order Exist with ${lead_id}:`, error);
    throw new Error('Failed to update payment status');
  }
};

// Find is order by order_id
export const getExistingOrderByOrderId = async ({
  razorpay_order_id,
}: {
  razorpay_order_id: string;
}) => {
  if (!razorpay_order_id) {
    throw new Error('razorpay_order_id is required');
  }
  try {
    const response = await prisma.razorpay_orders.findFirst({
      where: { razorpay_order_id },
    });
    return response;
  } catch (error) {
    console.error(`No Razorpay Order Exist with ${razorpay_order_id}:`, error);
    throw new Error('Failed to update payment status');
  }
};
// Update order status
export const updateOrderStatus = async ({
  razorpay_order_id,
  status,
}: {
  razorpay_order_id: string | null;
  status: OrderStatus | null;
}) => {
  if (!razorpay_order_id) {
    throw new Error('razorpay_order_id is required');
  }
  try {
    const response = await prisma.razorpay_orders.update({
      where: { razorpay_order_id },
      data: { status: status || OrderStatus.created },
    });
    return response;
  } catch (error) {
    console.error(
      `Error updating order status for ID ${razorpay_order_id}:`,
      error,
    );
    throw new Error('Failed to update order status');
  }
};


export const getPaymentsByPaymentId = async ({
  razorpay_payment_id,
}: {
  razorpay_payment_id: string;
}) => {
  if (!razorpay_payment_id) {
    throw new Error('razorpay_payment_id is required');
  }
  try {
    const existingPayment = await prisma.razorpay_payments.findUnique({
      where: { razorpay_payment_id },
    });
    return existingPayment;
  } catch (error) {
    console.error(`payment ID ${razorpay_payment_id} not found:`, error);
    throw new Error('Failed to find payment');
  }
};

export const getPyamentBypaymentId = async ({
  razorpay_payment_id,
}: {
  razorpay_payment_id: string;
}) => {
  // console.log(razorpay_payment_id, 'razorpay_payment_id');
  if (!razorpay_payment_id) {
    throw new Error('razorpay_payment_id is required');
  }
  try {
    const existingPayment = await prisma.razorpay_payments.findUnique({
      where: { razorpay_payment_id },
    });
    // console.log(existingPayment, 'existingPayment');
    return existingPayment;
  } catch (error) {
    console.error(`payment ID ${razorpay_payment_id} not found:`, error);
    throw new Error('Failed to find payment');
  }
};


