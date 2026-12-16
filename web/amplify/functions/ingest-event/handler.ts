import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  findDuplicateEvent,
  normalizeUtrRef,
  type EventStatus,
  type TransactionEventRecord,
} from './deduplicate.ts';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const DEFAULT_MAX_LIMIT = 50;
const GLOBAL_CONFIG_ID = 'global';

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,x-api-key',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
};

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

function getHeader(
  headers: Record<string, string | undefined> | undefined,
  name: string
): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v;
  }
  return undefined;
}

function isAuthorized(event: APIGatewayProxyEventV2): boolean {
  const expectedKey = process.env.INGEST_API_KEY?.trim();
  if (!expectedKey) return true;
  const providedKey = getHeader(event.headers, 'x-api-key')?.trim();
  return providedKey === expectedKey;
}

function parseJsonBody(rawBody?: string): Record<string, unknown> | null {
  if (!rawBody) return null;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function scanAllEvents(tableName: string): Promise<TransactionEventRecord[]> {
  const items: TransactionEventRecord[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const res = await ddb.send(
      new ScanCommand({
        TableName: tableName,
        ExclusiveStartKey: exclusiveStartKey,
      })
    );
    if (res.Items) {
      for (const item of res.Items) {
        items.push({
          id: String(item.id),
          utr_ref: typeof item.utr_ref === 'string' ? item.utr_ref : null,
          amount: Number(item.amount),
          recipient: String(item.recipient),
          source_app: String(item.source_app),
          status: item.status as EventStatus,
          limit_applied: Number(item.limit_applied),
          timestamp: String(item.timestamp),
        });
      }
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return items;
}

async function handleGetConfig(tableName: string): Promise<APIGatewayProxyResultV2> {
  const res = await ddb.send(
    new GetCommand({
      TableName: tableName,
      Key: { id: GLOBAL_CONFIG_ID },
    })
  );

  if (res.Item && typeof res.Item.max_limit === 'number') {
    return json(200, { id: GLOBAL_CONFIG_ID, max_limit: res.Item.max_limit });
  }

  const now = new Date().toISOString();
  await ddb.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        id: GLOBAL_CONFIG_ID,
        max_limit: DEFAULT_MAX_LIMIT,
        __typename: 'AppConfig',
        createdAt: now,
        updatedAt: now,
      },
    })
  );

  return json(200, { id: GLOBAL_CONFIG_ID, max_limit: DEFAULT_MAX_LIMIT });
}

async function handlePutConfig(
  tableName: string,
  rawBody?: string
): Promise<APIGatewayProxyResultV2> {
  const body = parseJsonBody(rawBody);
  const maxLimit = body?.max_limit;

  if (typeof maxLimit !== 'number' || !Number.isFinite(maxLimit) || maxLimit <= 0) {
    return json(400, { error: 'max_limit must be a positive number' });
  }

  const existing = await ddb.send(
    new GetCommand({
      TableName: tableName,
      Key: { id: GLOBAL_CONFIG_ID },
    })
  );

  const now = new Date().toISOString();
  await ddb.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        id: GLOBAL_CONFIG_ID,
        max_limit: maxLimit,
        __typename: 'AppConfig',
        createdAt: existing.Item?.createdAt ?? now,
        updatedAt: now,
      },
    })
  );

  return json(200, { id: GLOBAL_CONFIG_ID, max_limit: maxLimit });
}

async function handleGetEvents(tableName: string): Promise<APIGatewayProxyResultV2> {
  const events = await scanAllEvents(tableName);
  events.sort((a, b) => {
    const tA = Date.parse(a.timestamp);
    const tB = Date.parse(b.timestamp);
    if (!Number.isNaN(tA) && !Number.isNaN(tB)) {
      return tB - tA;
    }
    return b.timestamp.localeCompare(a.timestamp);
  });
  return json(200, { events });
}

function validateEventPayload(
  body: Record<string, unknown> | null
): { valid: true; data: TransactionEventRecord } | { valid: false; error: string } {
  if (!body) {
    return { valid: false, error: 'Invalid JSON body' };
  }

  const { utr_ref, amount, recipient, source_app, status, limit_applied, timestamp } = body;

  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    return { valid: false, error: 'amount must be a non-negative number' };
  }
  if (typeof recipient !== 'string' || !recipient.trim()) {
    return { valid: false, error: 'recipient is required' };
  }
  if (typeof source_app !== 'string' || !source_app.trim()) {
    return { valid: false, error: 'source_app is required' };
  }
  if (status !== 'BLOCKED' && status !== 'APPROVED') {
    return { valid: false, error: 'status must be BLOCKED or APPROVED' };
  }
  if (typeof limit_applied !== 'number' || !Number.isFinite(limit_applied) || limit_applied <= 0) {
    return { valid: false, error: 'limit_applied must be a positive number' };
  }
  if (typeof timestamp !== 'string' || !timestamp.trim()) {
    return { valid: false, error: 'timestamp is required' };
  }

  const normalizedUtr =
    typeof utr_ref === 'string' && utr_ref.trim()
      ? normalizeUtrRef(utr_ref) ?? utr_ref.trim()
      : null;

  return {
    valid: true,
    data: {
      utr_ref: normalizedUtr,
      amount,
      recipient: recipient.trim(),
      source_app: source_app.trim(),
      status,
      limit_applied,
      timestamp: timestamp.trim(),
    },
  };
}

async function handlePostEvents(
  tableName: string,
  rawBody?: string
): Promise<APIGatewayProxyResultV2> {
  const parsed = validateEventPayload(parseJsonBody(rawBody));
  if (!parsed.valid) {
    return json(400, { error: parsed.error });
  }

  const incoming = parsed.data;

  if (incoming.status === 'APPROVED') {
    const existing = await scanAllEvents(tableName);
    const duplicate = findDuplicateEvent(incoming, existing);
    if (duplicate) {
      return json(200, { ok: true, deduplicated: true, event: duplicate });
    }
  }

  const now = new Date().toISOString();
  const newEvent: TransactionEventRecord = {
    id: randomUUID(),
    ...incoming,
  };

  await ddb.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        ...newEvent,
        __typename: 'TransactionEvent',
        createdAt: now,
        updatedAt: now,
      },
    })
  );

  return json(201, { ok: true, deduplicated: false, event: newEvent });
}

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> => {
  const method = event.requestContext?.http?.method?.toUpperCase() ?? 'GET';
  const path = event.rawPath ?? '/';

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  if (!isAuthorized(event)) {
    return json(401, { error: 'Unauthorized' });
  }

  const eventsTable = process.env.TRANSACTION_EVENT_TABLE_NAME;
  const configTable = process.env.APP_CONFIG_TABLE_NAME;
  if (!eventsTable || !configTable) {
    return json(500, { error: 'Server table configuration missing' });
  }

  try {
    if (path.endsWith('/api/v1/config')) {
      if (method === 'GET') return await handleGetConfig(configTable);
      if (method === 'PUT') return await handlePutConfig(configTable, event.body);
    }

    if (path.endsWith('/api/v1/events')) {
      if (method === 'GET') return await handleGetEvents(eventsTable);
      if (method === 'POST') return await handlePostEvents(eventsTable, event.body);
    }

    return json(404, { error: `Route not found: ${method} ${path}` });
  } catch (err) {
    console.error('ingest-event error:', err);
    return json(500, { error: 'Internal server error' });
  }
};
