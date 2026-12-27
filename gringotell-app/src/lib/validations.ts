import { z } from "zod";
import { isValidPhoneBR, parsePhoneBR } from "@/lib/format-input";

const phoneBRSchema = z
  .string()
  .transform(parsePhoneBR)
  .refine(isValidPhoneBR, {
    message: "Enter a valid Brazilian phone (+55 DDD + number)",
  });

export const registerSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(2),
    role: z.enum(["FOREIGNER", "SPECIALIST"]),
    nationality: z.string().optional(),
    phone: z.string().optional(),
    referralCode: z.string().max(40).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role !== "SPECIALIST") return;

    if (!data.phone?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "WhatsApp phone is required for specialists",
        path: ["phone"],
      });
      return;
    }

    const parsed = parsePhoneBR(data.phone);
    if (!isValidPhoneBR(parsed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid Brazilian phone (+55 DDD + number)",
        path: ["phone"],
      });
    }
  })
  .transform((data) => ({
    ...data,
    phone: data.phone ? parsePhoneBR(data.phone) : data.phone,
  }));

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const specialistProfileSchema = z.object({
  bio: z.string().min(20),
  languages: z.string().min(2),
  categories: z.string().min(2),
});

export const specialistVerificationSchema = z.object({
  phone: phoneBRSchema,
});
export const serviceSchema = z.object({
  title: z.string().min(3),
  titleEn: z.string().min(3),
  description: z.string().min(10),
  descriptionEn: z.string().min(10),
  categoryId: z.string().min(1),
  priceCents: z.number().int().min(8000),
  durationMin: z.number().int().min(15),
});

export const categorySchema = z.object({
  slug: z
    .string()
    .min(2)
    .regex(/^[A-Z][A-Z0-9_]*$/, "Slug must be uppercase alphanumeric"),
  name: z.string().min(2),
  nameEn: z.string().min(2),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const bookingSchema = z.object({
  serviceId: z.string(),
  scheduledAt: z.string().datetime(),
  notes: z.string().optional(),
  source: z.string().optional(),
  playbookSlug: z.string().optional(),
  acceptedPolicy: z.boolean().optional(),
});

export const packageBookingSchema = z.object({
  specialistId: z.string(),
  scheduledAt: z.string().datetime(),
  notes: z.string().optional(),
  source: z.string().optional(),
  acceptedPolicy: z.boolean().optional(),
});

export const reviewSchema = z.object({
  bookingId: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});
