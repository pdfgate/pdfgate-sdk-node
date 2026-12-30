import PdfGate, { DocumentFieldType, verifySignature, WebhookEventType } from '../../src/index.js';
import {
  EmbedLinkResponse,
  EnvelopeViewerResponse,
  ListBrandingsResponse,
  ListRecipientsResponse,
  ListSigningTemplatesResponse,
  PdfGateBranding,
  PdfGateDocument,
  PdfGateEnvelope,
  PdfGateRecipient,
  PdfGateSigningTemplate,
  SigningTemplateFieldResponse,
  WebhookEvent,
  WebhookResponse,
} from '../../src/types/index.js';

const client = new PdfGate('test_api_key');

const generatePromise: Promise<PdfGateDocument> = client.generatePdf({
  url: 'https://example.com',
});
const flattenPromise: Promise<PdfGateDocument> = client.flattenPdf({
  documentId: 'doc_1',
});
const compressPromise: Promise<PdfGateDocument> = client.compressPdf({
  documentId: 'doc_1',
});
const watermarkPromise: Promise<PdfGateDocument> = client.watermarkPdf({
  documentId: 'doc_1',
  type: 'text',
  text: 'watermark',
});
const protectPromise: Promise<PdfGateDocument> = client.protectPdf({
  documentId: 'doc_1',
});
const createEnvelopePromise: Promise<PdfGateEnvelope> = client.createEnvelope({
  requesterName: 'John Doe',
  documents: [
    {
      sourceDocumentId: 'doc_1',
      name: 'Agreement',
      recipients: [
        {
          email: 'anna@example.com',
          name: 'Anna Smith',
        },
      ],
    },
  ],
});
const sendEnvelopePromise: Promise<PdfGateEnvelope> = client.sendEnvelope({
  id: 'env_1',
});
const getEnvelopePromise: Promise<PdfGateEnvelope> = client.getEnvelope({
  id: 'env_1',
});
const flattenFieldNamesPromise: Promise<PdfGateDocument> = client.flattenPdf({
  documentId: 'doc_1',
  fieldNames: ['name', 'email'],
});
const addFormFieldsPromise: Promise<PdfGateDocument> = client.addFormFields({
  documentId: 'doc_1',
  fieldOverrides: { signature: { role: 'signer' } },
  fields: [
    {
      name: 'date',
      type: DocumentFieldType.DATE,
      page: 1,
      x: 10,
      y: 20,
      width: 100,
      height: 30,
    },
  ],
});
const deleteDocumentPromise: Promise<void> = client.deleteDocument({ documentId: 'doc_1' });
const createWebhookPromise: Promise<WebhookResponse> = client.createWebhook({
  url: 'https://example.com/hook',
  eventTypes: [WebhookEventType.ENVELOPE_COMPLETED],
});
const getWebhookPromise: Promise<WebhookResponse> = client.getWebhook({ id: 'wh_1' });
const deleteWebhookPromise: Promise<void> = client.deleteWebhook({ id: 'wh_1' });
const embeddedEnvelopePromise: Promise<PdfGateEnvelope> = client.createEnvelope({
  requesterName: 'John Doe',
  documents: [
    {
      sourceDocumentId: 'doc_1',
      name: 'Agreement',
      recipients: [{ recipientId: 'rec_1', role: 'signer', embedded: true, signingOrder: 2 }],
    },
  ],
});
const createEmbedLinkPromise: Promise<EmbedLinkResponse> = client.createEmbedLink({
  id: 'env_1',
  documentId: 'doc_1',
  recipientId: 'rec_1',
  returnUrl: 'https://example.com/done',
});
const changeEnvelopeRecipientPromise: Promise<PdfGateEnvelope> = client.changeEnvelopeRecipient({
  id: 'env_1',
  recipientId: 'rec_1',
  newRecipientId: 'rec_2',
});
const changeEnvelopeRecipientOnDocumentsPromise: Promise<PdfGateEnvelope> =
  client.changeEnvelopeRecipient({
    id: 'env_1',
    recipientId: 'rec_1',
    documentIds: ['doc_1'],
    newRecipientId: 'rec_2',
  });
const recipientChangedEventType: WebhookEventType = WebhookEventType.ENVELOPE_RECIPIENT_CHANGED;
const brandedEnvelopePromise: Promise<PdfGateEnvelope> = client.createEnvelope({
  requesterName: 'Sales',
  brandingId: 'brand_1',
  requestSubject: 'Please sign {{documentName}}',
  requestNote: 'Hi {{recipientName}}',
  viewers: [{ email: 'viewer@example.com', name: 'Vera Viewer' }],
  documents: [
    {
      sourceDocumentId: 'doc_1',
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
const noBrandingEnvelopePromise: Promise<PdfGateEnvelope> = client.createEnvelope({
  requesterName: 'Sales',
  brandingId: null,
  documents: [],
});
const envelopeViewers = (envelope: PdfGateEnvelope): EnvelopeViewerResponse[] | undefined =>
  envelope.viewers;
const envelopeBrandingId = (envelope: PdfGateEnvelope): string | undefined => envelope.brandingId;
const recipientRequestSubject = (envelope: PdfGateEnvelope): string | undefined =>
  envelope.documents[0].recipients[0].requestSubject;
const createBrandingPromise: Promise<PdfGateBranding> = client.createBranding({
  name: 'Acme Corp',
  logo: { name: 'logo.png', data: Buffer.from('') },
  primaryColor: '#0055d4',
  isDefault: true,
  metadata: { brand: 'acme' },
});
const listBrandingsPromise: Promise<ListBrandingsResponse> = client.listBrandings();
const getBrandingPromise: Promise<PdfGateBranding> = client.getBranding({ id: 'brand_1' });
const updateBrandingPromise: Promise<PdfGateBranding> = client.updateBranding({
  id: 'brand_1',
  name: 'Acme',
  primaryColor: null,
  isDefault: false,
});
const replaceBrandingLogoPromise: Promise<PdfGateBranding> = client.updateBranding({
  id: 'brand_1',
  logo: { name: 'logo.jpg', data: Buffer.from('') },
});
const deleteBrandingPromise: Promise<void> = client.deleteBranding({ id: 'brand_1' });
// @ts-expect-error a branding needs a logo
const brandingWithoutLogoPromise = client.createBranding({ name: 'Acme Corp' });
const createRecipientPromise: Promise<PdfGateRecipient> = client.createRecipient({
  email: 'anna@example.com',
  name: 'Anna Smith',
  metadata: { customerId: 'cus_1' },
});
const listRecipientsPromise: Promise<ListRecipientsResponse> = client.listRecipients({
  email: 'anna@example.com',
});
const getRecipientPromise: Promise<PdfGateRecipient> = client.getRecipient({ id: 'rec_1' });
const updateRecipientPromise: Promise<PdfGateRecipient> = client.updateRecipient({
  id: 'rec_1',
  name: 'Anna Smith-Jones',
});
const deleteRecipientPromise: Promise<void> = client.deleteRecipient({ id: 'rec_1' });
const requestRecipientSignaturePromise: Promise<PdfGateRecipient> =
  client.requestRecipientSignature({ id: 'rec_1' });
const removeRecipientSignaturePromise: Promise<PdfGateRecipient> = client.removeRecipientSignature({
  id: 'rec_1',
});
const autoSignEnvelopePromise: Promise<PdfGateEnvelope> = client.createEnvelope({
  requesterName: 'HR',
  documents: [
    {
      sourceDocumentId: 'doc_1',
      name: 'Agreement',
      recipients: [{ recipientId: 'rec_1', role: 'ceo', autoSign: true, sendSignedCopy: false }],
    },
  ],
});

void generatePromise;
void flattenPromise;
void compressPromise;
void watermarkPromise;
void protectPromise;
void createEnvelopePromise;
void sendEnvelopePromise;
void getEnvelopePromise;
void flattenFieldNamesPromise;
void addFormFieldsPromise;
void deleteDocumentPromise;
void createWebhookPromise;
void getWebhookPromise;
void deleteWebhookPromise;
void embeddedEnvelopePromise;
void createEmbedLinkPromise;
void changeEnvelopeRecipientPromise;
void changeEnvelopeRecipientOnDocumentsPromise;
void recipientChangedEventType;
const createSigningTemplatePromise: Promise<PdfGateSigningTemplate> = client.createSigningTemplate({
  name: 'Employment contract',
  documents: [{ sourceDocumentId: 'doc_1', name: 'Contract' }],
  metadata: { department: 'hr' },
});
const listSigningTemplatesPromise: Promise<ListSigningTemplatesResponse> =
  client.listSigningTemplates();
const listSigningTemplatesPagePromise: Promise<ListSigningTemplatesResponse> =
  client.listSigningTemplates({ page: 2, limit: 50 });
const getSigningTemplatePromise: Promise<PdfGateSigningTemplate> = client.getSigningTemplate({
  id: 'tpl_1',
});
const updateSigningTemplatePromise: Promise<PdfGateSigningTemplate> = client.updateSigningTemplate({
  id: 'tpl_1',
  name: 'Employment contract 2026',
  metadata: { department: 'hr' },
  documents: [{ sourceDocumentId: 'doc_2', name: 'Contract' }],
});
const deleteSigningTemplatePromise: Promise<void> = client.deleteSigningTemplate({ id: 'tpl_1' });
const templateEnvelopePromise: Promise<PdfGateEnvelope> = client.createSigningTemplateEnvelope({
  id: 'tpl_1',
  requesterName: 'John Doe',
  brandingId: null,
  requestSubject: 'Please sign {{documentName}}',
  viewers: [{ email: 'viewer@example.com', name: 'Vera Viewer' }],
  expiresInDays: 30,
  documents: [
    {
      documentId: 'tdoc_1',
      recipients: [
        { role: 'employee', email: 'anna@example.com', name: 'Anna Smith', signingOrder: 1 },
        { role: 'manager', recipientId: 'rec_1', signingOrder: 2, autoSign: true },
      ],
    },
  ],
});
const envelopeTemplateVersion = (envelope: PdfGateEnvelope): number | undefined =>
  envelope.template?.version;
const signingTemplateFields = (template: PdfGateSigningTemplate): SigningTemplateFieldResponse[] =>
  template.documents[0].roles[0].fields;
const signingTemplateVersion = (template: PdfGateSigningTemplate): number | undefined =>
  template.version;
client.createSigningTemplateEnvelope({
  id: 'tpl_1',
  requesterName: 'John Doe',
  documents: [
    {
      documentId: 'tdoc_1',
      // @ts-expect-error a recipient of a template envelope needs a role
      recipients: [{ email: 'anna@example.com', name: 'Anna Smith' }],
    },
  ],
});
client.createSigningTemplateEnvelope({
  id: 'tpl_1',
  requesterName: 'John Doe',
  // @ts-expect-error a template envelope names its documents by documentId
  documents: [{ sourceDocumentId: 'doc_1', name: 'Contract', recipients: [] }],
});
// @ts-expect-error a signing template needs documents
client.createSigningTemplate({ name: 'Employment contract' });
void createSigningTemplatePromise;
void listSigningTemplatesPromise;
void listSigningTemplatesPagePromise;
void getSigningTemplatePromise;
void updateSigningTemplatePromise;
void deleteSigningTemplatePromise;
void templateEnvelopePromise;
void envelopeTemplateVersion;
void signingTemplateFields;
void signingTemplateVersion;
void brandedEnvelopePromise;
void noBrandingEnvelopePromise;
void envelopeViewers;
void envelopeBrandingId;
void recipientRequestSubject;
void createBrandingPromise;
void listBrandingsPromise;
void getBrandingPromise;
void updateBrandingPromise;
void replaceBrandingLogoPromise;
void deleteBrandingPromise;
void brandingWithoutLogoPromise;
void createRecipientPromise;
void listRecipientsPromise;
void deleteRecipientPromise;
void requestRecipientSignaturePromise;
void removeRecipientSignaturePromise;
void autoSignEnvelopePromise;
void getRecipientPromise;
void updateRecipientPromise;
// @ts-expect-error updateRecipient must not accept an email (it is immutable).
client.updateRecipient({ id: 'rec_1', email: 'new@example.com' });
const verifyResult: WebhookEvent = verifySignature(
  'whsecret_test',
  't=1,v1=abcd',
  Buffer.from('{}')
);
const staticVerifyResult: WebhookEvent = PdfGate.verifySignature(
  'whsecret_test',
  't=1,v1=abcd',
  Buffer.from('{}')
);
void verifyResult;
void staticVerifyResult;

// @ts-expect-error jsonResponse must not be part of public API.
client.generatePdf({ url: 'https://example.com', jsonResponse: true });
// @ts-expect-error jsonResponse must not be part of public API.
client.flattenPdf({ documentId: 'doc_1', jsonResponse: true });
// @ts-expect-error jsonResponse must not be part of public API.
client.compressPdf({ documentId: 'doc_1', jsonResponse: true });
// @ts-expect-error jsonResponse must not be part of public API.
client.watermarkPdf({ documentId: 'doc_1', type: 'text', text: 'wm', jsonResponse: true });
// @ts-expect-error jsonResponse must not be part of public API.
client.protectPdf({ documentId: 'doc_1', jsonResponse: true });
client.createEnvelope({
  requesterName: 'John Doe',
  documents: [
    {
      sourceDocumentId: 'doc_1',
      name: 'Agreement',
      recipients: [{ email: 'anna@example.com', name: 'Anna Smith' }],
    },
  ],
  // @ts-expect-error jsonResponse must not be part of public API.
  jsonResponse: true,
});
// @ts-expect-error jsonResponse must not be part of public API.
client.addFormFields({ documentId: 'doc_1', jsonResponse: true });
