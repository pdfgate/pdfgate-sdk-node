const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const {
  assertApiError,
  createClient,
  getEnvelopeSourcePdf,
  requireAcceptanceApiKey,
} = require('./helpers.js');

// A 240 x 60 and a 120 x 120 pixel PNG.
const LOGO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAPAAAAA8CAIAAADXHaAKAAAAiUlEQVR42u3SAQkAAAzDsJm88wuajxGIgtLkHnZIgKHB0GBoMDSGBkODocHQYGgMDYYGQ4OhwdAYGgwNhgZDg6ExNBgaDA2GBkNjaDA0GBoMDYbG0GBoMDQYGgyNocHQYGgwNIYGQ4OhwdBgaAwNhgZDg6HB0BgaDA2GBkODoTE0GBoMDYYGQ7Ov04xGEOJpAXQAAAAASUVORK5CYII=',
  'base64'
);
const NEW_LOGO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAHgAAAB4CAIAAAC2BqGFAAAArklEQVR42u3QMQEAAAwCIEPYP6sttgcikHIiCkSLRrRo0YgWjWjRohEtGtGiRSNaNKJFi0a0aESLFo1o0YgWLRrRohEtWjSiRSNatGhEi0a0aNGIFo1o0aIRLRrRokUjWjSiRYtGtGhEixaNaNGIFi0a0aIRLVo0okUjWrRoRItGtGjRiBaNaNGiES0a0aJFI1o0okWLRrRoRIsWjWjRiBYtGtGiES1aNKJFI/rfAKziL8Rn5gX8AAAAAElFTkSuQmCC',
  'base64'
);

if (requireAcceptanceApiKey('branding acceptance tests require PDFGATE_API_KEY')) {
  const client = createClient();
  // The branding is never marked as the default, so the account's own default stays as it is.
  // The envelopes are never sent, so no emails are delivered.
  let branding = null;
  const envelopes = [];

  after(async () => {
    // every step is tried, so one failed call leaves nothing else behind
    for (const envelope of envelopes) {
      await client
        .voidEnvelope({ id: envelope.id, reason: 'Acceptance test cleanup' })
        .catch(() => {});
      await client.deleteEnvelope({ id: envelope.id }).catch(() => {});
    }
    if (branding) {
      await client.deleteBranding({ id: branding.id }).catch(() => {});
    }
  });

  test('createBranding uploads the logo and returns the branding', async () => {
    branding = await client.createBranding({
      name: 'Node SDK Acceptance',
      logo: { name: 'logo.png', data: LOGO_PNG },
      primaryColor: '#0055d4',
      metadata: { source: 'node-sdk-acceptance' },
    });

    assert.equal(typeof branding.id, 'string');
    assert.equal(branding.name, 'Node SDK Acceptance');
    assert.equal(branding.isDefault, false);
    assert.equal(branding.logoWidth, 240);
    assert.equal(branding.logoHeight, 60);
    assert.equal(branding.primaryColor, '#0055d4');
    assert.deepEqual(branding.metadata, { source: 'node-sdk-acceptance' });
    assert.match(branding.logoUrl, /\/branding\/logo\/.+\.png$/);
    assert.ok(branding.createdAt instanceof Date);
  });

  test('createBranding rejects a colour that is too light for white text', async () => {
    await assert.rejects(
      async () => {
        await client.createBranding({
          name: 'Node SDK Acceptance Light',
          logo: { name: 'logo.png', data: LOGO_PNG },
          primaryColor: '#ffffff',
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 400);
        return true;
      }
    );
  });

  test('getBranding and listBrandings return the branding', async () => {
    const fetched = await client.getBranding({ id: branding.id });
    assert.equal(fetched.id, branding.id);
    assert.equal(fetched.logoUrl, branding.logoUrl);

    const list = await client.listBrandings();
    assert.ok(Array.isArray(list.brandings));
    assert.ok(list.brandings.some((item) => item.id === branding.id));
  });

  test('updateBranding changes the name and removes the colour with null', async () => {
    const updated = await client.updateBranding({
      id: branding.id,
      name: 'Node SDK Acceptance Renamed',
      primaryColor: null,
    });

    assert.equal(updated.name, 'Node SDK Acceptance Renamed');
    assert.equal(updated.primaryColor, undefined);
    assert.deepEqual(updated.metadata, { source: 'node-sdk-acceptance' });
    assert.equal(updated.logoWidth, 240);
  });

  test('updateBranding replaces the logo and keeps its address', async () => {
    const updated = await client.updateBranding({
      id: branding.id,
      logo: { name: 'new-logo.png', data: NEW_LOGO_PNG },
      primaryColor: '#1a1a1a',
    });

    assert.equal(updated.logoWidth, 120);
    assert.equal(updated.logoHeight, 120);
    assert.equal(updated.logoUrl, branding.logoUrl);
    assert.equal(updated.primaryColor, '#1a1a1a');
    assert.equal(updated.name, 'Node SDK Acceptance Renamed');
  });

  test('createEnvelope takes the branding, the email subject and note and the viewers', async () => {
    const sourceDocument = await getEnvelopeSourcePdf(client);
    const stamp = Date.now();
    const envelope = await client.createEnvelope({
      requesterName: 'PDFGate Node SDK Acceptance Tests',
      brandingId: branding.id,
      requestSubject: 'Please sign {{documentName}}',
      requestNote: 'Hi {{recipientName}},\n{{requesterName}} asks you to sign.',
      viewers: [{ email: `node-sdk-viewer-${stamp}@example.com`, name: 'Node SDK Viewer' }],
      documents: [
        {
          sourceDocumentId: sourceDocument.id,
          name: 'Branding Agreement',
          recipients: [
            {
              email: `node-sdk-branding-${stamp}@example.com`,
              name: 'Node SDK Branding Acceptance',
              requestSubject: 'For you only',
              requestNote: 'This message is for one recipient.',
            },
          ],
        },
      ],
    });
    envelopes.push(envelope);

    assert.equal(envelope.brandingId, branding.id);
    assert.equal(envelope.requestSubject, 'Please sign {{documentName}}');
    assert.equal(
      envelope.requestNote,
      'Hi {{recipientName}},\n{{requesterName}} asks you to sign.'
    );
    assert.equal(envelope.viewers.length, 1);
    assert.equal(envelope.viewers[0].email, `node-sdk-viewer-${stamp}@example.com`);
    assert.equal(envelope.viewers[0].name, 'Node SDK Viewer');
    assert.equal(envelope.viewers[0].previewLink, undefined);

    const recipient = envelope.documents[0].recipients[0];
    assert.equal(recipient.requestSubject, 'For you only');
    assert.equal(recipient.requestNote, 'This message is for one recipient.');

    const fetched = await client.getEnvelope({ id: envelope.id });
    assert.equal(fetched.brandingId, branding.id);
    assert.equal(fetched.viewers.length, 1);
  });

  test('createEnvelope with brandingId null creates an envelope without a branding', async () => {
    const sourceDocument = await getEnvelopeSourcePdf(client);
    const envelope = await client.createEnvelope({
      requesterName: 'PDFGate Node SDK Acceptance Tests',
      brandingId: null,
      documents: [
        {
          sourceDocumentId: sourceDocument.id,
          name: 'No Branding Agreement',
          recipients: [
            { email: `node-sdk-nobrand-${Date.now()}@example.com`, name: 'Node SDK No Branding' },
          ],
        },
      ],
    });
    envelopes.push(envelope);

    assert.equal(envelope.brandingId, undefined);
    assert.equal(envelope.viewers, undefined);
    assert.equal(envelope.requestSubject, undefined);
  });

  test('createEnvelope rejects an unknown placeholder and a viewer who is also a recipient', async () => {
    const sourceDocument = await getEnvelopeSourcePdf(client);
    const email = `node-sdk-refused-${Date.now()}@example.com`;
    const documents = [
      {
        sourceDocumentId: sourceDocument.id,
        name: 'Refused Agreement',
        recipients: [{ email, name: 'Node SDK Refused' }],
      },
    ];

    await assert.rejects(
      async () => {
        await client.createEnvelope({
          requesterName: 'PDFGate Node SDK Acceptance Tests',
          requestSubject: 'Hello {{unknownPlaceholder}}',
          documents,
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 400);
        assert.match(error.message, /unknownPlaceholder/);
        return true;
      }
    );

    await assert.rejects(
      async () => {
        await client.createEnvelope({
          requesterName: 'PDFGate Node SDK Acceptance Tests',
          viewers: [{ email, name: 'Also A Recipient' }],
          documents,
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 400);
        return true;
      }
    );
  });

  test('deleteBranding removes the branding', async () => {
    await client.deleteBranding({ id: branding.id });

    await assert.rejects(
      async () => {
        await client.getBranding({ id: branding.id });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 404);
        return true;
      }
    );
  });
}
