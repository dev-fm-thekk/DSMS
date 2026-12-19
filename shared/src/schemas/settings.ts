import { z } from 'zod';

export const settingEntrySchema = z.object({
  key: z.string(),
  value: z.unknown(),
  default: z.unknown(),
  /** true while the school has not changed it (value comes from the built-in default) */
  isDefault: z.boolean(),
  description: z.string(),
});
export type SettingEntry = z.infer<typeof settingEntrySchema>;

export const settingsListSchema = z.object({ settings: z.array(settingEntrySchema) });

/** PATCH /settings — only the keys being changed; each value is validated against the settings registry. */
export const updateSettingsSchema = z.object({
  values: z
    .record(z.string(), z.unknown())
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update.')
    .refine((v) => Object.keys(v).length <= 50, 'Too many settings at once.'),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
