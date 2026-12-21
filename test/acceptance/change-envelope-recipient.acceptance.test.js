const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const {
  assertApiError,
  createClient,
  getEnvelopeSourcePdf,
  requireAcceptanceApiKey,
} = require('./helpers.js');

if (requireAcceptanceApiKey('change envelope recipient acceptance tests require PDFGATE_API_KEY')) {
  const client = createClient();
  // The recipients are embedded and the envelope is never sent, so no emails are delivered.
  let recipient = null;
  let newRecipient = null;
  let sourceDocument = null;
  let envelope = null;

  before(async () => {
    const stamp = Date.now();
    recipient = await client.createRecipient({
      email: `node-sdk-change-${stamp}@example.com`,
      name: 'Node SDK Change Acceptance',
    });
    newRecipient = await client.createRecipient({
      email: `node-sdk-change-new-${stamp}@example.com`,
      name: 'Node SDK Change Acceptance New',
    });
    sourceDocument = await getEnvelopeSourcePdf(client);

    envelope = await client.createEnvelope({
      requesterName: 'PDFGate Node SDK Acceptance Tests',
      documents: [
        {
          sourceDocumentId: sourceDocument.id,
          name: 'Change Recipient Agreement',
          recipients: [{ recipientId: recipient.id, embedded: true }],
        },
      ],
    });
  });

  after(async () => {
    if (!envelope) return;
    await client.voidEnvelope({ id: envelope.id, reason: 'Acceptance test cleanup' });
    await client.deleteEnvelope({ id: envelope.id });
  });

  test('changeEnvelopeRecipient rejects the same recipient as recipientId and newRecipientId', async () => {
    await assert.rejects(
      async () => {
        await client.changeEnvelopeRecipient({
          id: envelope.id,
          recipientId: recipient.id,
          newRecipientId: recipient.id,
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 400);
        return true;
      }
    );
  });

  test('changeEnvelopeRecipient replaces the recipient and keeps the embedded flag', async () => {
    const changed = await client.changeEnvelopeRecipient({
      id: envelope.id,
      recipientId: recipient.id,
      documentIds: [sourceDocument.id],
      newRecipientId: newRecipient.id,
    });

    assert.equal(changed.id, envelope.id);
    assert.equal(changed.documents[0].recipients.length, 1);

    const envelopeRecipient = changed.documents[0].recipients[0];
    assert.equal(envelopeRecipient.recipientId, newRecipient.id);
    assert.equal(envelopeRecipient.email, newRecipient.email);
    assert.equal(envelopeRecipient.embedded, true);
    assert.equal(envelopeRecipient.status, 'pending');
  });

  test('changeEnvelopeRecipient rejects a recipient who is no longer on the envelope', async () => {
    await assert.rejects(
      async () => {
        await client.changeEnvelopeRecipient({
          id: envelope.id,
          recipientId: recipient.id,
          newRecipientId: newRecipient.id,
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 404);
        return true;
      }
    );
  });
}
