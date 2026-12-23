import axios from 'axios';
import { CHECKR_INTEGRATION_URL } from '@/config';

// The server owns Checkr credentials and invitation creation.
export async function beginScreening(token: string, paymentIntentId: string) {
  const { data } = await axios.post(
    CHECKR_INTEGRATION_URL,
    { paymentIntentId },
    {
      headers: { Authorization: 'Bearer ' + token },
      timeout: 20000,
    },
  );
  if (!data?.success || !data.heroId) throw new Error('Invitation unavailable');
  return data.heroId as string;
}
