import { z } from 'zod';

export const topicInput = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'Enter your first name.')
    .max(80, 'Keep your name under 81 characters.'),
  description: z
    .string()
    .trim()
    .min(1, 'Add a topic description.')
    .max(5000, 'Keep your description under 5,001 characters.'),
});
export const idInput = z.string().uuid();
