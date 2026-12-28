import { z } from "zod";

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email().max(160),
    password: z.string().min(10).max(128),
    acceptTerms: z.literal(true, { message: "You must accept the Terms." }),
    acceptPrivacy: z.literal(true, { message: "You must accept the Privacy Notice." }),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(160),
    password: z.string().min(1).max(128),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(160),
  })
  .strict();

export const addressCreateSchema = z
  .object({
    label: z.string().trim().min(1).max(40).default("Home"),
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid phone number"),
    line1: z.string().trim().min(4).max(160),
    line2: z.string().trim().max(160).optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().min(4).max(12),
    countryCode: z.string().trim().toUpperCase().length(2).default("IN"),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const guestLookupSchema = z
  .object({
    token: z.string().trim().min(20).max(512),
  })
  .strict();
