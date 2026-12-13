const Order = require("../models/Order");
const emailService = require("./emailService");

/**
 * Populate customer details for an order and send a lifecycle notification
 * email without throwing or failing the primary order/payment response.
 */
async function notifyOrderCustomer(orderId, event) {
  try {
    const orderWithUser = await Order.findById(orderId).populate(
      "user",
      "name email"
    );

    if (!orderWithUser?.user?.email) {
      console.warn(
        `${event} email skipped: customer email not found for order`,
        orderWithUser?.orderNumber || String(orderId)
      );
      return { sent: false, reason: "MISSING_EMAIL" };
    }

    return await emailService.sendOrderNotification({
      to: orderWithUser.user.email,
      name: orderWithUser.user.name,
      order: orderWithUser,
      event,
    });
  } catch (error) {
    console.error(`${event} Email Error:`, error);
    return { sent: false, error: error.message };
  }
}

module.exports = {
  notifyOrderCustomer,
};
