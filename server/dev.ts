import { createApp } from './app';
import { getEnv } from './env';

const port = Number(process.env.PORT) || 3001;
createApp().listen(port, () => {
  const env = getEnv();
  console.log(`[api] listening on http://localhost:${port}  (email: ${env.EMAIL_MODE}, payments: ${env.paymentMode})`);
});
