
require("dotenv").config();
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT),
  secure: process.env.EMAIL_SECURE === "true",
  auth: {
    user: process.env.EMAIL_USER.trim(),
    pass: process.env.EMAIL_PASS.replace(/\s/g, "").trim(),
  },
});

async function testEmail() {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.EMAIL_USER,
      subject: "Nivaas - Test Email",
      text: "Congratulations! Your Nivaas email integration is working.",
      html: "<h2>Nivaas Email Test</h2><p>Your email integration is working successfully!</p>",
    });

    console.log("EMAIL SENT SUCCESSFULLY!");
    console.log("Message ID:", info.messageId);
    console.log("Accepted:", info.accepted);
    console.log("Rejected:", info.rejected);
  } catch (error) {
    console.error("EMAIL SENDING FAILED:", error);
  }
}

testEmail();
