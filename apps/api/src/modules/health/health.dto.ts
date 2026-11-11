import { z } from 'zod';

// Operational endpoint, intentionally separate from business OpenAPI DTOs.
export const healthResponseSchema = z.object({ status: z.enum(['ok', 'ready', 'unavailable']) });
export type HealthResponseDto = z.infer<typeof healthResponseSchema>;
