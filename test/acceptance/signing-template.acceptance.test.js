const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { assertApiError, createClient, requireAcceptanceApiKey } = require('./helpers.js');

const sourceHtml = (title) => `
  <html>
    <body style="font-family: Arial, sans-serif; padding: 40px;">
      <h2>${title}</h2>
      <div style="margin-top: 30px;">
        <label>Full name</label><br />
        <input type="text" name="employee_name" pdfgate-role="employee" style="width: 300px; height: 30px;" />
      </div>
      <div style="margin-top: 30px;">
        <label>Employee signature</label><br />
        <pdfgate-signature-field name="employee_signature" pdfgate-role="employee" style="width: 200px; height: 60px;"></pdfgate-signature-field>
      </div>
      <div style="margin-top: 30px;">
        <label>Manager signature</label><br />
        <pdfgate-signature-field name="manager_signature" pdfgate-role="manager" style="width: 200px; height: 60px;"></pdfgate-signature-field>
      </div>
    </body>
  </html>
`;

if (requireAcceptanceApiKey('signing template acceptance tests require PDFGATE_API_KEY')) {
  const client = createClient();
  // The envelope is never sent and its recipients are embedded, so no emails are delivered.
  let sourceDocument = null;
  let secondSourceDocument = null;
  let template = null;
  let envelope = null;

  after(async () => {
    // every step is tried, so one failed call leaves nothing else behind
    if (envelope) {
      await client
        .voidEnvelope({ id: envelope.id, reason: 'Acceptance test cleanup' })
        .catch(() => {});
      await client.deleteEnvelope({ id: envelope.id }).catch(() => {});
      for (const recipient of envelope.documents.flatMap((document) => document.recipients)) {
        await client.deleteRecipient({ id: recipient.recipientId }).catch(() => {});
      }
    }
    if (template) {
      await client.deleteSigningTemplate({ id: template.id }).catch(() => {});
    }
    for (const document of [sourceDocument, secondSourceDocument]) {
      if (document) {
        await client.deleteDocument({ documentId: document.id }).catch(() => {});
      }
    }
  });

  test('createSigningTemplate copies the document and returns its roles and fields', async () => {
    sourceDocument = await client.generatePdf({
      html: sourceHtml('Employment contract'),
      enableFormFields: true,
    });

    template = await client.createSigningTemplate({
      name: 'Node SDK Acceptance',
      documents: [{ sourceDocumentId: sourceDocument.id, name: 'Contract' }],
      metadata: { source: 'node-sdk-acceptance' },
    });

    assert.equal(typeof template.id, 'string');
    assert.equal(template.name, 'Node SDK Acceptance');
    assert.equal(template.version, undefined);
    assert.equal(template.updatedAt, undefined);
    assert.deepEqual(template.metadata, { source: 'node-sdk-acceptance' });
    assert.ok(template.createdAt instanceof Date);
    assert.equal(template.documents.length, 1);
    assert.equal(template.documents[0].name, 'Contract');
    assert.notEqual(template.documents[0].documentId, sourceDocument.id);
    assert.deepEqual(
      template.documents[0].roles.map((role) => role.name),
      ['employee', 'manager']
    );
    const employeeFields = template.documents[0].roles[0].fields;
    assert.deepEqual(
      employeeFields.map((field) => `${field.name}:${field.type}`),
      ['employee_name:text', 'employee_signature:signature']
    );
    assert.equal(employeeFields[0].required, true);
    assert.equal(employeeFields[0].page, 1);
  });

  test('createSigningTemplate rejects a source document that does not exist', async () => {
    await assert.rejects(
      async () => {
        await client.createSigningTemplate({
          name: 'Node SDK Acceptance Missing',
          documents: [{ sourceDocumentId: '000000000000000000000000', name: 'Contract' }],
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 404);
        return true;
      }
    );
  });

  test('getSigningTemplate and listSigningTemplates return the signing template', async () => {
    const fetched = await client.getSigningTemplate({ id: template.id });
    assert.equal(fetched.id, template.id);
    assert.equal(fetched.documents[0].documentId, template.documents[0].documentId);

    const list = await client.listSigningTemplates();
    assert.ok(list.signingTemplates.some((item) => item.id === template.id));
    assert.equal(list.pagination.page, 1);
    assert.equal(list.pagination.limit, 20);
    assert.equal(typeof list.pagination.totalRecords, 'number');
    assert.equal(typeof list.pagination.totalPages, 'number');

    const firstOnly = await client.listSigningTemplates({ page: 1, limit: 1 });
    assert.equal(firstOnly.signingTemplates.length, 1);
    assert.equal(firstOnly.signingTemplates[0].id, template.id);
    assert.equal(firstOnly.pagination.limit, 1);
  });

  test('updateSigningTemplate changes the name and the metadata and keeps the documents', async () => {
    const updated = await client.updateSigningTemplate({
      id: template.id,
      name: 'Node SDK Acceptance Renamed',
      metadata: { source: 'node-sdk-acceptance', round: '2' },
    });

    assert.equal(updated.name, 'Node SDK Acceptance Renamed');
    assert.deepEqual(updated.metadata, { source: 'node-sdk-acceptance', round: '2' });
    assert.equal(updated.documents[0].documentId, template.documents[0].documentId);
    assert.ok(updated.updatedAt instanceof Date);
  });

  test('updateSigningTemplate rejects a request without a field to change', async () => {
    await assert.rejects(
      async () => {
        await client.updateSigningTemplate({ id: template.id });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 400);
        return true;
      }
    );
  });

  test('createSigningTemplateEnvelope creates an unsent envelope with the template id and version 1', async () => {
    const stamp = Date.now();
    envelope = await client.createSigningTemplateEnvelope({
      id: template.id,
      requesterName: 'PDFGate Node SDK Acceptance Tests',
      metadata: { source: 'node-sdk-acceptance' },
      documents: [
        {
          documentId: template.documents[0].documentId,
          recipients: [
            {
              role: 'employee',
              email: `node-template-employee-${stamp}@example.com`,
              name: 'Anna Smith',
              embedded: true,
            },
            {
              role: 'manager',
              email: `node-template-manager-${stamp}@example.com`,
              name: 'John Doe',
              embedded: true,
            },
          ],
        },
      ],
    });

    assert.equal(envelope.status, 'created');
    assert.deepEqual(envelope.template, { id: template.id, version: 1 });
    assert.equal(envelope.documents.length, 1);
    assert.notEqual(envelope.documents[0].sourceDocumentId, template.documents[0].documentId);
    assert.equal(envelope.documents[0].recipients.length, 2);

    const fetchedEnvelope = await client.getEnvelope({ id: envelope.id });
    assert.deepEqual(fetchedEnvelope.template, { id: template.id, version: 1 });

    const fetchedTemplate = await client.getSigningTemplate({ id: template.id });
    assert.equal(fetchedTemplate.version, 1);
  });

  test('createSigningTemplateEnvelope rejects a role that has no recipient', async () => {
    await assert.rejects(
      async () => {
        await client.createSigningTemplateEnvelope({
          id: template.id,
          requesterName: 'PDFGate Node SDK Acceptance Tests',
          documents: [
            {
              documentId: template.documents[0].documentId,
              recipients: [
                { role: 'employee', email: 'anna@example.com', name: 'Anna Smith', embedded: true },
              ],
            },
          ],
        });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 400);
        return true;
      }
    );
  });

  test('updateSigningTemplate replaces the documents with new copies', async () => {
    secondSourceDocument = await client.generatePdf({
      html: sourceHtml('Employment contract, second edition'),
      enableFormFields: true,
    });

    const updated = await client.updateSigningTemplate({
      id: template.id,
      documents: [{ sourceDocumentId: secondSourceDocument.id, name: 'Contract v2' }],
    });

    assert.equal(updated.documents.length, 1);
    assert.equal(updated.documents[0].name, 'Contract v2');
    assert.notEqual(updated.documents[0].documentId, template.documents[0].documentId);
    // the version only moves when an envelope is created from the new state
    assert.equal(updated.version, 1);

    const unchangedEnvelope = await client.getEnvelope({ id: envelope.id });
    assert.deepEqual(unchangedEnvelope.template, { id: template.id, version: 1 });
  });

  test('deleteSigningTemplate removes the signing template and keeps the envelope', async () => {
    const response = await client.deleteSigningTemplate({ id: template.id });
    assert.equal(response, undefined);

    await assert.rejects(
      async () => {
        await client.getSigningTemplate({ id: template.id });
      },
      (error) => {
        assertApiError(error);
        assert.equal(error.statusCode, 404);
        return true;
      }
    );

    const keptEnvelope = await client.getEnvelope({ id: envelope.id });
    assert.deepEqual(keptEnvelope.template, { id: template.id, version: 1 });
    template = null;
  });
}
