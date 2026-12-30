# PDFGate Node.js SDK

Official npm package for using the [PDFGate](https://pdfgate.com) API from Node.js and TypeScript applications.

Use `pdfgate` to generate PDFs from HTML or URLs, upload and delete stored PDFs, create signing envelopes, manage and verify webhooks, and run PDF operations such as flattening, adding form fields, compression, watermarking, encryption, and form-data extraction.

📘 Documentation: https://pdfgate.com/documentation  
🔑 Dashboard & API keys: https://dashboard.pdfgate.com

---

## Table of contents

- [Installation](#installation)
- [Requirements](#requirements)
- [Create a client](#create-a-client)
- [Quick start](#quick-start)
- [Module formats](#module-formats)
- [Response objects](#response-objects)
- [Examples](#examples)
- [Envelope signing workflows](#envelope-signing-workflows)
- [Managing webhooks](#managing-webhooks)
- [Webhook signature verification](#webhook-signature-verification)
- [Development](#development)
- [Publishing](#publishing)

---

## Installation

```bash
npm install pdfgate
# or
yarn add pdfgate
# or
pnpm add pdfgate
```

---

## Requirements

- Node.js 18 or newer is recommended.
- TypeScript users get bundled types from the package.
- API keys must start with `test_` for sandbox or `live_` for production.

---

## Create a client

```ts
import PdfGate from 'pdfgate';

const client = new PdfGate(process.env.PDFGATE_API_KEY);
```

The SDK selects the API host from the key prefix:

- `test_...` uses the PDFGate sandbox API
- `live_...` uses the PDFGate production API

---

## Quick start

```ts
import PdfGate from 'pdfgate';

const client = new PdfGate(process.env.PDFGATE_API_KEY);

const doc = await client.generatePdf({
  html: '<h1>Hello from PDFGate</h1>',
  preSignedUrlExpiresIn: 3600,
});

console.log(doc.id, doc.fileUrl);

const pdfBuffer = await client.getFile({
  documentId: doc.id,
});
```

---

## Module formats

### ESM

```ts
import PdfGate from 'pdfgate';

const client = new PdfGate(process.env.PDFGATE_API_KEY);
```

### CommonJS

```cjs
const PdfGate = require('pdfgate');

const client = new PdfGate(process.env.PDFGATE_API_KEY);
```

---

## Response objects

PDF processing methods return a typed `PdfGateDocument` object:

- `generatePdf`
- `uploadFile`
- `flattenPdf`
- `addFormFields`
- `compressPdf`
- `watermarkPdf`
- `protectPdf`

The SDK sends `jsonResponse: true` internally for processing endpoints that require it. You do not need to pass that flag yourself.

`deleteDocument` returns `void`.

Envelope methods return `PdfGateEnvelope` objects:

- `createEnvelope`
- `sendEnvelope`
- `getEnvelope`
- `voidEnvelope`
- `changeEnvelopeRecipient`

`deleteEnvelope` returns `void`.

`createEmbedLink` returns an `EmbedLinkResponse` with the signing `url` and its `expiresAt`.

Recipient methods (`createRecipient`, `getRecipient`, `updateRecipient`) return a `PdfGateRecipient` object; `listRecipients` returns an object with a `recipients` array.

Branding methods (`createBranding`, `getBranding`, `updateBranding`) return a `PdfGateBranding` object; `listBrandings` returns an object with a `brandings` array and `deleteBranding` returns `void`.

Webhook management methods (`createWebhook`, `getWebhook`) return a `WebhookResponse` object; `deleteWebhook` returns `void`.

```ts
const doc = await client.generatePdf({
  url: 'https://example.com',
  preSignedUrlExpiresIn: 3600, // Use this to return fileUrl
});

console.log(doc);
```

Call `getFile` when you need raw PDF bytes.

---

## Examples

### Generate a PDF from a URL

```ts
const doc = await client.generatePdf({
  url: 'https://example.com/',
  scale: 1.3,
  preSignedUrlExpiresIn: 3600,
});

console.log(doc.fileUrl);
```

---

### Generate a PDF from HTML with fillable fields

```ts
const doc = await client.generatePdf({
  html: '<div><p>Hello World</p> <div><input type="text" name="textfield"/></div></div>',
  enableFormFields: true,
});

console.log(doc.id);
```

---

### Get document metadata

```ts
const doc = await client.getDocument({
  id: 'DOCUMENT_ID',
  preSignedUrlExpiresIn: 86400,
});

console.log(doc);
```

---

### Upload a PDF file for later operations

```ts
import fs from 'fs';

const bytes = fs.readFileSync('document.pdf');

const doc = await client.uploadFile({
  file: { name: 'document.pdf', data: Buffer.from(bytes) },
  preSignedUrlExpiresIn: 3600,
});

console.log(doc.id, doc.type); // type = "uploaded"
```

You can also upload from a public URL:

```ts
const doc = await client.uploadFile({
  url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
});
```

When both `file` and `url` are provided, `file` is prioritized and the SDK sends multipart data.

---

### Download a stored PDF file

```ts
import fs from 'fs';

const file = await client.getFile({
  documentId: 'DOCUMENT_ID',
});

fs.writeFileSync('out.pdf', file);
```

---

### Flatten a PDF (make form fields non-editable)

```ts
const doc = await client.flattenPdf({
  documentId: 'DOCUMENT_ID',
  // Optional: flatten only these fields and leave the rest interactive.
  // Omit fieldNames to flatten the whole document.
  fieldNames: ['signature', 'date'],
});

console.log(doc);
```

---

### Add form fields to a PDF

```ts
import { DocumentFieldType } from 'pdfgate';

const doc = await client.addFormFields({
  documentId: 'DOCUMENT_ID',
  // Customize placeholder fields detected in the PDF, keyed by field name.
  fieldOverrides: {
    signature: { role: 'signer', optional: false },
  },
  // Or place fields at explicit positions on a given page.
  fields: [
    {
      name: 'signed_on',
      type: DocumentFieldType.DATE,
      page: 1,
      x: 100,
      y: 650,
      width: 160,
      height: 24,
    },
  ],
});

console.log(doc);
```

---

### Delete a stored document

```ts
await client.deleteDocument({ documentId: 'DOCUMENT_ID' });
```

A document referenced by a draft or in-progress envelope cannot be deleted until those envelopes are completed or expired.

---

### Compress a PDF

```ts
const doc = await client.compressPdf({
  documentId: 'DOCUMENT_ID',
  linearize: false,
});

console.log(doc);
```

---

### Watermark a PDF

```ts
import fs from 'fs';

const font = fs.readFileSync('font.ttf');

const doc = await client.watermarkPdf({
  documentId: 'DOCUMENT_ID',
  type: 'text',
  fontFile: { name: 'font.ttf', data: Buffer.from(font) }, // use your own font file
  text: 'My watermark',
  rotate: 30,
  opacity: 0.3,
});

console.log(doc);
```

---

### Protect (encrypt) a PDF

```ts
const doc = await client.protectPdf({
  documentId: 'DOCUMENT_ID',
  algorithm: 'AES256',
  userPassword: 'user',
  ownerPassword: 'owner',
  disableEditing: true,
  disableCopy: true,
  disablePrint: true,
  encryptMetadata: true,
});

console.log(doc);
```

---

### Extract PDF form data

```ts
const data = await client.extractPdfFormData({
  documentId: 'DOCUMENT_ID',
});

console.log(data);
```

---

## Envelope signing workflows

Use envelopes when a generated PDF needs to be sent to one or more recipients for signing. Each envelope document references a stored source document and defines the recipients that should complete that document.

### Create an envelope with recipient reminders

```ts
const envelope = await client.createEnvelope({
  requesterName: 'John Doe',
  documents: [
    {
      sourceDocumentId: 'DOCUMENT_ID',
      name: 'Employment Agreement',
      recipients: [
        {
          email: 'anna@example.com',
          name: 'Anna Smith',
          role: 'signer',
          signingOrder: 1,
          reminderIntervalDays: 2,
          reminderAttempts: 3,
        },
        {
          email: 'mark@example.com',
          name: 'Mark Jones',
          role: 'countersigner',
          signingOrder: 2,
        },
      ],
    },
  ],
  metadata: {
    customerId: 'cus_123',
  },
});

console.log(envelope.id, envelope.status);
```

Recipient reminder settings are optional:

- `reminderIntervalDays` controls how many days PDFGate waits between reminder emails.
- `reminderAttempts` controls how many reminders should be sent to the recipient (min 1, max 10, defaults to 5).

Signing order is optional:

- `signingOrder` makes recipients sign in sequence, starting from 1. Recipients sign one after another in this order and a recipient is activated once everyone with a lower value has signed. Recipients with the same value can sign in parallel. Provide it for every recipient of a document or for none. Omitted, all recipients can sign immediately. The `envelope.recipient.activated` webhook event fires when it becomes a recipient's turn.

Automatic signing is optional:

- `autoSign` applies the stored signature of the referenced recipient on their behalf when their turn to sign comes, with no signing session or email. Requires `recipientId` pointing to a recipient with an active stored signature (see [Automatic signing](#automatic-signing)) and cannot be combined with `embedded`. Every required field of the recipient must already have a value before the document is sent, except signature and auto-filled date fields.
- `sendSignedCopy` controls whether the recipient is emailed the signed document when the document completes. Defaults to `true` for recipients who sign through the emailed signing link and `false` for embedded and automatic signing recipients.

Envelope expiration is optional:

- `expiresInDays` controls how many days until the envelope and its signing links expire, counted from creation (min 1, max 90). Defaults to the account's envelope expiration setting.

---

### Set the email subject and message, and add viewers

The signature request email can carry your own subject and message. Set `requestSubject` and `requestNote` on the envelope for every recipient, or on a recipient for that recipient only. A value on a recipient overrides the envelope's value and the default subject or text. The reminder emails use the same subject with `Reminder:` in front, and the same message.

```ts
const envelope = await client.createEnvelope({
  requesterName: 'John Doe',
  requestSubject: 'Please sign {{documentName}}',
  requestNote: 'Hi {{recipientName}},\n{{requesterName}} asks you to sign before Friday.',
  viewers: [{ email: 'legal@example.com', name: 'Legal Team' }],
  documents: [
    {
      sourceDocumentId: 'DOCUMENT_ID',
      name: 'Employment Agreement',
      recipients: [
        { email: 'anna@example.com', name: 'Anna Smith' },
        {
          email: 'mark@example.com',
          name: 'Mark Jones',
          requestSubject: 'Your countersignature is needed',
          requestNote: 'Mark, please countersign after Anna.',
        },
      ],
    },
  ],
});

console.log(envelope.viewers);
```

- `requestSubject` is one line of up to 200 characters. `requestNote` is plain text of up to 2,000 characters and keeps its line breaks.
- The placeholders `{{documentName}}`, `{{recipientName}}` and `{{requesterName}}` are replaced with the real values when the email is sent. Any other placeholder is refused.
- `viewers` are up to 10 people who do not sign. Each viewer gets an email when a document of the envelope is completed, with a link to the signed documents and their audit logs. A viewer cannot be a recipient of the envelope, and viewers cannot be changed after the envelope is created. The link is returned as `previewLink` on each viewer once a document is completed.

---

### Send an envelope

```ts
const envelope = await client.sendEnvelope({
  id: 'ENVELOPE_ID',
});

console.log(envelope.id, envelope.status); // status = "in_progress"
```

---

### Get an envelope

```ts
const envelope = await client.getEnvelope({
  id: 'ENVELOPE_ID',
});

console.log(envelope.id, envelope.status);
```

---

### Void an envelope

Cancel an envelope in `created` or `in_progress` status. Recipients who have not signed are notified by email and their signing links stop working; documents already signed by all recipients are not affected.

```ts
const envelope = await client.voidEnvelope({
  id: 'ENVELOPE_ID',
  reason: 'Contract terms changed', // optional, visible to recipients
});

console.log(envelope.status); // "voided"
```

---

### Delete an envelope

Permanently delete an envelope and the files it produced (signed documents and audit logs). Recipient data is anonymized and recipients lose access; source documents are not deleted. Only envelopes in `draft`, `completed`, `expired`, or `voided` status can be deleted — void an active envelope first.

```ts
await client.deleteEnvelope({ id: 'ENVELOPE_ID' });
```

---

### Embedded signing

Recipients marked `embedded` sign inside your own application instead of the hosted signing UI, and receive no emails from PDFGate. After sending the envelope, create a short-lived signing link and render it in an iframe.

```ts
const envelope = await client.createEnvelope({
  requesterName: 'John Doe',
  documents: [
    {
      sourceDocumentId: 'DOCUMENT_ID',
      name: 'Employment Agreement',
      recipients: [
        {
          email: 'anna@example.com',
          name: 'Anna Smith',
          role: 'signer',
          embedded: true,
        },
      ],
    },
  ],
});

await client.sendEnvelope({ id: envelope.id });

const link = await client.createEmbedLink({
  id: envelope.id,
  documentId: 'DOCUMENT_ID',
  recipientId: envelope.documents[0].recipients[0].recipientId!,
  returnUrl: 'https://yourapp.com/signing/done',
});

console.log(link.url, link.expiresAt);
```

The envelope must be in `in_progress` status and the link expires after 10 minutes, so create it when the signer is ready (one link per signing session). When the session ends the iframe redirects to `returnUrl` with `event` (`signing_complete`, `voided`, `expired`, or `not_found`), `envelopeId`, `documentId`, and `recipientId` appended as query parameters.

---

### Change an envelope recipient

Replace a recipient who has not signed with another recipient, on an envelope in `created` or `in_progress` status. A recipient who has signed a document cannot be changed on that document. The new recipient is an existing recipient and must be different from the one being replaced, so create a new person with `createRecipient` first. The new recipient keeps the role, fields and signing order of the previous one.

```ts
const newRecipient = await client.createRecipient({
  email: 'john@example.com',
  name: 'John Jones',
});

const envelope = await client.changeEnvelopeRecipient({
  id: 'ENVELOPE_ID',
  recipientId: 'RECIPIENT_ID', // the recipient to replace
  newRecipientId: newRecipient.id,
  documentIds: ['DOCUMENT_ID'], // optional
});

console.log(envelope.documents[0].recipients[0].recipientId);
```

Without `documentIds` the change applies to every document of the envelope that the recipient has not signed. The change applies to all of the documents or to none. An embedded recipient stays embedded, and embed links created before the change stop working, so always create a new link with `createEmbedLink` and the `recipientId` of the new recipient. Each changed document triggers the `envelope.recipient.changed` webhook event with `sourceDocumentId`, `newRecipientId` and `previousRecipientId`.

---

### Branding

A branding is a logo and an optional colour. An envelope with a branding shows them in its signing emails, on its signing page and in its audit log, in place of the PDFGate logo and colours.

```ts
import { readFile } from 'node:fs/promises';

const branding = await client.createBranding({
  name: 'Acme Corp',
  logo: { name: 'logo.png', data: await readFile('logo.png') },
  primaryColor: '#0055d4', // optional
  isDefault: true, // optional
  metadata: { brand: 'acme' }, // optional
});

const envelope = await client.createEnvelope({
  requesterName: 'John Doe',
  brandingId: branding.id,
  documents: [
    {
      sourceDocumentId: 'DOCUMENT_ID',
      name: 'Employment Agreement',
      recipients: [{ email: 'anna@example.com', name: 'Anna Smith' }],
    },
  ],
});

const { brandings } = await client.listBrandings();
const fetched = await client.getBranding({ id: branding.id });

// Only the fields you pass change. Pass a new `logo` to replace the image.
const updated = await client.updateBranding({
  id: branding.id,
  name: 'Acme',
  primaryColor: null, // removes the colour
});

await client.deleteBranding({ id: branding.id });
```

- The logo must be a PNG or JPG file of 200 KB or less. Its width and its height can be up to 2000 pixels each.
- `primaryColor` is a hex value such as `#0055d4` and must be dark enough for white text.
- The default branding is used for every envelope that is created without a `brandingId`. Pass `brandingId: null` to create an envelope with no branding.
- A change to a branding applies to every envelope that uses it, including envelopes that were already sent. The address of a replaced logo keeps working. The ending of `logoUrl` follows the file type, so it changes when a PNG is replaced with a JPG. The new image can take up to 10 minutes to appear. When a branding is deleted, those envelopes show the PDFGate logo and colours again.

---

### Signing templates

A signing template holds one or more documents with their fillable fields and roles, and is sent for signing more than once. You create the template once from stored documents and create an envelope from it for each set of recipients.

```ts
const template = await client.createSigningTemplate({
  name: 'Employment contract',
  documents: [{ sourceDocumentId: 'DOCUMENT_ID', name: 'Contract' }],
  metadata: { department: 'hr' }, // optional
});

// Each document lists its roles, and each role lists its fields.
const [document] = template.documents;
console.log(document.documentId, document.roles.map((role) => role.name));

const envelope = await client.createSigningTemplateEnvelope({
  id: template.id,
  requesterName: 'John Doe',
  documents: [
    {
      documentId: document.documentId,
      recipients: [
        { role: 'employee', email: 'anna@example.com', name: 'Anna Smith' },
        { role: 'manager', email: 'john@example.com', name: 'John Doe' },
      ],
    },
  ],
});
console.log(envelope.template); // { id: 'TEMPLATE_ID', version: 1 }

await client.sendEnvelope({ id: envelope.id });

const { signingTemplates, pagination } = await client.listSigningTemplates({ page: 1, limit: 20 });
const fetched = await client.getSigningTemplate({ id: template.id });

// Only the fields you pass change. `documents` replaces every document of the template.
const updated = await client.updateSigningTemplate({
  id: template.id,
  name: 'Employment contract 2026',
});

await client.deleteSigningTemplate({ id: template.id });
```

- A source document must be a stored document with fillable fields. The template gets its own copy, so a later change or deletion of the source document does not change the template.
- The roles of a template document come from the `role` of its fields. A document whose fields have no role gets one role named `Recipient 1`.
- `createSigningTemplateEnvelope` takes the parameters of `createEnvelope`, with each document named by the `documentId` it has in the template. The request must include every document of the template, each recipient needs a `role` of its document, and every role needs exactly one recipient.
- The envelope gets its own copy of every document and is created in the `created` status, so it is sent with `sendEnvelope`. Its `template` holds the ID of the template and the version it had when the envelope was created.
- The version goes up by one when an envelope is created after the documents, the roles or the fields of the template changed. A template has no `version` until its first envelope.
- Signing templates built in the dashboard are returned by these methods too.

### Manage recipients

Store recipients in your account and reference them by `recipientId` when creating envelopes, as an alternative to passing `email` and `name` inline. Emails are not unique; every `createRecipient` call creates a new recipient, so list existing recipients first when reuse is intended.

```ts
const recipient = await client.createRecipient({
  email: 'anna@example.com',
  name: 'Anna Smith',
  metadata: { customerId: 'cus_123' },
});

const { recipients } = await client.listRecipients({ email: 'anna@example.com' });

const fetched = await client.getRecipient({ id: recipient.id });

const updated = await client.updateRecipient({
  id: recipient.id,
  name: 'Anna Smith-Jones',
});
```

The recipient email cannot be changed after creation. Updating a recipient does not affect existing envelopes; they keep the recipient name they were created with.

```ts
await client.deleteRecipient({ id: recipient.id });
```

Deleting a recipient removes its personal data from the directory; envelopes already sent are not affected. A recipient with an active stored signature or a pending enrolment cannot be deleted until the signature is removed.

```ts
const envelope = await client.createEnvelope({
  requesterName: 'John Doe',
  documents: [
    {
      sourceDocumentId: 'DOCUMENT_ID',
      name: 'Employment Agreement',
      recipients: [{ recipientId: recipient.id, role: 'signer' }],
    },
  ],
});
```

---

### Automatic signing

A recipient can store a reusable signature once, and later envelopes apply it on their behalf with no signing session. Request the enrolment, and PDFGate emails the recipient a link where they verify their email with a one-time code, accept the authorization text and type, draw or upload their signature. The link is valid for 7 days.

```ts
const pending = await client.requestRecipientSignature({ id: recipient.id });
console.log(pending.signature.status); // "pending"

// Once the recipient completes the enrolment (webhook event
// `recipient.signature.enrolled`), the signature is active.
const enrolled = await client.getRecipient({ id: recipient.id });
console.log(enrolled.signature.status, enrolled.signature.image); // "active", PNG data URL

// Sign automatically: the recipient is signed at send, or when their turn
// in the signing order comes. No signing email is sent.
const envelope = await client.createEnvelope({
  requesterName: 'HR',
  documents: [
    {
      sourceDocumentId: 'DOCUMENT_ID',
      name: 'Employment Agreement',
      recipients: [
        { email: 'anna@example.com', name: 'Anna Smith', role: 'employee', signingOrder: 1 },
        { recipientId: recipient.id, role: 'ceo', signingOrder: 2, autoSign: true },
      ],
    },
  ],
});

// Remove the stored signature or cancel a pending enrolment.
await client.removeRecipientSignature({ id: recipient.id });
```

The `signature` object on a recipient carries `status` (`pending`, `active` or `revoked`), `requestedAt`, `adoptionMethod`, `enrolledAt`, `revokedAt`, `lastUsedAt` and `useCount`. The `image` is returned by `getRecipient` only while the signature is active. Removing an active signature fires the `recipient.signature.revoked` webhook event, and envelopes already waiting on it fall back to a signing link emailed to the recipient. The audit log records every automatic signature with the enrolment details.

---

## Managing webhooks

Register, retrieve, and delete webhook endpoints that receive PDFGate event notifications.

```ts
import { WebhookEventType } from 'pdfgate';

// Create a webhook. The returned `secret` is shown only once — store it now.
const webhook = await client.createWebhook({
  url: 'https://example.com/pdfgate-callback',
  eventTypes: [WebhookEventType.ENVELOPE_COMPLETED, WebhookEventType.ENVELOPE_SENT],
  description: 'Production signing events',
});

console.log(webhook.id, webhook.secret);

// Retrieve a webhook (the secret is not returned here).
const fetched = await client.getWebhook({ id: webhook.id });
console.log(fetched.status);

// Delete a webhook.
await client.deleteWebhook({ id: webhook.id });
```

The subscribable events are exposed via the `WebhookEventType` enum: `ENVELOPE_SENT`, `ENVELOPE_COMPLETED`, `ENVELOPE_EXPIRED`, `ENVELOPE_VOIDED`, `ENVELOPE_DELETED`, `ENVELOPE_RECIPIENT_SIGNED`, `ENVELOPE_RECIPIENT_ACTIVATED`, `ENVELOPE_RECIPIENT_CHANGED`, `ENVELOPE_DOCUMENT_COMPLETED`, `RECIPIENT_SIGNATURE_ENROLLED` and `RECIPIENT_SIGNATURE_REVOKED`. The webhook URL must be publicly accessible (localhost is not supported).

---

## Webhook signature verification

PDFGate signs webhook requests with the `x-pdfgate-signature` header. Verify that header against the raw request body before trusting the payload.

```ts
import { verifySignature } from 'pdfgate';

const secret = 'whsecret_...';
const signature = req.get('x-pdfgate-signature');

verifySignature(secret, signature, req.body);
```

The verifier expects:

- the raw request body exactly as received
- a `t=...` timestamp in the header
- at least one `v1=...` signature in the header
- a timestamp no older than 5 minutes by default

If verification fails, it throws `PdfGateSignatureVerificationError`.

Example with Express raw body parsing:

```ts
import express from 'express';
import { verifySignature } from 'pdfgate';

const app = express();

app.use(express.raw({ type: 'application/json' }));

app.post('/pdfgate-callback', (req, res) => {
  try {
    const event = verifySignature('whsecret_...', req.get('x-pdfgate-signature'), req.body);
    console.log(event);
    res.sendStatus(200);
  } catch (error) {
    res.sendStatus(400);
  }
});
```

During secret rotation PDFGate may send multiple `v1` signatures. The helper considers the webhook valid if any `v1` signature matches.

---

## Development

Install dependencies and run the local checks:

```bash
npm install
npm run build
npm run test:runtime
npm run test:types
npm run lint
```

### Acceptance tests

The acceptance suite calls the real API and requires `PDFGATE_API_KEY`.
If the env var is not set, acceptance tests are skipped with a clear message.

```bash
PDFGATE_API_KEY=test_xxxxx npm run test:acceptance
```

---

## Publishing

Releases are published to npm by GitHub Actions trusted publishing.

1. Update `package.json` to the release version.
2. Merge that commit to `main`.
3. Create and push a matching tag in the format `vX.Y.Z`.

Example:

```bash
git tag v1.0.5
git push origin v1.0.5
```

The publish workflow only runs for tags that match `v*`, and it fails unless the tag version exactly matches `package.json`.
