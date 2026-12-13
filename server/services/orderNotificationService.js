const Order = require("../models/Order");
const emailService = require("./emailService");
const {
  generateOrderInvoicePdf,
  getInvoiceFilename,
} = require("./invoiceService");

const INVOICE_EMAIL_EVENTS = new Set(["ORDER_CONFIRMED", "PAYMENT_RECEIVED"]);

/**
 * Populate customer details for an order and send a lifecycle notification
 * email (with PDF invoice attached on order/payment confirmation) without
 * throwing or failing the primary order/payment response.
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

    let attachments = [];
    if (INVOICE_EMAIL_EVENTS.has(event)) {
      try {
        const pdfBuffer = await generateOrderInvoicePdf(orderWithUser);
        attachments = [
          {
            filename: getInvoiceFilename(orderWithUser),
            content: pdfBuffer,
            contentType: "application/pdf",
          },
        ];
      } catch (invoiceErr) {
        console.warn(
          `Invoice PDF generation failed for ${orderWithUser.orderNumber || orderId}:`,
          invoiceErr.message
        );
      }
    }

    return await emailService.sendOrderNotification({
      to: orderWithUser.user.email,
      name: orderWithUser.user.name,
      order: orderWithUser,
      event,
      attachments,
    });
  } catch (error) {
    console.error(`${event} Email Error:`, error);
    return { sent: false, error: error.message };
  }
}

module.exports = {
  notifyOrderCustomer,
};
