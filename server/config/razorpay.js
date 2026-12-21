const Razorpay = require("razorpay");

let cachedInstance = null;

const getRazorpayClient = () => {
  if (cachedInstance) {
    return cachedInstance;
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    const err = new Error("Razorpay payment gateway is not configured on the server yet.");
    err.statusCode = 503;
    throw err;
  }

  cachedInstance = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });

  return cachedInstance;
};

module.exports = {
  orders: {
    create: (...args) => getRazorpayClient().orders.create(...args),
  },
  payments: {
    fetch: (...args) => getRazorpayClient().payments.fetch(...args),
    refund: (...args) => getRazorpayClient().payments.refund(...args),
  },
  getRazorpayClient,
};
