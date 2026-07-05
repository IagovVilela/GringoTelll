import { Resend } from "resend";
import { APP_CONFIG } from "./config";

export const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
}

type BookingEmailData = {
  to: string;
  clientName: string;
  specialistName: string;
  serviceTitle: string;
  scheduledAt: Date;
  totalCents: number;
};

export async function sendBookingConfirmationEmail(
  data: BookingEmailData,
): Promise<void> {
  if (!resend || !process.env.RESEND_FROM_EMAIL) return;

  const formattedDate = data.scheduledAt.toLocaleString("en-US", {
    dateStyle: "full",
    timeStyle: "short",
  });

  const price = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(data.totalCents / 100);

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL,
    to: data.to,
    subject: `Booking confirmed — ${data.serviceTitle}`,
    html: `
      <h1>Your GringoTell booking is confirmed</h1>
      <p>Hi ${data.clientName},</p>
      <p>Your service has been booked successfully.</p>
      <ul>
        <li><strong>Service:</strong> ${data.serviceTitle}</li>
        <li><strong>Specialist:</strong> ${data.specialistName}</li>
        <li><strong>When:</strong> ${formattedDate}</li>
        <li><strong>Total:</strong> ${price}</li>
      </ul>
      <p>You can chat with your specialist in the app under <strong>My Bookings</strong>.</p>
      <p>— ${APP_CONFIG.name}</p>
    `,
  });
}

export async function sendBookingNotificationToSpecialist(
  data: BookingEmailData & { specialistEmail: string },
): Promise<void> {
  if (!resend || !process.env.RESEND_FROM_EMAIL) return;

  const formattedDate = data.scheduledAt.toLocaleString("pt-BR", {
    dateStyle: "full",
    timeStyle: "short",
  });

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL,
    to: data.specialistEmail,
    subject: `Novo agendamento — ${data.serviceTitle}`,
    html: `
      <h1>Novo agendamento GringoTell</h1>
      <p>Olá ${data.specialistName},</p>
      <p>Você recebeu um novo agendamento.</p>
      <ul>
        <li><strong>Serviço:</strong> ${data.serviceTitle}</li>
        <li><strong>Cliente:</strong> ${data.clientName}</li>
        <li><strong>Data:</strong> ${formattedDate}</li>
      </ul>
      <p>Acesse seu dashboard para mais detalhes.</p>
      <p>— ${APP_CONFIG.name}</p>
    `,
  });
}
