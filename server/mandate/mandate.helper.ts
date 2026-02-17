import { OrderStatus } from "@prisma/client";
import { updateOrderStatus } from "../razorpay/razorpay.Model";

export async function handleOrderStatus({razorpay_order_id,status}: any) {
    
    let orderStatus;
    switch (status) {
      case "captured":
        orderStatus = OrderStatus.paid;
        break;
      case "failed":
        orderStatus = OrderStatus.failed;
        break;
      default:
        orderStatus = OrderStatus.attempted;
        break;
    }
  
    await updateOrderStatus({
      razorpay_order_id: razorpay_order_id,
      status: orderStatus,
    });
  }