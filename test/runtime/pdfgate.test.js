const assert = require('node:assert/strict');
const test = require('node:test');
const EventEmitter = require('node:events');
const https = require('node:https');
const { createHmac } = require('node:crypto');
const PdfGate = require('../../cjs.cjs');
const { verifySignatureInternal } = require('../../dist/cjs/webhooks/verifySignature.js');

const MOCK_DOC = {
  id: 'doc_123',
  status: 'completed',
  type: 'from_html',
  fileUrl: 'https://example.com/file',
  size: 1234,
  createdAt: '2026-01-01T00:00:00.000Z',
  expiresAt: '2026-01-02T00:00:00.000Z',
};

function createClientWithPostStub() {
  const client = new PdfGate('test_api_key');

  client.api = {
    post: async (...args) => {
      return MOCK_DOC;
    },
    get: async () => {
      throw new Error('Not used in these tests');
    },
  };

  return client;
}

function withMockedHttpsResponse({ statusCode = 200, headers = {}, body }, run) {
  const originalRequest = https.request;
  let lastRequest = null;

  https.request = (options, callback) => {
    const request = new EventEmitter();
    const response = new EventEmitter();
    const writtenChunks = [];

    request.write = (chunk) => {
      writtenChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    };
    request.end = () => {
      response.statusCode = statusCode;
      response.statusMessage = 'OK';
      response.headers = headers;

      callback(response);
      if (body !== undefined) {
        response.emit('data', Buffer.isBuffer(body) ? body : Buffer.from(body));
      }
      response.emit('end');
    };
    request.destroy = (error) => {
      if (error) {
        request.emit('error', error);
      }
    };
    request.setTimeout = () => request;

    request.options = options;
    request.writtenBody = () => Buffer.concat(writtenChunks).toString('utf8');
    lastRequest = request;

    return request;
  };

  return Promise.resolve()
    .then(() => run(() => lastRequest))
    .finally(() => {
      https.request = originalRequest;
    });
}

function buildSignature(secret, timestamp, payload) {
  return createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
}

test("generatePdf keeps validation for required 'url' or 'html'", async () => {
  const client = createClientWithPostStub();

  await assert.rejects(
    () => client.generatePdf({}),
    /You must provide either a 'url' or 'html' parameter/
  );
});

test('createEnvelope serializes nested camelCase fields and builds typed response data', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            status: 'pending',
            recipients: [
              {
                email: 'anna@example.com',
                status: 'pending',
                viewedAt: '2026-01-02T00:00:00.000Z',
                fields: [
                  {
                    name: 'signature',
                    type: 'signature',
                  },
                ],
              },
            ],
          },
        ],
        metadata: {
          customerId: 'cus_123',
        },
      }),
    },
    async (getRequest) => {
      const response = await client.createEnvelope({
        requesterName: 'John Doe',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            name: 'Employment Agreement',
            recipients: [
              {
                email: 'anna@example.com',
                name: 'Anna Smith',
                role: 'signer',
              },
            ],
          },
        ],
        metadata: {
          customerId: 'cus_123',
        },
      });

      capturedRequest = getRequest();

      assert.equal(response.status, 'created');
      assert.ok(response.createdAt instanceof Date);
      assert.equal(response.documents[0].sourceDocumentId, 'doc_123');
      assert.ok(response.documents[0].recipients[0].viewedAt instanceof Date);
      assert.equal(response.documents[0].recipients[0].fields[0].type, 'signature');
      assert.deepEqual(response.metadata, { customerId: 'cus_123' });
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.path, '/envelope');
  assert.equal(requestBody.requesterName, 'John Doe');
  assert.equal(requestBody.documents[0].sourceDocumentId, 'doc_123');
  assert.equal(requestBody.documents[0].name, 'Employment Agreement');
  assert.equal(requestBody.documents[0].recipients[0].email, 'anna@example.com');
  assert.equal(requestBody.documents[0].recipients[0].name, 'Anna Smith');
  assert.equal(requestBody.documents[0].recipients[0].role, 'signer');
  assert.deepEqual(requestBody.metadata, { customerId: 'cus_123' });
});

test('createEnvelope omits undefined optional fields recursively', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_omit',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [],
      }),
    },
    async (getRequest) => {
      await client.createEnvelope({
        requesterName: 'John Doe',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            name: 'Employment Agreement',
            recipients: [
              {
                email: 'anna@example.com',
                name: 'Anna Smith',
              },
            ],
          },
        ],
      });

      capturedRequest = getRequest();
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(Object.prototype.hasOwnProperty.call(requestBody, 'metadata'), false);
  assert.equal(
    Object.prototype.hasOwnProperty.call(requestBody.documents[0].recipients[0], 'role'),
    false
  );
});

test('sendEnvelope posts to the envelope send endpoint and returns the envelope response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'in_progress',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            status: 'pending',
            recipients: [
              {
                email: 'anna@example.com',
                status: 'pending',
                fields: [],
              },
            ],
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.sendEnvelope({
        id: 'env_123',
      });

      capturedRequest = getRequest();

      assert.equal(response.id, 'env_123');
      assert.equal(response.status, 'in_progress');
      assert.ok(response.createdAt instanceof Date);
    }
  );

  assert.equal(capturedRequest.options.path, '/envelope/env_123/send');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('getEnvelope fetches the envelope by id and returns the envelope response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            status: 'pending',
            recipients: [
              {
                email: 'anna@example.com',
                status: 'pending',
                fields: [],
              },
            ],
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.getEnvelope({
        id: 'env_123',
      });

      capturedRequest = getRequest();

      assert.equal(response.id, 'env_123');
      assert.equal(response.status, 'created');
      assert.ok(response.createdAt instanceof Date);
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/envelope/env_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('flattenPdf forwards fieldNames and requests a JSON response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(MOCK_DOC),
    },
    async (getRequest) => {
      const response = await client.flattenPdf({
        documentId: 'doc_123',
        fieldNames: ['name', 'email'],
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'doc_123');
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/forms/flatten');
  assert.deepEqual(requestBody.fieldNames, ['name', 'email']);
  assert.equal(requestBody.jsonResponse, true);
});

test('addFormFields posts fieldOverrides and fields to the forms/fields endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(MOCK_DOC),
    },
    async (getRequest) => {
      const response = await client.addFormFields({
        documentId: 'doc_123',
        fieldOverrides: { signature: { role: 'signer', optional: false } },
        fields: [{ name: 'date', type: 'date', page: 1, x: 10, y: 20, width: 100, height: 30 }],
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'doc_123');
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/forms/fields');
  assert.equal(requestBody.documentId, 'doc_123');
  assert.equal(requestBody.fieldOverrides.signature.role, 'signer');
  assert.equal(requestBody.fields[0].name, 'date');
  assert.equal(requestBody.jsonResponse, true);
});

test('voidEnvelope posts the reason to the envelope void endpoint and returns the envelope response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'voided',
        voidedAt: '2026-01-02T00:00:00.000Z',
        voidReason: 'Contract terms changed',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [],
      }),
    },
    async (getRequest) => {
      const response = await client.voidEnvelope({
        id: 'env_123',
        reason: 'Contract terms changed',
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'env_123');
      assert.equal(response.status, 'voided');
      assert.equal(response.voidReason, 'Contract terms changed');
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/envelope/env_123/void');
  assert.equal(requestBody.reason, 'Contract terms changed');
});

test('voidEnvelope sends an empty body when no reason is provided', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'env_123', status: 'voided', createdAt: '2026-01-01T00:00:00.000Z', documents: [] }),
    },
    async (getRequest) => {
      await client.voidEnvelope({ id: 'env_123' });
      capturedRequest = getRequest();
    }
  );

  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/envelope/env_123/void');
  assert.deepEqual(JSON.parse(capturedRequest.writtenBody()), {});
});

test('deleteEnvelope sends a DELETE request to the envelope endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse({ statusCode: 200, headers: {}, body: '' }, async (getRequest) => {
    const response = await client.deleteEnvelope({ id: 'env_123' });
    capturedRequest = getRequest();
    assert.equal(response, undefined);
  });

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/envelope/env_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('createEnvelope forwards recipientId and embedded and surfaces recipientId in the response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            status: 'pending',
            recipients: [
              {
                recipientId: 'rec_123',
                email: 'anna@example.com',
                embedded: true,
                signingOrder: 2,
                activatedAt: '2026-01-01T00:05:00.000Z',
                status: 'pending',
                fields: [],
              },
            ],
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.createEnvelope({
        requesterName: 'John Doe',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            name: 'Agreement',
            recipients: [{ recipientId: 'rec_123', role: 'signer', embedded: true, signingOrder: 2 }],
          },
        ],
      });

      capturedRequest = getRequest();
      assert.equal(response.documents[0].recipients[0].recipientId, 'rec_123');
      assert.equal(response.documents[0].recipients[0].embedded, true);
      assert.equal(response.documents[0].recipients[0].signingOrder, 2);
      assert.ok(response.documents[0].recipients[0].activatedAt instanceof Date);
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  const sentRecipient = requestBody.documents[0].recipients[0];
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/envelope');
  assert.equal(sentRecipient.recipientId, 'rec_123');
  assert.equal(sentRecipient.embedded, true);
  assert.equal(sentRecipient.signingOrder, 2);
  assert.ok(!('email' in sentRecipient));
  assert.ok(!('name' in sentRecipient));
});

test('createEmbedLink posts the embed link request and returns the url and expiry', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: 'https://document.pdfgate.com/embed/sign/token123',
        expiresAt: '2026-01-01T00:10:00.000Z',
      }),
    },
    async (getRequest) => {
      const response = await client.createEmbedLink({
        id: 'env_123',
        documentId: 'doc_123',
        recipientId: 'rec_123',
        returnUrl: 'https://example.com/done?flow=1',
      });

      capturedRequest = getRequest();
      assert.equal(response.url, 'https://document.pdfgate.com/embed/sign/token123');
      assert.ok(response.expiresAt instanceof Date);
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/envelope/env_123/embed-link');
  assert.deepEqual(requestBody, {
    documentId: 'doc_123',
    recipientId: 'rec_123',
    returnUrl: 'https://example.com/done?flow=1',
  });
});

test('changeEnvelopeRecipient posts the recipient ids to the change recipient endpoint and returns the envelope response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'in_progress',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            name: 'Agreement',
            status: 'pending',
            recipients: [
              {
                recipientId: 'rec_new',
                email: 'maria@example.com',
                role: 'signer',
                status: 'pending',
              },
            ],
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.changeEnvelopeRecipient({
        id: 'env_123',
        recipientId: 'rec_old',
        documentIds: ['doc_123'],
        newRecipientId: 'rec_new',
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'env_123');
      assert.equal(response.status, 'in_progress');
      assert.equal(response.documents[0].recipients[0].recipientId, 'rec_new');
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/envelope/env_123/change-recipient');
  assert.deepEqual(requestBody, {
    recipientId: 'rec_old',
    documentIds: ['doc_123'],
    newRecipientId: 'rec_new',
  });
});

test('changeEnvelopeRecipient leaves documentIds out of the body when it is not given', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [],
      }),
    },
    async (getRequest) => {
      await client.changeEnvelopeRecipient({
        id: 'env_123',
        recipientId: 'rec_old',
        newRecipientId: 'rec_new',
      });

      capturedRequest = getRequest();
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.path, '/envelope/env_123/change-recipient');
  assert.deepEqual(requestBody, { recipientId: 'rec_old', newRecipientId: 'rec_new' });
});

test('WebhookEventType exposes the envelope recipient changed event', () => {
  assert.equal(PdfGate.WebhookEventType.ENVELOPE_RECIPIENT_CHANGED, 'envelope.recipient.changed');
});

const MOCK_BRANDING = {
  id: 'brand_123',
  name: 'Acme Corp',
  isDefault: true,
  logoUrl: 'https://api.pdfgate.com/branding/logo/key.png',
  logoWidth: 480,
  logoHeight: 120,
  primaryColor: '#0055d4',
  metadata: { brand: 'acme' },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

function mockEnvelopeResponse(extra = {}) {
  return {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: 'env_123',
      status: 'created',
      createdAt: '2026-01-01T00:00:00.000Z',
      documents: [],
      ...extra,
    }),
  };
}

test('createEnvelope forwards the branding, the email subject and note and the viewers, and surfaces them in the response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        brandingId: 'brand_123',
        requestSubject: 'Please sign {{documentName}}',
        requestNote: 'Hi {{recipientName}},\nplease sign.',
        viewers: [
          {
            email: 'viewer@example.com',
            name: 'Vera Viewer',
            previewLink: 'https://sign.pdfgate.com/preview/token',
          },
        ],
        documents: [
          {
            sourceDocumentId: 'doc_123',
            status: 'pending',
            recipients: [
              {
                email: 'anna@example.com',
                status: 'pending',
                requestSubject: 'For Anna only',
                requestNote: 'Anna, this one is yours.',
                fields: [],
              },
            ],
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.createEnvelope({
        requesterName: 'Sales',
        brandingId: 'brand_123',
        requestSubject: 'Please sign {{documentName}}',
        requestNote: 'Hi {{recipientName}},\nplease sign.',
        viewers: [{ email: 'viewer@example.com', name: 'Vera Viewer' }],
        documents: [
          {
            sourceDocumentId: 'doc_123',
            name: 'Agreement',
            recipients: [
              {
                email: 'anna@example.com',
                name: 'Anna Smith',
                requestSubject: 'For Anna only',
                requestNote: 'Anna, this one is yours.',
              },
            ],
          },
        ],
      });

      capturedRequest = getRequest();
      assert.equal(response.brandingId, 'brand_123');
      assert.equal(response.requestSubject, 'Please sign {{documentName}}');
      assert.equal(response.requestNote, 'Hi {{recipientName}},\nplease sign.');
      assert.deepEqual(response.viewers, [
        {
          email: 'viewer@example.com',
          name: 'Vera Viewer',
          previewLink: 'https://sign.pdfgate.com/preview/token',
        },
      ]);
      assert.equal(response.documents[0].recipients[0].requestSubject, 'For Anna only');
      assert.equal(response.documents[0].recipients[0].requestNote, 'Anna, this one is yours.');
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.path, '/envelope');
  assert.deepEqual(requestBody, {
    requesterName: 'Sales',
    brandingId: 'brand_123',
    requestSubject: 'Please sign {{documentName}}',
    requestNote: 'Hi {{recipientName}},\nplease sign.',
    viewers: [{ email: 'viewer@example.com', name: 'Vera Viewer' }],
    documents: [
      {
        sourceDocumentId: 'doc_123',
        name: 'Agreement',
        recipients: [
          {
            email: 'anna@example.com',
            name: 'Anna Smith',
            requestSubject: 'For Anna only',
            requestNote: 'Anna, this one is yours.',
          },
        ],
      },
    ],
  });
});

test('createEnvelope sends brandingId null to ask for no branding', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(mockEnvelopeResponse(), async (getRequest) => {
    const response = await client.createEnvelope({
      requesterName: 'Sales',
      brandingId: null,
      metadata: null,
      documents: [],
    });

    capturedRequest = getRequest();
    assert.equal(response.brandingId, undefined);
  });

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.deepEqual(requestBody, { requesterName: 'Sales', brandingId: null, documents: [] });
});

test('createEnvelope leaves brandingId out of the body when it is not given', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(mockEnvelopeResponse(), async (getRequest) => {
    await client.createEnvelope({ requesterName: 'Sales', brandingId: undefined, documents: [] });
    capturedRequest = getRequest();
  });

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.deepEqual(requestBody, { requesterName: 'Sales', documents: [] });
});

test('createBranding posts the logo and the fields as multipart form data and returns the typed response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify(MOCK_BRANDING) },
    async (getRequest) => {
      const response = await client.createBranding({
        name: 'Acme Corp',
        logo: { name: 'logo.png', data: Buffer.from('PNGDATA') },
        primaryColor: '#0055d4',
        isDefault: true,
        metadata: { brand: 'acme' },
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'brand_123');
      assert.equal(response.isDefault, true);
      assert.equal(response.logoWidth, 480);
      assert.equal(response.primaryColor, '#0055d4');
      assert.deepEqual(response.metadata, { brand: 'acme' });
      assert.ok(response.createdAt instanceof Date);
      assert.ok(response.updatedAt instanceof Date);
    }
  );

  const body = capturedRequest.writtenBody();
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/branding');
  assert.match(capturedRequest.options.headers['Content-Type'], /^multipart\/form-data; boundary=/);
  assert.match(
    body,
    /name="logo"; filename="logo\.png"\r\nContent-Type: image\/png\r\n\r\nPNGDATA\r\n/
  );
  assert.match(body, /name="name"\r\n\r\nAcme Corp\r\n/);
  assert.match(body, /name="primaryColor"\r\n\r\n#0055d4\r\n/);
  assert.match(body, /name="isDefault"\r\n\r\ntrue\r\n/);
  assert.match(body, /name="metadata"\r\n\r\n\{"brand":"acme"\}\r\n/);
});

test('createBranding sends a JPG logo with its content type and leaves optional fields out', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify(MOCK_BRANDING) },
    async (getRequest) => {
      await client.createBranding({
        name: 'Acme Corp',
        logo: { name: 'logo.jpg', data: Buffer.from('JPGDATA') },
      });
      capturedRequest = getRequest();
    }
  );

  const body = capturedRequest.writtenBody();
  assert.match(body, /filename="logo\.jpg"\r\nContent-Type: image\/jpeg\r\n/);
  assert.doesNotMatch(body, /name="primaryColor"/);
  assert.doesNotMatch(body, /name="isDefault"/);
  assert.doesNotMatch(body, /name="metadata"/);
});

test('listBrandings fetches the brandings of the account', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brandings: [MOCK_BRANDING] }),
    },
    async (getRequest) => {
      const response = await client.listBrandings();

      capturedRequest = getRequest();
      assert.equal(response.brandings.length, 1);
      assert.equal(response.brandings[0].id, 'brand_123');
      assert.ok(response.brandings[0].createdAt instanceof Date);
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/brandings');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('getBranding fetches the branding by id', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify(MOCK_BRANDING) },
    async (getRequest) => {
      const response = await client.getBranding({ id: 'brand_123' });

      capturedRequest = getRequest();
      assert.equal(response.name, 'Acme Corp');
      assert.equal(response.logoUrl, 'https://api.pdfgate.com/branding/logo/key.png');
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/branding/brand_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('updateBranding sends a JSON PATCH with only the given fields', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify(MOCK_BRANDING) },
    async (getRequest) => {
      const response = await client.updateBranding({
        id: 'brand_123',
        name: 'Acme Corp',
        isDefault: false,
        metadata: { brand: 'acme' },
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'brand_123');
    }
  );

  assert.equal(capturedRequest.options.method, 'PATCH');
  assert.equal(capturedRequest.options.path, '/branding/brand_123');
  assert.equal(capturedRequest.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(capturedRequest.writtenBody()), {
    name: 'Acme Corp',
    isDefault: false,
    metadata: { brand: 'acme' },
  });
});

test('updateBranding sends primaryColor null to remove the colour', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify(MOCK_BRANDING) },
    async (getRequest) => {
      await client.updateBranding({ id: 'brand_123', primaryColor: null, name: null });
      capturedRequest = getRequest();
    }
  );

  assert.deepEqual(JSON.parse(capturedRequest.writtenBody()), { primaryColor: null });
});

test('updateBranding with a logo sends multipart form data, with an empty colour to remove it', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify(MOCK_BRANDING) },
    async (getRequest) => {
      await client.updateBranding({
        id: 'brand_123',
        logo: { name: 'new-logo.jpeg', data: Buffer.from('NEWLOGO') },
        primaryColor: null,
        isDefault: false,
      });
      capturedRequest = getRequest();
    }
  );

  const body = capturedRequest.writtenBody();
  assert.equal(capturedRequest.options.method, 'PATCH');
  assert.equal(capturedRequest.options.path, '/branding/brand_123');
  assert.match(capturedRequest.options.headers['Content-Type'], /^multipart\/form-data; boundary=/);
  assert.match(
    body,
    /name="logo"; filename="new-logo\.jpeg"\r\nContent-Type: image\/jpeg\r\n\r\nNEWLOGO\r\n/
  );
  assert.match(body, /name="primaryColor"\r\n\r\n\r\n/);
  assert.match(body, /name="isDefault"\r\n\r\nfalse\r\n/);
  assert.doesNotMatch(body, /name="name"/);
});

test('deleteBranding sends a DELETE request to the branding endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse({ statusCode: 204 }, async (getRequest) => {
    const response = await client.deleteBranding({ id: 'brand_123' });
    capturedRequest = getRequest();
    assert.equal(response, undefined);
  });

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/branding/brand_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

const MOCK_SIGNING_TEMPLATE = {
  id: 'tpl_123',
  name: 'Employment contract',
  version: 2,
  documents: [
    {
      documentId: 'tdoc_123',
      name: 'Contract',
      roles: [
        {
          name: 'employee',
          fields: [
            { name: 'employee_name', type: 'text', required: true, page: 1, disabled: false },
            {
              name: 'start_date',
              type: 'date',
              required: true,
              page: 1,
              format: 'dd/mm/yyyy',
              disabled: false,
            },
          ],
        },
        {
          name: 'manager',
          fields: [{ name: 'manager_signature', type: 'signature', required: true, page: 2 }],
        },
      ],
    },
  ],
  metadata: { department: 'hr' },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

test('createSigningTemplate posts the name, the documents and the metadata and returns the typed response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      statusCode: 201,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(MOCK_SIGNING_TEMPLATE),
    },
    async (getRequest) => {
      const response = await client.createSigningTemplate({
        name: 'Employment contract',
        documents: [{ sourceDocumentId: 'doc_123', name: 'Contract' }],
        metadata: { department: 'hr' },
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'tpl_123');
      assert.equal(response.version, 2);
      assert.equal(response.documents[0].documentId, 'tdoc_123');
      assert.deepEqual(
        response.documents[0].roles.map((role) => role.name),
        ['employee', 'manager']
      );
      assert.equal(response.documents[0].roles[0].fields[1].format, 'dd/mm/yyyy');
      assert.ok(response.createdAt instanceof Date);
      assert.ok(response.updatedAt instanceof Date);
    }
  );

  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/signing-template');
  assert.equal(capturedRequest.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(capturedRequest.writtenBody()), {
    name: 'Employment contract',
    documents: [{ sourceDocumentId: 'doc_123', name: 'Contract' }],
    metadata: { department: 'hr' },
  });
});

test('listSigningTemplates sends no query string without parameters', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        signingTemplates: [MOCK_SIGNING_TEMPLATE],
        pagination: { page: 1, limit: 20, totalRecords: 1, totalPages: 1 },
      }),
    },
    async (getRequest) => {
      const response = await client.listSigningTemplates();

      capturedRequest = getRequest();
      assert.equal(response.signingTemplates.length, 1);
      assert.equal(response.signingTemplates[0].id, 'tpl_123');
      assert.ok(response.signingTemplates[0].createdAt instanceof Date);
      assert.deepEqual(response.pagination, {
        page: 1,
        limit: 20,
        totalRecords: 1,
        totalPages: 1,
      });
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/signing-templates');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('listSigningTemplates sends page and limit as query parameters', async () => {
  const client = new PdfGate('test_api_key');
  const paths = [];

  for (const params of [{ page: 2, limit: 50 }, { limit: 5 }, { page: 3 }]) {
    await withMockedHttpsResponse(
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          signingTemplates: [],
          pagination: { page: 1, limit: 20, totalRecords: 0, totalPages: 0 },
        }),
      },
      async (getRequest) => {
        await client.listSigningTemplates(params);
        paths.push(getRequest().options.path);
      }
    );
  }

  assert.deepEqual(paths, [
    '/signing-templates?page=2&limit=50',
    '/signing-templates?limit=5',
    '/signing-templates?page=3',
  ]);
});

test('getSigningTemplate fetches the signing template by id', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...MOCK_SIGNING_TEMPLATE, version: undefined, updatedAt: undefined }),
    },
    async (getRequest) => {
      const response = await client.getSigningTemplate({ id: 'tpl_123' });

      capturedRequest = getRequest();
      assert.equal(response.name, 'Employment contract');
      assert.equal(response.version, undefined);
      assert.equal(response.updatedAt, undefined);
      assert.equal(response.documents[0].roles[1].fields[0].type, 'signature');
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/signing-template/tpl_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('updateSigningTemplate sends a PATCH with only the given fields', async () => {
  const client = new PdfGate('test_api_key');
  const bodies = [];
  let capturedRequest = null;

  for (const params of [
    { id: 'tpl_123', name: 'Employment contract 2026' },
    { id: 'tpl_123', metadata: { department: 'hr', year: '2026' } },
    { id: 'tpl_123', documents: [{ sourceDocumentId: 'doc_456', name: 'Contract' }] },
  ]) {
    await withMockedHttpsResponse(
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(MOCK_SIGNING_TEMPLATE),
      },
      async (getRequest) => {
        const response = await client.updateSigningTemplate(params);

        capturedRequest = getRequest();
        bodies.push(JSON.parse(capturedRequest.writtenBody()));
        assert.equal(response.id, 'tpl_123');
      }
    );
  }

  assert.equal(capturedRequest.options.method, 'PATCH');
  assert.equal(capturedRequest.options.path, '/signing-template/tpl_123');
  assert.equal(capturedRequest.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(bodies, [
    { name: 'Employment contract 2026' },
    { metadata: { department: 'hr', year: '2026' } },
    { documents: [{ sourceDocumentId: 'doc_456', name: 'Contract' }] },
  ]);
});

test('deleteSigningTemplate sends a DELETE request to the signing template endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse({ statusCode: 204 }, async (getRequest) => {
    const response = await client.deleteSigningTemplate({ id: 'tpl_123' });
    capturedRequest = getRequest();
    assert.equal(response, undefined);
  });

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/signing-template/tpl_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('createSigningTemplateEnvelope posts the envelope without the template id in the body and surfaces the template', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    mockEnvelopeResponse({ template: { id: 'tpl_123', version: 2 } }),
    async (getRequest) => {
      const response = await client.createSigningTemplateEnvelope({
        id: 'tpl_123',
        requesterName: 'John Doe',
        requestSubject: 'Please sign {{documentName}}',
        viewers: [{ email: 'vera@example.com', name: 'Vera Viewer' }],
        metadata: { customerId: 'cus_123' },
        documents: [
          {
            documentId: 'tdoc_123',
            name: 'Contract for Anna',
            recipients: [
              { role: 'employee', email: 'anna@example.com', name: 'Anna Smith', signingOrder: 1 },
              { role: 'manager', recipientId: 'rec_123', signingOrder: 2, autoSign: true },
            ],
          },
        ],
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'env_123');
      assert.equal(response.status, 'created');
      assert.deepEqual(response.template, { id: 'tpl_123', version: 2 });
    }
  );

  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/signing-template/tpl_123/envelope');
  assert.equal(capturedRequest.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(capturedRequest.writtenBody()), {
    requesterName: 'John Doe',
    requestSubject: 'Please sign {{documentName}}',
    viewers: [{ email: 'vera@example.com', name: 'Vera Viewer' }],
    metadata: { customerId: 'cus_123' },
    documents: [
      {
        documentId: 'tdoc_123',
        name: 'Contract for Anna',
        recipients: [
          { role: 'employee', email: 'anna@example.com', name: 'Anna Smith', signingOrder: 1 },
          { role: 'manager', recipientId: 'rec_123', signingOrder: 2, autoSign: true },
        ],
      },
    ],
  });
});

test('createSigningTemplateEnvelope sends brandingId null to use no branding', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(mockEnvelopeResponse(), async (getRequest) => {
    await client.createSigningTemplateEnvelope({
      id: 'tpl_123',
      requesterName: 'John Doe',
      brandingId: null,
      documents: [
        { documentId: 'tdoc_123', recipients: [{ role: 'employee', recipientId: 'rec_123' }] },
      ],
    });
    capturedRequest = getRequest();
  });

  const body = JSON.parse(capturedRequest.writtenBody());
  assert.equal(body.brandingId, null);
  assert.ok('brandingId' in body);
  assert.ok(!('id' in body));
});

test('an envelope that was not created from a signing template has no template', async () => {
  const client = new PdfGate('test_api_key');

  await withMockedHttpsResponse(mockEnvelopeResponse(), async () => {
    const response = await client.getEnvelope({ id: 'env_123' });
    assert.equal(response.template, undefined);
  });
});

test('createRecipient posts the recipient to the recipient endpoint and returns the typed response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'rec_123',
        email: 'anna@example.com',
        name: 'Anna Smith',
        metadata: { customerId: 'cus_1' },
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      }),
    },
    async (getRequest) => {
      const response = await client.createRecipient({
        email: 'anna@example.com',
        name: 'Anna Smith',
        metadata: { customerId: 'cus_1' },
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'rec_123');
      assert.equal(response.email, 'anna@example.com');
      assert.ok(response.createdAt instanceof Date);
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/recipient');
  assert.deepEqual(requestBody, {
    email: 'anna@example.com',
    name: 'Anna Smith',
    metadata: { customerId: 'cus_1' },
  });
});

test('listRecipients sends the email as an encoded query parameter', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        recipients: [
          {
            id: 'rec_123',
            email: 'anna+test@example.com',
            name: 'Anna Smith',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.listRecipients({ email: 'anna+test@example.com' });

      capturedRequest = getRequest();
      assert.equal(response.recipients.length, 1);
      assert.equal(response.recipients[0].id, 'rec_123');
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/recipients?email=anna%2Btest%40example.com');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('getRecipient fetches the recipient by id', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'rec_123',
        email: 'anna@example.com',
        name: 'Anna Smith',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    },
    async (getRequest) => {
      const response = await client.getRecipient({ id: 'rec_123' });

      capturedRequest = getRequest();
      assert.equal(response.id, 'rec_123');
      assert.equal(response.name, 'Anna Smith');
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/recipient/rec_123');
});

test('updateRecipient sends a PATCH with only the name and metadata in the body', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'rec_123',
        email: 'anna@example.com',
        name: 'Anna Smith-Jones',
        metadata: { tier: 'gold' },
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
      }),
    },
    async (getRequest) => {
      const response = await client.updateRecipient({
        id: 'rec_123',
        name: 'Anna Smith-Jones',
        metadata: { tier: 'gold' },
      });

      capturedRequest = getRequest();
      assert.equal(response.name, 'Anna Smith-Jones');
      assert.ok(response.updatedAt instanceof Date);
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'PATCH');
  assert.equal(capturedRequest.options.path, '/recipient/rec_123');
  assert.deepEqual(requestBody, { name: 'Anna Smith-Jones', metadata: { tier: 'gold' } });
});

test('deleteRecipient sends a DELETE request to the recipient endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse({ statusCode: 204, headers: {}, body: '' }, async (getRequest) => {
    const response = await client.deleteRecipient({ id: 'rec_123' });
    capturedRequest = getRequest();
    assert.equal(response, undefined);
  });

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/recipient/rec_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('requestRecipientSignature posts to the signature request endpoint and returns the pending signature', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      statusCode: 201,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'rec_123',
        email: 'anna@example.com',
        name: 'Anna Smith',
        createdAt: '2026-01-01T00:00:00.000Z',
        signature: { status: 'pending', requestedAt: '2026-01-03T00:00:00.000Z', useCount: 0 },
      }),
    },
    async (getRequest) => {
      const response = await client.requestRecipientSignature({ id: 'rec_123' });

      capturedRequest = getRequest();
      assert.equal(response.id, 'rec_123');
      assert.equal(response.signature.status, 'pending');
      assert.equal(response.signature.useCount, 0);
      assert.ok(response.signature.requestedAt instanceof Date);
    }
  );

  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/recipient/rec_123/signature/request');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('getRecipient surfaces an active stored signature with its image', async () => {
  const client = new PdfGate('test_api_key');

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'rec_123',
        email: 'anna@example.com',
        createdAt: '2026-01-01T00:00:00.000Z',
        signature: {
          status: 'active',
          requestedAt: '2026-01-03T00:00:00.000Z',
          adoptionMethod: 'type_signature',
          enrolledAt: '2026-01-04T00:00:00.000Z',
          lastUsedAt: '2026-01-05T00:00:00.000Z',
          useCount: 2,
          image: 'data:image/png;base64,AAAA',
        },
      }),
    },
    async () => {
      const response = await client.getRecipient({ id: 'rec_123' });

      assert.equal(response.signature.status, 'active');
      assert.equal(response.signature.adoptionMethod, 'type_signature');
      assert.ok(response.signature.enrolledAt instanceof Date);
      assert.ok(response.signature.lastUsedAt instanceof Date);
      assert.equal(response.signature.useCount, 2);
      assert.equal(response.signature.image, 'data:image/png;base64,AAAA');
    }
  );
});

test('removeRecipientSignature sends a DELETE to the signature endpoint and returns the recipient', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'rec_123',
        email: 'anna@example.com',
        createdAt: '2026-01-01T00:00:00.000Z',
        signature: { status: 'revoked', revokedAt: '2026-01-06T00:00:00.000Z', useCount: 2 },
      }),
    },
    async (getRequest) => {
      const response = await client.removeRecipientSignature({ id: 'rec_123' });

      capturedRequest = getRequest();
      assert.equal(response.signature.status, 'revoked');
      assert.ok(response.signature.revokedAt instanceof Date);
      assert.equal(response.signature.image, undefined);
    }
  );

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/recipient/rec_123/signature');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('createEnvelope forwards autoSign and sendSignedCopy and surfaces them in the response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'env_123',
        status: 'created',
        createdAt: '2026-01-01T00:00:00.000Z',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            status: 'pending',
            recipients: [
              {
                recipientId: 'rec_123',
                email: 'ceo@example.com',
                embedded: false,
                autoSign: true,
                sendSignedCopy: false,
                status: 'pending',
                fields: [],
              },
            ],
          },
        ],
      }),
    },
    async (getRequest) => {
      const response = await client.createEnvelope({
        requesterName: 'HR',
        documents: [
          {
            sourceDocumentId: 'doc_123',
            name: 'Contract',
            recipients: [{ recipientId: 'rec_123', role: 'ceo', autoSign: true, sendSignedCopy: false }],
          },
        ],
      });

      capturedRequest = getRequest();
      assert.equal(response.documents[0].recipients[0].autoSign, true);
      assert.equal(response.documents[0].recipients[0].sendSignedCopy, false);
    }
  );

  const sentRecipient = JSON.parse(capturedRequest.writtenBody()).documents[0].recipients[0];
  assert.equal(sentRecipient.autoSign, true);
  assert.equal(sentRecipient.sendSignedCopy, false);
});

test('deleteDocument sends a DELETE request to the document endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse({ statusCode: 204, headers: {}, body: '' }, async (getRequest) => {
    const response = await client.deleteDocument({ documentId: 'doc_123' });
    capturedRequest = getRequest();
    assert.equal(response, undefined);
  });

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/document/doc_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('createWebhook posts the webhook config and returns the typed response', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'wh_123',
        url: 'https://example.com/hook',
        eventTypes: ['envelope.completed'],
        status: 'active',
        secret: 'whsec_abc',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    },
    async (getRequest) => {
      const response = await client.createWebhook({
        url: 'https://example.com/hook',
        eventTypes: ['envelope.completed'],
        description: 'my hook',
      });

      capturedRequest = getRequest();
      assert.equal(response.id, 'wh_123');
      assert.equal(response.secret, 'whsec_abc');
      assert.ok(response.createdAt instanceof Date);
    }
  );

  const requestBody = JSON.parse(capturedRequest.writtenBody());
  assert.equal(capturedRequest.options.method, 'POST');
  assert.equal(capturedRequest.options.path, '/webhook');
  assert.equal(requestBody.url, 'https://example.com/hook');
  assert.deepEqual(requestBody.eventTypes, ['envelope.completed']);
  assert.equal(requestBody.description, 'my hook');
});

test('getWebhook fetches the webhook by id', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse(
    {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: 'wh_123',
        url: 'https://example.com/hook',
        eventTypes: ['envelope.sent'],
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    },
    async (getRequest) => {
      const response = await client.getWebhook({ id: 'wh_123' });
      capturedRequest = getRequest();
      assert.equal(response.id, 'wh_123');
      assert.equal(response.status, 'active');
    }
  );

  assert.equal(capturedRequest.options.method, 'GET');
  assert.equal(capturedRequest.options.path, '/webhook/wh_123');
  assert.equal(capturedRequest.writtenBody(), '');
});

test('deleteWebhook sends a DELETE request to the webhook endpoint', async () => {
  const client = new PdfGate('test_api_key');
  let capturedRequest = null;

  await withMockedHttpsResponse({ statusCode: 204, headers: {}, body: '' }, async (getRequest) => {
    const response = await client.deleteWebhook({ id: 'wh_123' });
    capturedRequest = getRequest();
    assert.equal(response, undefined);
  });

  assert.equal(capturedRequest.options.method, 'DELETE');
  assert.equal(capturedRequest.options.path, '/webhook/wh_123');
});

test('verifySignature succeeds when the signature is valid', () => {
  const secret = 'whsecret_test';
  const timestamp = 1712345678;
  const payload = '{"id":"123"}';
  const signature = buildSignature(secret, timestamp, payload);

  assert.deepEqual(
    verifySignatureInternal(secret, `t=${timestamp},v1=${signature}`, Buffer.from(payload), {
      currentTimestamp: timestamp,
    }),
    { id: '123' }
  );
});

test('verifySignature succeeds when one of multiple v1 signatures is valid', () => {
  const secret = 'whsecret_test';
  const timestamp = 1712345678;
  const payload = '{"id":"123"}';
  const signature = buildSignature(secret, timestamp, payload);

  assert.deepEqual(
    verifySignatureInternal(
      secret,
      `t=${timestamp},v1=deadbeef,v1=${signature},v1=badc0ffee`,
      Buffer.from(payload),
      {
        currentTimestamp: timestamp,
      }
    ),
    { id: '123' }
  );
});

test('verifySignature fails when the header is missing a valid signature', () => {
  assert.throws(() => {
    verifySignatureInternal('whsecret_test', 't=1712345678', Buffer.from('{}'), {
      currentTimestamp: 1712345678,
    });
  }, /Missing signature/);
});

test('verifySignature fails when the header is missing the timestamp', () => {
  assert.throws(() => {
    verifySignatureInternal('whsecret_test', 'v1=deadbeef', Buffer.from('{}'), {
      currentTimestamp: 1712345678,
    });
  }, /Missing timestamp/);
});

test('verifySignature fails when the signature is expired', () => {
  const secret = 'whsecret_test';
  const timestamp = 1712345678;
  const payload = '{"id":"evt_123"}';
  const signature = buildSignature(secret, timestamp, payload);

  assert.throws(() => {
    verifySignatureInternal(secret, `t=${timestamp},v1=${signature}`, Buffer.from(payload), {
      currentTimestamp: timestamp + 301,
    });
  }, /Signature expired/);
});

test('verifySignature fails when the signature is invalid', () => {
  assert.throws(() => {
    verifySignatureInternal('whsecret_test', 't=1712345678,v1=deadbeef', Buffer.from('{}'), {
      currentTimestamp: 1712345678,
    });
  }, /Invalid signature/);
});
