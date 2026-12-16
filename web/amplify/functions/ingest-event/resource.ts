import { defineFunction } from '@aws-amplify/backend';

export const ingestEvent = defineFunction({
  name: 'ingest-event',
  entry: './handler.ts',
  environment: {
    INGEST_API_KEY: process.env.INGEST_API_KEY ?? '',
  },
});
