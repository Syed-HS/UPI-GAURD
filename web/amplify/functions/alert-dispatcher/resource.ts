import { defineFunction } from '@aws-amplify/backend';

export const alertDispatcher = defineFunction({
  name: 'alert-dispatcher',
  entry: './handler.ts',
  environment: {
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN ?? '',
    TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID ?? '',
    FCM_SERVER_KEY: process.env.FCM_SERVER_KEY ?? '',
    FCM_DEVICE_TOKEN: process.env.FCM_DEVICE_TOKEN ?? '',
  },
});
