const nodemailer = require("nodemailer");

// ================================================
// 1. NIVAAS EMAIL CONFIGURATION
// ================================================

const hasBrevoConfig = () => {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_API_KEY.trim());
};

const hasResendConfig = () => {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
};

const hasSmtpConfig = () => {
  return Boolean(
    process.env.EMAIL_HOST &&
      process.env.EMAIL_USER &&
      process.env.EMAIL_PASS
  );
};

const isEmailConfigured = () => {
  return hasBrevoConfig() || hasResendConfig() || hasSmtpConfig();
};

const createTransporter = () => {
  if (!hasSmtpConfig()) return null;

  const port = Number(process.env.EMAIL_PORT || 465);

  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure: process.env.EMAIL_SECURE === "true" || port === 465,
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 9000,
    auth: {
      user: process.env.EMAIL_USER.trim(),
      pass: process.env.EMAIL_PASS.replace(/\s/g, "").trim(),
    },
  });
};

const getEmailSender = () => {
  return process.env.EMAIL_FROM || `"Nivaas" <${process.env.EMAIL_USER}>`;
};

const getResendSender = () => {
  if (process.env.RESEND_FROM && process.env.RESEND_FROM.trim()) {
    return process.env.RESEND_FROM.trim();
  }

  const emailFrom = process.env.EMAIL_FROM ? process.env.EMAIL_FROM.trim() : "";
  if (emailFrom && !/@(gmail|yahoo|outlook|hotmail)\./i.test(emailFrom)) {
    return emailFrom;
  }

  return "Nivaas Support <onboarding@resend.dev>";
};

const getBrevoSender = () => {
  const raw =
    process.env.BREVO_FROM?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    process.env.EMAIL_USER?.trim() ||
    "";

  if (!raw) {
    throw new Error("Brevo sender email missing. Set BREVO_FROM or EMAIL_FROM.");
  }

  const formattedMatch = raw.match(/^"?([^"<]+?)"?\s*<([^>]+)>$/);
  if (formattedMatch) {
    return {
      name: formattedMatch[1].trim() || "Nivaas Support",
      email: formattedMatch[2].trim(),
    };
  }

  return {
    name: "Nivaas Support",
    email: raw.replace(/^["']|["']$/g, "").trim(),
  };
};

// ================================================
// 2. BRAND PALETTE & HELPERS
// ================================================

const COLORS = {
  navy: "#172536",
  gold: "#B9975B",
  ivory: "#F8F7F4",
  warmGrey: "#F4F2ED",
  white: "#FFFFFF",
  charcoal: "#202A36",
  muted: "#646D78",
  border: "#E6E1D8",
  green: "#266B47",
  greenBg: "#EEF6F1",
  greenBorder: "#D3E7DA",
  blue: "#2C5682",
  blueBg: "#EFF4FA",
  blueBorder: "#D6E3F1",
  amber: "#8E641F",
  amberBg: "#FBF5E9",
  amberBorder: "#EEDCB8",
  red: "#9E3B3B",
  redBg: "#FBEEEE",
  redBorder: "#F1D4D4",
};

const FONT_STACK =
  "'Helvetica Neue',Helvetica,Arial,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";

const escapeHtml = (value = "") => {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

const formatINR = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
};

const getPaymentDetails = (order) => {
  const methodCode = String(order?.paymentMethod || "").toUpperCase();
  const paymentStatus = String(order?.paymentStatus || "").toUpperCase();

  if (methodCode === "COD") {
    return {
      methodLabel: "Cash on Delivery",
      statusNote:
        paymentStatus === "PAID" ? "Paid" : "Payable at delivery",
    };
  }

  if (methodCode === "RAZORPAY" || methodCode === "ONLINE") {
    return {
      methodLabel: "Online Payment",
      statusNote:
        paymentStatus === "PAID"
          ? "Paid via Razorpay"
          : paymentStatus === "REFUNDED"
            ? "Refunded"
            : paymentStatus === "FAILED"
              ? "Payment failed"
              : "Online checkout",
    };
  }

  return {
    methodLabel: order?.paymentMethod ? String(order.paymentMethod) : "Not specified",
    statusNote: paymentStatus || "",
  };
};

const isValidHttpUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const resolveOrderUrl = ({ order, explicitUrl }) => {
  if (isValidHttpUrl(explicitUrl)) {
    return explicitUrl.trim();
  }
  if (isValidHttpUrl(order?.orderUrl)) {
    return order.orderUrl.trim();
  }

  const clientOrigin = String(process.env.CLIENT_URL || "")
    .split(",")
    .map((entry) => entry.trim())
    .find((entry) => isValidHttpUrl(entry));

  const orderId = order?._id ? String(order._id).trim() : "";
  if (!clientOrigin || !orderId) {
    return null;
  }

  return `${clientOrigin.replace(/\/+$/, "")}/account/orders/${encodeURIComponent(orderId)}`;
};

const resolveItemImageUrl = (item) => {
  const candidates = [
    item?.image,
    item?.imageUrl,
    item?.product?.images?.[0]?.url,
    typeof item?.product?.images?.[0] === "string"
      ? item.product.images[0]
      : "",
  ];

  for (const candidate of candidates) {
    if (isValidHttpUrl(candidate)) {
      return candidate.trim();
    }
  }
  return "";
};

const getSupportDetails = () => {
  const supportEmail =
    typeof process.env.SUPPORT_EMAIL === "string" &&
    process.env.SUPPORT_EMAIL.trim()
      ? process.env.SUPPORT_EMAIL.trim()
      : "";
  const supportPhone =
    typeof process.env.SUPPORT_PHONE === "string" &&
    process.env.SUPPORT_PHONE.trim()
      ? process.env.SUPPORT_PHONE.trim()
      : "";

  return { supportEmail, supportPhone };
};

const getLayout = ({ content, preheader }) => {
  const { supportEmail, supportPhone } = getSupportDetails();
  const supportLine = [
    supportEmail ? supportEmail : null,
    supportPhone ? supportPhone : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>NIVAAS</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.ivory};font-family:${FONT_STACK};color:${COLORS.charcoal};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;color:${COLORS.ivory};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLORS.ivory};">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:${COLORS.white};border:1px solid ${COLORS.border};">

          <!-- COMPACT EDITORIAL HEADER -->
          <tr>
            <td align="center" style="background-color:${COLORS.white};padding:20px 28px 16px;border-bottom:2px solid ${COLORS.gold};">
              <img src="https://nivaas-one.vercel.app/brand/logo-horizontal.png" width="180" alt="Nivaas" style="display:block;margin:0 auto;border:0;outline:none;text-decoration:none;width:180px;max-width:100%;height:auto;" />
            </td>
          </tr>

          <!-- MAIN CONTENT -->
          <tr>
            <td style="padding:32px 28px 30px;background-color:${COLORS.white};">
              ${content}
            </td>
          </tr>

          <!-- MINIMAL FOOTER -->
          <tr>
            <td align="center" style="padding:22px 28px;background-color:${COLORS.ivory};border-top:1px solid ${COLORS.border};">
              <p style="margin:0;font-family:${FONT_STACK};font-size:13px;font-weight:600;line-height:20px;color:${COLORS.navy};">
                Thank you for choosing NIVAAS.
              </p>
              <p style="margin:4px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:18px;color:${COLORS.muted};">
                Need help? Contact NIVAAS Support.${supportLine ? ` (${escapeHtml(supportLine)})` : ""}
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

// ================================================
// 3. COMMON EMAIL SENDER
// ================================================

const normalizeAttachments = (attachments) => {
  if (!Array.isArray(attachments)) return [];
  return attachments
    .filter((item) => item && item.filename && item.content)
    .map((item) => ({
      filename: String(item.filename).trim(),
      content: item.content,
      contentType: item.contentType || "application/pdf",
    }));
};

const toBase64Content = (content) => {
  if (Buffer.isBuffer(content)) {
    return content.toString("base64");
  }
  return String(content);
};

const sendViaBrevo = async ({ to, subject, text, html, attachments = [] }) => {
  const apiKey = process.env.BREVO_API_KEY.trim();
  const recipients = (Array.isArray(to) ? to : [to])
    .filter(Boolean)
    .map((email) => ({ email: String(email).trim() }));
  const normalized = normalizeAttachments(attachments);

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sender: getBrevoSender(),
      to: recipients,
      subject,
      ...(html ? { htmlContent: html } : {}),
      ...(text ? { textContent: text } : {}),
      ...(normalized.length > 0
        ? {
            attachment: normalized.map((item) => ({
              name: item.filename,
              content: toBase64Content(item.content),
            })),
          }
        : {}),
    }),
    signal: AbortSignal.timeout(12000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      payload?.message || `Brevo email API failed with status ${response.status}`
    );
  }

  console.log("Nivaas email sent via Brevo:", payload?.messageId || "ok");

  return {
    sent: true,
    configured: true,
    provider: "brevo",
    messageId: payload?.messageId,
  };
};

const sendViaResend = async ({ to, subject, text, html, attachments = [] }) => {
  const apiKey = process.env.RESEND_API_KEY.trim();
  const normalized = normalizeAttachments(attachments);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: getResendSender(),
      to: Array.isArray(to) ? to : [to],
      subject,
      text,
      html,
      ...(normalized.length > 0
        ? {
            attachments: normalized.map((item) => ({
              filename: item.filename,
              content: toBase64Content(item.content),
            })),
          }
        : {}),
    }),
    signal: AbortSignal.timeout(12000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      payload?.message || `Resend email API failed with status ${response.status}`
    );
  }

  console.log("Nivaas email sent via Resend:", payload?.id || "ok");

  return {
    sent: true,
    configured: true,
    provider: "resend",
    messageId: payload?.id,
  };
};

const sendEmail = async ({ to, subject, text, html, attachments = [] }) => {
  if (!to || !subject) {
    throw new Error("Recipient email and subject are required");
  }

  const normalized = normalizeAttachments(attachments);
  const providers = [];

  if (hasBrevoConfig()) {
    providers.push(() =>
      sendViaBrevo({ to, subject, text, html, attachments: normalized })
    );
  }
  if (hasResendConfig()) {
    providers.push(() =>
      sendViaResend({ to, subject, text, html, attachments: normalized })
    );
  }

  const transporter = createTransporter();
  if (transporter) {
    providers.push(async () => {
      const result = await transporter.sendMail({
        from: getEmailSender(),
        to,
        subject,
        text,
        html,
        ...(normalized.length > 0 ? { attachments: normalized } : {}),
      });

      console.log("Nivaas email sent:", result.messageId);

      return {
        sent: true,
        configured: true,
        provider: "smtp",
        messageId: result.messageId,
      };
    });
  }

  if (providers.length === 0) {
    console.warn("Nivaas email not sent: Email provider not configured");

    return {
      sent: false,
      configured: false,
    };
  }

  let lastError = null;
  for (const attemptSend of providers) {
    try {
      return await attemptSend();
    } catch (error) {
      lastError = error;
      console.warn("Email provider attempt failed, trying fallback if configured:", error.message);
    }
  }

  throw lastError;
};

// ================================================
// 4. PASSWORD RESET EMAIL
// ================================================

const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const customerName = name ? String(name).trim() : "Customer";

  const content = `
    <div style="margin:0 0 18px;">
      <span style="display:inline-block;background-color:${COLORS.warmGrey};border:1px solid ${COLORS.border};color:${COLORS.gold};font-family:${FONT_STACK};font-size:10px;font-weight:600;letter-spacing:1.6px;padding:5px 10px;text-transform:uppercase;">
        ACCOUNT SECURITY
      </span>
    </div>

    <h1 style="margin:0 0 8px;font-family:${FONT_STACK};font-size:22px;font-weight:600;line-height:29px;color:${COLORS.navy};">
      Reset your password
    </h1>

    <p style="margin:0 0 22px;font-family:${FONT_STACK};font-size:14px;line-height:22px;color:${COLORS.charcoal};">
      Hello ${escapeHtml(customerName)}, we received a request to reset the password for your NIVAAS account.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
      <tr>
        <td bgcolor="${COLORS.navy}" style="background-color:${COLORS.navy};">
          <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:13px 26px;font-family:${FONT_STACK};font-size:12px;font-weight:600;letter-spacing:1.6px;color:${COLORS.white};text-decoration:none;text-transform:uppercase;">
            RESET PASSWORD
          </a>
        </td>
      </tr>
    </table>

    <div style="background-color:${COLORS.amberBg};border:1px solid ${COLORS.amberBorder};border-left:3px solid ${COLORS.gold};padding:13px 16px;margin:0 0 18px;">
      <p style="margin:0;font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${COLORS.amber};">
        This link expires in 15 minutes and can only be used once.
      </p>
    </div>

    <p style="margin:0;font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${COLORS.muted};">
      If you did not request a password reset, you can safely ignore this email.
    </p>
  `;

  return sendEmail({
    to,
    subject: "Reset your NIVAAS password",
    text: [
      `Hello ${customerName},`,
      "",
      "We received a request to reset the password for your NIVAAS account.",
      `Reset your password: ${resetUrl}`,
      "",
      "This link expires in 15 minutes and can only be used once.",
      "If you did not request this, you can safely ignore this email.",
      "",
      "Thank you for choosing NIVAAS.",
      "Need help? Contact NIVAAS Support.",
    ].join("\n"),
    html: getLayout({
      preheader: "Reset your NIVAAS account password.",
      content,
    }),
  });
};

// ================================================
// 5. ORDER NOTIFICATION EVENTS
// ================================================

const sendOrderNotification = async ({
  to,
  name,
  order,
  event,
  orderUrl,
  attachments = [],
}) => {
  if (!to || !order) {
    throw new Error("Recipient email and order details are required");
  }

  const customerName = name ? String(name).trim() : "Customer";
  const orderNumber = order.orderNumber || "N/A";

  const events = {
    ORDER_CONFIRMED: {
      subject: `Order Confirmed | ${orderNumber}`,
      headline: "A little comfort, on its way.",
      greeting: `Thank you, ${customerName}.`,
      message:
        "Your order has been successfully placed. We're getting everything ready.",
      label: "ORDER CONFIRMED",
      color: COLORS.green,
      background: COLORS.greenBg,
      border: COLORS.greenBorder,
    },

    SHIPPED: {
      subject: `Order Shipped | ${orderNumber}`,
      headline: "Your order has been dispatched.",
      greeting: `Thank you, ${customerName}.`,
      message: "Your appliances have left our facility and are on their way.",
      label: "ORDER SHIPPED",
      color: COLORS.blue,
      background: COLORS.blueBg,
      border: COLORS.blueBorder,
    },

    OUT_FOR_DELIVERY: {
      subject: `Out for Delivery | ${orderNumber}`,
      headline: "Arriving today.",
      greeting: `Hello ${customerName},`,
      message:
        "Your order is out for delivery. Please keep your phone available for coordination.",
      label: "OUT FOR DELIVERY",
      color: COLORS.amber,
      background: COLORS.amberBg,
      border: COLORS.amberBorder,
    },

    DELIVERED: {
      subject: `Order Delivered | ${orderNumber}`,
      headline: "Your order has been delivered.",
      greeting: `Thank you, ${customerName}.`,
      message:
        "Your order has arrived. We hope your new appliances serve you well.",
      label: "DELIVERED",
      color: COLORS.green,
      background: COLORS.greenBg,
      border: COLORS.greenBorder,
    },

    CANCELLED: {
      subject: `Order Cancelled | ${orderNumber}`,
      headline: "Your order has been cancelled.",
      greeting: `Hello ${customerName},`,
      message:
        "This order has been cancelled. Reach out if you need any assistance.",
      label: "ORDER CANCELLED",
      color: COLORS.red,
      background: COLORS.redBg,
      border: COLORS.redBorder,
    },

    PAYMENT_RECEIVED: {
      subject: `Payment Received | ${orderNumber}`,
      headline: "Your payment is confirmed.",
      greeting: `Thank you, ${customerName}.`,
      message: "We have received your payment for this order.",
      label: "PAYMENT RECEIVED",
      color: COLORS.green,
      background: COLORS.greenBg,
      border: COLORS.greenBorder,
    },
  };

  const details = events[event];

  if (!details) {
    throw new Error(`Invalid order email event: ${event}`);
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const totalAmount = Number(order.totalAmount ?? 0);
  const subtotal = Number(order.subtotal ?? totalAmount);
  const shippingFee = Number(order.shippingFee ?? 0);
  const discount = Number(order.discount ?? 0);
  const { methodLabel, statusNote } = getPaymentDetails(order);

  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not available";

  const resolvedOrderUrl = resolveOrderUrl({ order, explicitUrl: orderUrl });
  const { supportEmail, supportPhone } = getSupportDetails();
  const supportTextLine = [supportEmail, supportPhone]
    .filter(Boolean)
    .join(" / ");

  const productRows = items
    .map((item) => {
      const quantity = Number(item.quantity || 0);
      const unitPrice = Number(item.price || 0);
      const lineTotal = Number(item.lineTotal ?? unitPrice * quantity);
      const imageUrl = resolveItemImageUrl(item);
      const itemName = item.name || "Appliance";

      return `
        <tr>
          <td width="72" valign="middle" style="padding:14px 0;border-bottom:1px solid ${COLORS.border};">
            <table role="presentation" width="60" cellpadding="0" cellspacing="0" border="0" style="width:60px;height:60px;background-color:${COLORS.warmGrey};border:1px solid ${COLORS.border};">
              <tr>
                <td align="center" valign="middle" style="width:60px;height:60px;padding:4px;">
                  ${
                    imageUrl
                      ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(itemName)}" width="52" height="52" style="display:block;width:52px;height:52px;object-fit:contain;border:0;margin:0 auto;" />`
                      : `<span style="font-family:${FONT_STACK};font-size:11px;font-weight:600;color:${COLORS.muted};text-transform:uppercase;">&mdash;</span>`
                  }
                </td>
              </tr>
            </table>
          </td>
          <td valign="middle" style="padding:14px 12px;border-bottom:1px solid ${COLORS.border};font-family:${FONT_STACK};">
            <div style="font-size:14px;font-weight:600;line-height:20px;color:${COLORS.charcoal};">
              ${escapeHtml(itemName)}
            </div>
            <div style="margin-top:4px;font-size:12px;line-height:17px;color:${COLORS.muted};">
              ${item.brand ? `${escapeHtml(item.brand)} &middot; ` : ""}Qty ${quantity}${quantity > 1 && unitPrice > 0 ? ` &middot; ${formatINR(unitPrice)} each` : ""}
            </div>
          </td>
          <td align="right" valign="middle" style="padding:14px 0;border-bottom:1px solid ${COLORS.border};font-family:${FONT_STACK};font-size:14px;font-weight:600;line-height:20px;color:${COLORS.navy};white-space:nowrap;">
            ${formatINR(lineTotal)}
          </td>
        </tr>
      `;
    })
    .join("");

  const textItems = items
    .map((item) => {
      const quantity = Number(item.quantity || 0);
      const lineTotal = Number(
        item.lineTotal ?? Number(item.price || 0) * quantity
      );
      return `- ${item.name || "Appliance"} (Qty: ${quantity}) - ${formatINR(lineTotal)}`;
    })
    .join("\n");

  const normalizedAttachments = normalizeAttachments(attachments);
  const hasInvoiceAttachment = normalizedAttachments.some((item) =>
    item.filename.toLowerCase().endsWith(".pdf")
  );

  const invoiceNoticeHtml = hasInvoiceAttachment
    ? `
    <div style="margin-top:20px;padding:12px 16px;background-color:${COLORS.warmGrey};border:1px solid ${COLORS.border};border-left:3px solid ${COLORS.gold};font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${COLORS.charcoal};">
      Your official PDF invoice (<strong>${escapeHtml(normalizedAttachments[0].filename)}</strong>) is attached to this email.
    </div>`
    : "";

  const content = `
    <!-- STATUS INDICATOR -->
    <div style="margin:0 0 14px;">
      <span style="display:inline-block;background-color:${details.background};border:1px solid ${details.border};color:${details.color};font-family:${FONT_STACK};font-size:10px;font-weight:600;letter-spacing:1.6px;padding:5px 11px;text-transform:uppercase;">
        ${escapeHtml(details.label)}
      </span>
    </div>

    <!-- EDITORIAL HEADLINE & GREETING -->
    <h1 style="margin:0 0 10px;font-family:${FONT_STACK};font-size:24px;font-weight:600;line-height:31px;color:${COLORS.navy};letter-spacing:-0.2px;">
      ${escapeHtml(details.headline)}
    </h1>

    <p style="margin:0 0 4px;font-family:${FONT_STACK};font-size:15px;font-weight:600;line-height:22px;color:${COLORS.charcoal};">
      ${escapeHtml(details.greeting)}
    </p>

    <p style="margin:0 0 24px;font-family:${FONT_STACK};font-size:14px;line-height:22px;color:${COLORS.muted};">
      ${escapeHtml(details.message)}
    </p>

    <!-- ORDER INFORMATION BLOCKS -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLORS.warmGrey};border:1px solid ${COLORS.border};margin:0 0 26px;">
      <tr>
        <td width="50%" valign="top" style="padding:14px 16px;border-bottom:1px solid ${COLORS.border};">
          <div style="font-family:${FONT_STACK};font-size:10px;font-weight:600;letter-spacing:1.2px;color:${COLORS.muted};text-transform:uppercase;">
            Order Number
          </div>
          <div style="margin-top:5px;font-family:${FONT_STACK};font-size:14px;font-weight:600;color:${COLORS.navy};word-break:break-word;">
            ${escapeHtml(orderNumber)}
          </div>
        </td>
        <td width="50%" valign="top" style="padding:14px 16px;border-bottom:1px solid ${COLORS.border};border-left:1px solid ${COLORS.border};">
          <div style="font-family:${FONT_STACK};font-size:10px;font-weight:600;letter-spacing:1.2px;color:${COLORS.muted};text-transform:uppercase;">
            Order Date
          </div>
          <div style="margin-top:5px;font-family:${FONT_STACK};font-size:14px;font-weight:600;color:${COLORS.charcoal};">
            ${escapeHtml(orderDate)}
          </div>
        </td>
      </tr>
      <tr>
        <td colspan="2" valign="top" style="padding:13px 16px;">
          <div style="font-family:${FONT_STACK};font-size:10px;font-weight:600;letter-spacing:1.2px;color:${COLORS.muted};text-transform:uppercase;">
            Payment Method
          </div>
          <div style="margin-top:4px;font-family:${FONT_STACK};font-size:14px;font-weight:600;color:${COLORS.charcoal};">
            ${escapeHtml(methodLabel)}${statusNote ? ` <span style="font-weight:normal;font-size:13px;color:${COLORS.muted};">&middot; ${escapeHtml(statusNote)}</span>` : ""}
          </div>
        </td>
      </tr>
    </table>

    <!-- PRODUCT LIST SECTION -->
    <div style="margin:0 0 6px;font-family:${FONT_STACK};font-size:11px;font-weight:600;letter-spacing:1.4px;color:${COLORS.gold};text-transform:uppercase;">
      Order Summary
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border-top:1px solid ${COLORS.navy};">
      <tbody>
        ${
          productRows ||
          `<tr>
            <td style="padding:16px 0;border-bottom:1px solid ${COLORS.border};font-family:${FONT_STACK};font-size:14px;color:${COLORS.muted};">
              No items found.
            </td>
          </tr>`
        }
      </tbody>
    </table>

    <!-- PRICING BREAKDOWN -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;">
      <tr>
        <td align="right" style="padding:4px 0;font-family:${FONT_STACK};font-size:13px;color:${COLORS.muted};">
          Subtotal
        </td>
        <td align="right" width="125" style="padding:4px 0;font-family:${FONT_STACK};font-size:13px;color:${COLORS.charcoal};white-space:nowrap;">
          ${formatINR(subtotal)}
        </td>
      </tr>
      <tr>
        <td align="right" style="padding:4px 0;font-family:${FONT_STACK};font-size:13px;color:${COLORS.muted};">
          Shipping
        </td>
        <td align="right" width="125" style="padding:4px 0;font-family:${FONT_STACK};font-size:13px;color:${COLORS.charcoal};white-space:nowrap;">
          ${shippingFee === 0 ? "Complimentary" : formatINR(shippingFee)}
        </td>
      </tr>
      ${
        discount > 0
          ? `<tr>
              <td align="right" style="padding:4px 0;font-family:${FONT_STACK};font-size:13px;color:${COLORS.green};">
                Discount
              </td>
              <td align="right" width="125" style="padding:4px 0;font-family:${FONT_STACK};font-size:13px;color:${COLORS.green};white-space:nowrap;">
                -${formatINR(discount)}
              </td>
            </tr>`
          : ""
      }
      <tr>
        <td align="right" style="padding:14px 0 4px;border-top:1px solid ${COLORS.border};font-family:${FONT_STACK};font-size:15px;font-weight:600;color:${COLORS.navy};">
          Total
        </td>
        <td align="right" width="125" style="padding:14px 0 4px;border-top:1px solid ${COLORS.border};font-family:${FONT_STACK};font-size:18px;font-weight:600;color:${COLORS.navy};white-space:nowrap;">
          ${formatINR(totalAmount)}
        </td>
      </tr>
    </table>

    ${invoiceNoticeHtml}

    ${
      resolvedOrderUrl
        ? `
    <!-- CALL TO ACTION -->
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;">
      <tr>
        <td bgcolor="${COLORS.navy}" style="background-color:${COLORS.navy};">
          <a href="${escapeHtml(resolvedOrderUrl)}" style="display:inline-block;padding:13px 28px;font-family:${FONT_STACK};font-size:12px;font-weight:600;letter-spacing:1.6px;color:${COLORS.white};text-decoration:none;text-transform:uppercase;">
            VIEW YOUR ORDER
          </a>
        </td>
      </tr>
    </table>`
        : ""
    }
  `;

  const text = [
    details.label,
    details.headline,
    "",
    details.greeting,
    details.message,
    "",
    `Order Number: ${orderNumber}`,
    `Order Date: ${orderDate}`,
    `Payment Method: ${methodLabel}${statusNote ? ` (${statusNote})` : ""}`,
    "",
    "Order Summary",
    "-------------",
    textItems || "No items found.",
    "-------------",
    `Subtotal: ${formatINR(subtotal)}`,
    `Shipping: ${shippingFee === 0 ? "Complimentary" : formatINR(shippingFee)}`,
    discount > 0 ? `Discount: -${formatINR(discount)}` : null,
    `Total: ${formatINR(totalAmount)}`,
    hasInvoiceAttachment
      ? `Invoice attached: ${normalizedAttachments[0].filename}`
      : null,
    resolvedOrderUrl ? "" : null,
    resolvedOrderUrl ? `View your order: ${resolvedOrderUrl}` : null,
    "",
    "Thank you for choosing NIVAAS.",
    `Need help? Contact NIVAAS Support.${supportTextLine ? ` (${supportTextLine})` : ""}`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return sendEmail({
    to,
    subject: details.subject,
    text,
    html: getLayout({
      preheader: `${details.label}: ${details.headline} (${orderNumber})`,
      content,
    }),
    attachments: normalizedAttachments,
  });
};

const formatISTTimestamp = (date = new Date()) => {
  try {
    return `${new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(date)} IST`;
  } catch {
    return date.toISOString();
  }
};

const resolveStorefrontBaseUrl = (explicitUrl) => {
  if (isValidHttpUrl(explicitUrl)) {
    return explicitUrl.trim().replace(/\/+$/, "");
  }

  const clientOrigin = String(process.env.CLIENT_URL || "")
    .split(",")
    .map((entry) => entry.trim())
    .find((entry) => isValidHttpUrl(entry));

  return clientOrigin ? clientOrigin.replace(/\/+$/, "") : null;
};

// Send confirmation email for new account registration or returning user sign-in
const sendAuthNotificationEmail = async ({
  to,
  name,
  type = "LOGIN",
  method = "email",
  storefrontUrl,
}) => {
  const isRegister = String(type || "").toUpperCase() === "REGISTER";
  const safeName = escapeHtml(name || "Customer");
  const safeEmail = escapeHtml(to || "");
  const methodLabel =
    String(method || "").toLowerCase() === "google"
      ? "Google Sign-In"
      : "Email & Password";
  const timestamp = formatISTTimestamp(new Date());
  const baseUrl = resolveStorefrontBaseUrl(storefrontUrl);
  const ctaUrl = baseUrl ? (isRegister ? baseUrl : `${baseUrl}/account`) : null;
  const ctaLabel = isRegister ? "Explore NIVAAS" : "View Your Account";

  const subject = isRegister
    ? "Welcome to NIVAAS — Your account is registered"
    : "NIVAAS Sign-In Confirmation";
  const preheader = isRegister
    ? "Your NIVAAS account has been registered successfully."
    : `Confirmation of recent sign-in to your NIVAAS account via ${methodLabel}.`;
  const eyebrow = isRegister ? "ACCOUNT REGISTERED" : "LOGIN CONFIRMATION";
  const heading = isRegister
    ? "Welcome to NIVAAS"
    : "You signed in to NIVAAS";
  const intro = isRegister
    ? "Your NIVAAS account has been registered successfully. You can now explore curated home appliances, save items to your wishlist, and receive GST invoices on every order."
    : "This is a confirmation email that your NIVAAS account was just signed in.";

  const calloutBg = isRegister ? COLORS.greenBg : COLORS.amberBg;
  const calloutBorder = isRegister ? COLORS.greenBorder : COLORS.amberBorder;
  const calloutAccent = isRegister ? COLORS.green : COLORS.amber;
  const calloutText = isRegister
    ? "Your account is active and ready for shopping and order tracking."
    : "Didn't recognize this sign-in? Please reset your password immediately from the Login page or contact NIVAAS Support.";

  const ctaHtml = ctaUrl
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;">
        <tr>
          <td align="center" style="background-color:${COLORS.navy};">
            <a href="${escapeHtml(ctaUrl)}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:${FONT_STACK};font-size:13px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:${COLORS.white};text-decoration:none;">
              ${escapeHtml(ctaLabel)}
            </a>
          </td>
        </tr>
      </table>`
    : "";

  const content = `
    <p style="margin:0 0 8px;font-family:${FONT_STACK};font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${COLORS.gold};">
      ${eyebrow}
    </p>
    <h1 style="margin:0 0 12px;font-family:${FONT_STACK};font-size:24px;font-weight:700;line-height:32px;color:${COLORS.navy};">
      ${heading}
    </h1>
    <p style="margin:0 0 18px;font-family:${FONT_STACK};font-size:14px;line-height:22px;color:${COLORS.charcoal};">
      Hi ${safeName},<br />
      ${intro}
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;background-color:${COLORS.warmGrey};border:1px solid ${COLORS.border};">
      <tr>
        <td style="padding:14px 18px;font-family:${FONT_STACK};font-size:13px;line-height:22px;color:${COLORS.charcoal};">
          <div><strong style="color:${COLORS.navy};">Account:</strong> ${safeEmail}</div>
          <div><strong style="color:${COLORS.navy};">Sign-in Method:</strong> ${escapeHtml(methodLabel)}</div>
          <div><strong style="color:${COLORS.navy};">${isRegister ? "Registered On" : "Signed In At"}:</strong> ${escapeHtml(timestamp)}</div>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${calloutBg};border:1px solid ${calloutBorder};">
      <tr>
        <td style="padding:12px 16px;font-family:${FONT_STACK};font-size:13px;line-height:20px;color:${calloutAccent};">
          ${calloutText}
        </td>
      </tr>
    </table>
    ${ctaHtml}
  `;

  const text = [
    `Hi ${name || "Customer"},`,
    "",
    intro,
    "",
    `Account: ${to}`,
    `Sign-in Method: ${methodLabel}`,
    `${isRegister ? "Registered On" : "Signed In At"}: ${timestamp}`,
    "",
    calloutText,
    ctaUrl ? `\n${ctaLabel}: ${ctaUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return sendEmail({
    to,
    subject,
    text,
    html: getLayout({ preheader, content }),
  });
};

// ================================================
// 6. EXPORTS
// ================================================

module.exports = {
  isEmailConfigured,
  sendEmail,
  sendPasswordResetEmail,
  sendAuthNotificationEmail,
  sendOrderNotification,
};
