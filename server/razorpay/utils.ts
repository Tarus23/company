export const generateResponseData = (
  order: any,
  customer: any,
  key: string,
  phoneNo: string,
) => {
  return {
    statusCode: 200,
    data: {
      key,
      amount: order.amount,
      currency: order.currency,
      name: 'arth_fincare',
      description: 'Payday Payment',
      order_id: order.id || order.razorpay_order_id,
      status: order.status,
      prefill: {
        name: customer.name,
        email: customer.email,
        contact: phoneNo,
      },
      notes: order.notes,
      theme: { color: '#9333EA' },
      Image:
        '',
    },
  };
};
