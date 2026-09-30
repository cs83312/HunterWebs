// POST /api/assessments request — contracts/http-api.md, FR-014. Messages are Traditional Chinese.
import { z } from 'zod';

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((v) => (v ? v : null));

export const Contact = z
  .object({
    name: optionalText(40, '姓名最多 40 字'),
    email: z
      .string()
      .trim()
      .nullish()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || z.email().safeParse(v).success, 'Email 格式不正確'),
    phone: optionalText(30, '電話最多 30 字'),
    lineId: optionalText(40, 'LINE ID 最多 40 字'),
    consentVersion: z.string({ error: '留下聯絡資料前，請先勾選同意條款' }).min(1, '留下聯絡資料前，請先勾選同意條款'),
  })
  .strict()
  .refine((c) => c.name || c.email || c.phone || c.lineId, {
    message: '姓名、Email、電話、LINE ID 至少要填一項',
  });
export type Contact = z.infer<typeof Contact>;

export const Source = z
  .object({
    utmSource: z.string().max(100).nullish(),
    utmMedium: z.string().max(100).nullish(),
    utmCampaign: z.string().max(100).nullish(),
    referrerHost: z.string().max(253).nullish(),
  })
  .strict();
export type Source = z.infer<typeof Source>;

const AnswerValue = z.union([z.string().max(200), z.number(), z.array(z.string().max(100)).max(20)]);

export const AssessmentRequest = z
  .object({
    setId: z.guid('問卷版本格式不正確'),
    answers: z.record(z.string(), AnswerValue),
    contact: Contact.nullish(),
    source: Source.nullish(),
  })
  .strict();
export type AssessmentRequest = z.infer<typeof AssessmentRequest>;

export const AptitudeRequest = z
  .object({
    setId: z.guid('測驗版本格式不正確'),
    answers: z.record(z.string(), z.number().int().min(1).max(5)),
  })
  .strict();
export type AptitudeRequest = z.infer<typeof AptitudeRequest>;
