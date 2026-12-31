import { z } from 'zod';

const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const statsSchema = z.object({
  // IANA zone from the browser, so "this week" and daily bars match the user's days.
  tz: z.string().max(64).refine(isTimeZone, 'Unknown time zone').default('UTC'),
});
