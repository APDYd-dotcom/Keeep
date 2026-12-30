import { z } from 'zod';

export const metadataRequestSchema = z.object({
  url: z.url({ protocol: /^https?$/, message: 'Enter a valid http(s) URL' }).max(2048),
});
