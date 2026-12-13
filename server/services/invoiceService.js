let cachedPDFDocument = null;

function getPDFDocument() {
  if (!cachedPDFDocument) {
    cachedPDFDocument = require("pdfkit");
  }
  return cachedPDFDocument;
}

const INVOICE_COLORS = {
  primary: "#10202D",
  accent: "#C7A667",
  ink: "#10202D",
  muted: "#4A5560",
  border: "#E6E8EA",
  surfaceAlt: "#F7F7F7",
  success: "#2E7D32",
  white: "#FFFFFF",
};

/**
 * Derive a deterministic, safe invoice identifier from an order record.
 */
function formatInvoiceNumber(order) {
  const orderNum = String(order?.orderNumber || order?._id || "NIVAAS")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "");
  return `INV-${orderNum}`;
}

/**
 * Derive a safe download/attachment PDF filename for an order.
 */
function getInvoiceFilename(order) {
  const orderNum = String(order?.orderNumber || order?._id || "order")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "");
  return `NIVAAS-Invoice-${orderNum}.pdf`;
}

/**
 * Format INR amounts in ASCII ("Rs. 28,990.00") because built-in PDF Helvetica
 * Type1 fonts do not include the Unicode Rupee symbol (U+20B9).
 */
function formatInvoiceCurrency(amount) {
  const numeric = Number(amount) || 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
  return `Rs. ${formatted}`;
}

function formatInvoiceDate(dateValue) {
  if (!dateValue) return "N/A";
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPaymentMethodLabel(method) {
  const code = String(method || "").toUpperCase();
  if (code === "COD") return "Cash on Delivery";
  if (code === "RAZORPAY" || code === "ONLINE") return "Razorpay Online Payment";
  return code || "Not specified";
}

/**
 * Generate a branded NIVAAS A4 PDF invoice Buffer from an Order document.
 * @param {object} order - Order record (ideally populated with user name/email).
 * @returns {Promise<Buffer>}
 */
function generateOrderInvoicePdf(order) {
  if (!order) {
    return Promise.reject(new Error("Order data is required to generate an invoice"));
  }

  return new Promise((resolve, reject) => {
    try {
      const PDFDocument = getPDFDocument();
      const doc = new PDFDocument({
        size: "A4",
        margin: 48,
        info: {
          Title: `NIVAAS Invoice - ${order.orderNumber || order._id || ""}`,
          Author: "NIVAAS Home Appliances",
          Subject: "Order Tax Invoice",
        },
      });

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (err) => reject(err));

      const pageWidth = doc.page.width;
      const contentLeft = 48;
      const contentWidth = pageWidth - 96;
      const contentRight = contentLeft + contentWidth;

      const invoiceNumber = formatInvoiceNumber(order);
      const orderNumber = String(order.orderNumber || order._id || "N/A");
      const orderDate = formatInvoiceDate(order.createdAt);
      const paymentMethodLabel = formatPaymentMethodLabel(order.paymentMethod);
      const paymentStatus = String(order.paymentStatus || "PENDING").toUpperCase();
      const orderStatus = String(order.orderStatus || "PENDING").toUpperCase();

      const customerName =
        order.user?.name ||
        order.customerName ||
        order.shippingAddress?.fullName ||
        "Customer";
      const customerEmail = order.user?.email || order.customerEmail || "";
      const shipping = order.shippingAddress || {};

      const supportEmail =
        process.env.SUPPORT_EMAIL?.trim() || "support@nivaas.store";
      const supportPhone = process.env.SUPPORT_PHONE?.trim() || "";

      // Header Banner
      doc.rect(0, 0, pageWidth, 92).fill(INVOICE_COLORS.primary);
      doc.rect(0, 92, pageWidth, 3).fill(INVOICE_COLORS.accent);

      doc
        .fillColor(INVOICE_COLORS.white)
        .font("Helvetica-Bold")
        .fontSize(22)
        .text("NIVAAS", contentLeft, 26, { characterSpacing: 4 });

      doc
        .fillColor(INVOICE_COLORS.accent)
        .font("Helvetica")
        .fontSize(9.5)
        .text("APPLIANCES FOR BETTER LIVING", contentLeft, 54, {
          characterSpacing: 1.5,
        });

      doc
        .fillColor(INVOICE_COLORS.white)
        .font("Helvetica-Bold")
        .fontSize(15)
        .text("TAX INVOICE", contentLeft, 28, {
          width: contentWidth,
          align: "right",
        });

      doc
        .fillColor(INVOICE_COLORS.border)
        .font("Helvetica")
        .fontSize(9.5)
        .text(`Invoice # ${invoiceNumber}`, contentLeft, 49, {
          width: contentWidth,
          align: "right",
        })
        .text(`Date: ${orderDate}`, contentLeft, 63, {
          width: contentWidth,
          align: "right",
        });

      // Meta & Billing Summary Row
      let y = 118;
      doc
        .roundedRect(contentLeft, y, contentWidth, 64, 6)
        .fillAndStroke(INVOICE_COLORS.surfaceAlt, INVOICE_COLORS.border);

      const metaColWidth = contentWidth / 4;
      const metaFields = [
        { label: "ORDER NUMBER", value: orderNumber },
        { label: "ORDER STATUS", value: orderStatus },
        { label: "PAYMENT METHOD", value: paymentMethodLabel },
        { label: "PAYMENT STATUS", value: paymentStatus },
      ];

      metaFields.forEach((field, idx) => {
        const x = contentLeft + 14 + idx * metaColWidth;
        doc
          .fillColor(INVOICE_COLORS.muted)
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text(field.label, x, y + 13, { width: metaColWidth - 20 });

        doc
          .fillColor(INVOICE_COLORS.ink)
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .text(field.value, x, y + 27, { width: metaColWidth - 20 });
      });

      y += 84;

      // Sold By / Billed To two-column block
      const colGap = 24;
      const halfWidth = (contentWidth - colGap) / 2;

      doc
        .fillColor(INVOICE_COLORS.accent)
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .text("SOLD BY", contentLeft, y, { characterSpacing: 1 });

      doc
        .fillColor(INVOICE_COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(10.5)
        .text("NIVAAS Home Appliances", contentLeft, y + 14);

      const sellerLines = [
        "Authorised Indian Appliance Store",
        `Support: ${supportEmail}`,
        supportPhone ? `Phone: ${supportPhone}` : null,
        "GST-Inclusive Retail Invoice",
      ].filter(Boolean);

      doc
        .fillColor(INVOICE_COLORS.muted)
        .font("Helvetica")
        .fontSize(9.5)
        .text(sellerLines.join("\n"), contentLeft, y + 30, {
          width: halfWidth,
          lineGap: 3,
        });

      const billX = contentLeft + halfWidth + colGap;
      doc
        .fillColor(INVOICE_COLORS.accent)
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .text("BILLED & SHIPPED TO", billX, y, { characterSpacing: 1 });

      doc
        .fillColor(INVOICE_COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(10.5)
        .text(shipping.fullName || customerName, billX, y + 14, {
          width: halfWidth,
        });

      const line1 = shipping.addressLine || shipping.line1 || "";
      const line2 = shipping.landmark || shipping.line2 || "";
      const cityStatePin = [
        shipping.city,
        shipping.state,
        shipping.postalCode || shipping.pincode,
      ]
        .filter(Boolean)
        .join(", ");

      const buyerLines = [
        customerEmail || null,
        line1 ? (line2 ? `${line1}, ${line2}` : line1) : null,
        cityStatePin || null,
        shipping.phone ? `Phone: ${shipping.phone}` : null,
      ].filter(Boolean);

      doc
        .fillColor(INVOICE_COLORS.muted)
        .font("Helvetica")
        .fontSize(9.5)
        .text(buyerLines.join("\n"), billX, y + 30, {
          width: halfWidth,
          lineGap: 3,
        });

      y = Math.max(doc.y + 18, y + 104);

      // Items Table Header
      const colItem = contentLeft + 10;
      const colQty = contentLeft + contentWidth - 210;
      const colUnit = contentLeft + contentWidth - 150;
      const colTotal = contentLeft + contentWidth - 75;

      const drawTableHeader = (topY) => {
        doc
          .rect(contentLeft, topY, contentWidth, 26)
          .fill(INVOICE_COLORS.primary);
        doc.fillColor(INVOICE_COLORS.white).font("Helvetica-Bold").fontSize(8.5);
        doc.text("ITEM DESCRIPTION", colItem, topY + 8, { width: colQty - colItem - 8 });
        doc.text("QTY", colQty, topY + 8, { width: 45, align: "right" });
        doc.text("UNIT PRICE", colUnit, topY + 8, { width: 70, align: "right" });
        doc.text("TOTAL", colTotal, topY + 8, { width: 65, align: "right" });
      };

      drawTableHeader(y);
      y += 26;

      const items = Array.isArray(order.items) ? order.items : [];
      items.forEach((item, index) => {
        const qty = Number(item.quantity || 1);
        const unitPrice = Number(item.price || 0);
        const lineTotal = Number(item.lineTotal ?? unitPrice * qty);
        const itemTitle = String(item.name || "Appliance");
        const itemBrand = item.brand ? `Brand: ${item.brand}` : "";

        const titleHeight = doc
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .heightOfString(itemTitle, { width: colQty - colItem - 10 });
        const rowHeight = Math.max(34, titleHeight + (itemBrand ? 22 : 14));

        if (y + rowHeight > doc.page.height - 170) {
          doc.addPage();
          y = 48;
          drawTableHeader(y);
          y += 26;
        }

        if (index % 2 === 1) {
          doc
            .rect(contentLeft, y, contentWidth, rowHeight)
            .fill(INVOICE_COLORS.surfaceAlt);
        }

        doc
          .fillColor(INVOICE_COLORS.ink)
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .text(itemTitle, colItem, y + 8, {
            width: colQty - colItem - 10,
          });

        if (itemBrand) {
          doc
            .fillColor(INVOICE_COLORS.muted)
            .font("Helvetica")
            .fontSize(8.5)
            .text(itemBrand, colItem, y + titleHeight + 10, {
              width: colQty - colItem - 10,
            });
        }

        doc.fillColor(INVOICE_COLORS.ink).font("Helvetica").fontSize(9.5);
        doc.text(String(qty), colQty, y + 10, { width: 45, align: "right" });
        doc.text(formatInvoiceCurrency(unitPrice), colUnit, y + 10, {
          width: 70,
          align: "right",
        });

        doc
          .font("Helvetica-Bold")
          .text(formatInvoiceCurrency(lineTotal), colTotal, y + 10, {
            width: 65,
            align: "right",
          });

        y += rowHeight;
        doc
          .moveTo(contentLeft, y)
          .lineTo(contentRight, y)
          .lineWidth(0.75)
          .strokeColor(INVOICE_COLORS.border)
          .stroke();
      });

      // Ensure room for Totals + Footer
      if (y + 150 > doc.page.height - 48) {
        doc.addPage();
        y = 48;
      }

      y += 18;
      const subtotal = Number(order.subtotal ?? order.totalAmount ?? 0);
      const shippingFee = Number(order.shippingFee ?? order.deliveryCharge ?? 0);
      const discount = Number(order.discount ?? 0);
      const totalAmount = Number(order.totalAmount ?? subtotal - discount + shippingFee);

      const summaryBoxWidth = 235;
      const summaryLeft = contentRight - summaryBoxWidth;
      const labelWidth = 125;
      const valLeft = summaryLeft + labelWidth;
      const valWidth = summaryBoxWidth - labelWidth;

      const drawSummaryRow = (label, value, color = INVOICE_COLORS.ink, bold = false) => {
        doc
          .fillColor(color)
          .font(bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(bold ? 11 : 9.5)
          .text(label, summaryLeft, y, { width: labelWidth });
        doc.text(value, valLeft, y, { width: valWidth, align: "right" });
        y += bold ? 22 : 18;
      };

      drawSummaryRow("Subtotal", formatInvoiceCurrency(subtotal), INVOICE_COLORS.muted);
      drawSummaryRow(
        "Delivery",
        shippingFee === 0 ? "Complimentary" : formatInvoiceCurrency(shippingFee),
        INVOICE_COLORS.muted
      );
      if (discount > 0) {
        const discountLabel = order.couponCode
          ? `Discount (${order.couponCode})`
          : "Discount";
        drawSummaryRow(
          discountLabel,
          `-${formatInvoiceCurrency(discount)}`,
          INVOICE_COLORS.success
        );
      }

      doc
        .moveTo(summaryLeft, y - 2)
        .lineTo(contentRight, y - 2)
        .lineWidth(1)
        .strokeColor(INVOICE_COLORS.primary)
        .stroke();

      y += 6;
      drawSummaryRow(
        "Grand Total (Incl. GST)",
        formatInvoiceCurrency(totalAmount),
        INVOICE_COLORS.primary,
        true
      );

      if (order.paymentId) {
        doc
          .fillColor(INVOICE_COLORS.muted)
          .font("Helvetica")
          .fontSize(8.5)
          .text(`Payment Reference: ${order.paymentId}`, contentLeft, y - 24, {
            width: contentWidth - summaryBoxWidth - 16,
          });
      }

      // Footer note
      const footerY = Math.max(y + 24, doc.page.height - 90);
      doc
        .moveTo(contentLeft, footerY)
        .lineTo(contentRight, footerY)
        .lineWidth(0.75)
        .strokeColor(INVOICE_COLORS.border)
        .stroke();

      doc
        .fillColor(INVOICE_COLORS.muted)
        .font("Helvetica")
        .fontSize(8.5)
        .text(
          "Prices shown are inclusive of applicable Indian GST. This is an electronically generated invoice from NIVAAS Home Appliances and does not require a physical signature.",
          contentLeft,
          footerY + 10,
          { width: contentWidth, lineGap: 3 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  formatInvoiceNumber,
  getInvoiceFilename,
  formatInvoiceCurrency,
  generateOrderInvoicePdf,
};
