import { defineBackend } from '@aws-amplify/backend';
import { StartingPosition } from 'aws-cdk-lib/aws-lambda';
import { DynamoEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { data } from './data/resource.ts';
import { ingestEvent } from './functions/ingest-event/resource.ts';
import { alertDispatcher } from './functions/alert-dispatcher/resource.ts';

const backend = defineBackend({
  data,
  ingestEvent,
  alertDispatcher,
});

const transactionEventTable = backend.data.resources.tables['TransactionEvent'];
const appConfigTable = backend.data.resources.tables['AppConfig'];

transactionEventTable.grantReadWriteData(backend.ingestEvent.resources.lambda);
appConfigTable.grantReadWriteData(backend.ingestEvent.resources.lambda);

backend.ingestEvent.addEnvironment(
  'TRANSACTION_EVENT_TABLE_NAME',
  transactionEventTable.tableName
);
backend.ingestEvent.addEnvironment(
  'APP_CONFIG_TABLE_NAME',
  appConfigTable.tableName
);

transactionEventTable.grantStreamRead(backend.alertDispatcher.resources.lambda);
backend.alertDispatcher.resources.lambda.addEventSource(
  new DynamoEventSource(transactionEventTable, {
    startingPosition: StartingPosition.LATEST,
    batchSize: 10,
    retryAttempts: 3,
  })
);

const apiStack = backend.createStack('upi-guard-api-stack');
const httpApi = new HttpApi(apiStack, 'UpiGuardHttpApi', {
  apiName: 'upi-guard-http-api',
  corsPreflight: {
    allowOrigins: ['*'],
    allowMethods: [
      CorsHttpMethod.GET,
      CorsHttpMethod.POST,
      CorsHttpMethod.PUT,
      CorsHttpMethod.OPTIONS,
    ],
    allowHeaders: ['Content-Type', 'x-api-key'],
  },
});

const ingestIntegration = new HttpLambdaIntegration(
  'IngestEventIntegration',
  backend.ingestEvent.resources.lambda
);

httpApi.addRoutes({
  path: '/api/v1/events',
  methods: [HttpMethod.GET, HttpMethod.POST],
  integration: ingestIntegration,
});

httpApi.addRoutes({
  path: '/api/v1/config',
  methods: [HttpMethod.GET, HttpMethod.PUT],
  integration: ingestIntegration,
});

backend.addOutput({
  custom: {
    apiEndpoint: httpApi.apiEndpoint,
  },
});
