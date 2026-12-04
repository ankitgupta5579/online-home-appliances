require("dotenv").config();

const crypto = require("crypto");

const webhookUrl =
  "https://divisive-outburst-hemstitch.ngrok-free.dev/api/webhooks/razorpay";

const payload = {
  entity: "event",
  account_id: "test_account",
  event: "webhook.test",
  contains: [],
  payload: {},
  created_at: Math.floor(Date.now() / 1000)
};

async function testWebhook() {
  const body = JSON.stringify(payload);

  const signature = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest("hex");

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Razorpay-Signature": signature,
      "X-Razorpay-Event-Id": "test-event-001"
    },
    body
  });

  console.log("HTTP Status:", response.status);
  console.log("Response:", await response.text());
}

testWebhook().catch(console.error);
