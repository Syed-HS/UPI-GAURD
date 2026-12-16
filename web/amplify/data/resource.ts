import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

const schema = a.schema({
  TransactionEvent: a
    .model({
      utr_ref: a.string(),
      amount: a.float().required(),
      recipient: a.string().required(),
      source_app: a.string().required(),
      status: a.enum(['BLOCKED', 'APPROVED']),
      limit_applied: a.float().required(),
      timestamp: a.datetime().required(),
    })
    .authorization((allow) => [allow.publicApiKey()]),

  AppConfig: a
    .model({
      max_limit: a.float().required(),
    })
    .authorization((allow) => [allow.publicApiKey()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'apiKey',
    apiKeyAuthorizationMode: {
      expiresInDays: 30,
    },
  },
});
