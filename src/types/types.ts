import { DocumentFieldType, PdfStandardFont, WebhookEventType } from './enums.js';
import {
  EmbedLinkResponse,
  PdfGateBranding,
  PdfGateDocument,
  PdfGateEnvelope,
  PdfGateRecipient,
  PdfGateSigningTemplate,
  SigningTemplatePagination,
  WebhookResponse,
} from './interfaces.js';

/**
 * A file payload sent to multipart endpoints.
 */
export type FileParam = {
  name: string;
  data: Buffer;
};

export type ExtractPdfDataRequest = { documentId: string };

export type GeneratePdfResponse = PdfGateDocument;

/**
 * Parameters for uploading a raw PDF file to PDFGate.
 *
 * When both `file` and `url` are provided, the SDK prioritizes `file`
 * and sends the request as multipart/form-data.
 */
export type UploadFileRequest = {
  file?: FileParam;
  url?: string;
  preSignedUrlExpiresIn?: number;
  metadata?: object;
};

export type UploadFileResponse = PdfGateDocument;

export type FlattenPdfRequest = {
  documentId: string;
  /**
   * Names of the form fields to flatten. When provided, only these fields are
   * flattened and the rest of the form stays interactive. When omitted, the
   * whole document is flattened.
   */
  fieldNames?: string[];
  preSignedUrlExpiresIn?: number;
  metadata?: object;
};

export type FlattenPdfResponse = PdfGateDocument;

export type DeleteDocumentRequest = {
  documentId: string;
};

export type DeleteDocumentResponse = void;

/**
 * Overrides applied to placeholder fields detected in the PDF, keyed by field name.
 */
export type FieldOverride = {
  options?: string[];
  height?: number;
  width?: number;
  role?: string;
  fontSize?: number;
  autoFill?: boolean;
  optional?: boolean;
  description?: string;
};

/**
 * A form field placed at an explicit position on a given page.
 */
export type ManualField = {
  name: string;
  type: DocumentFieldType;
  page: number;
  height: number;
  width: number;
  x: number;
  y: number;
  value?: string;
  options?: string[];
  role?: string;
  fontSize?: number;
  autoFill?: boolean;
  optional?: boolean;
  description?: string;
};

export type AddFormFieldsRequest = {
  documentId: string;
  /**
   * Overrides for placeholder fields detected in the PDF, keyed by field name.
   */
  fieldOverrides?: Record<string, FieldOverride>;
  /**
   * Fields to add at explicit positions on the document.
   */
  fields?: ManualField[];
  preSignedUrlExpiresIn?: number;
  metadata?: object;
};

export type AddFormFieldsResponse = PdfGateDocument;

export type CreateWebhookRequest = {
  url: string;
  eventTypes: WebhookEventType[];
  description?: string;
};

export type CreateWebhookResponse = WebhookResponse;

export type GetWebhookParams = {
  id: string;
};

export type GetWebhookResponse = WebhookResponse;

export type DeleteWebhookParams = {
  id: string;
};

export type DeleteWebhookResponse = void;

export type CompressPdfRequest = {
  documentId: string;
  linearize?: boolean;
  preSignedUrlExpiresIn?: number;
  metadata?: object;
};

export type CompressPdfResponse = PdfGateDocument;

export type WatermarkPdfRequest = {
  documentId: string;
  watermark?: FileParam;
  fontFile?: FileParam;
  type?: 'text' | 'image';
  text?: string;
  font?: PdfStandardFont;
  fontSize?: number;
  fontColor?: string;
  opacity?: number;
  xPosition?: number;
  yPosition?: number;
  imageWidth?: number;
  imageHeight?: number;
  rotate?: number;
  preSignedUrlExpiresIn?: number;
  metadata?: object;
};

export type WatermarkPdfResponse = PdfGateDocument;

export type ProtectPdfRequest = {
  documentId: string;
  algorithm?: 'AES256' | 'AES128';
  userPassword?: string;
  ownerPassword?: string;
  disablePrint?: boolean;
  disableCopy?: boolean;
  disableEditing?: boolean;
  encryptMetadata?: boolean;
  preSignedUrlExpiresIn?: number;
  metadata?: object;
};

export type ProtectPdfResponse = PdfGateDocument;

export type EnvelopeRecipient = {
  /**
   * ID of a stored recipient to reuse. Provide either `recipientId` or
   * `email` and `name`, never both.
   */
  recipientId?: string;
  /** Required when `recipientId` is not provided. */
  email?: string;
  /** Required when `recipientId` is not provided. */
  name?: string;
  role?: string;
  reminderIntervalDays?: number;
  reminderAttempts?: number;
  /**
   * Signing order of the recipient, starting from 1. Recipients sign one
   * after another in this order and a recipient is activated once everyone
   * with a lower value has signed. Recipients with the same value can sign
   * in parallel. Provide it for every recipient of a document or for none.
   * Omitted, all recipients can sign immediately.
   */
  signingOrder?: number;
  /**
   * Embedded recipients sign inside your own application through an embed
   * link and receive no emails from PDFGate.
   */
  embedded?: boolean;
  /**
   * Automatic signing. The stored signature of the referenced recipient is
   * applied on their behalf when their turn to sign comes, with no signing
   * session or email. Requires `recipientId` pointing to a recipient with an
   * active stored signature and cannot be combined with `embedded`. Every
   * required field of the recipient must already have a value before the
   * document is sent, except signature and auto-filled date fields.
   */
  autoSign?: boolean;
  /**
   * Whether to email this recipient the signed document when the document
   * completes. Defaults to `true` for recipients who sign through the emailed
   * signing link and `false` for embedded and automatic signing recipients.
   */
  sendSignedCopy?: boolean;
  /**
   * Subject of the signature request email for this recipient only, on one
   * line and up to 200 characters. It overrides the envelope's
   * `requestSubject` and the default subject.
   */
  requestSubject?: string;
  /**
   * Message of the signature request email for this recipient only, as plain
   * text of up to 2,000 characters. It overrides the envelope's `requestNote`
   * and the default text.
   */
  requestNote?: string;
};

/**
 * A person who does not sign and receives the signed documents of the
 * envelope by email.
 */
export type EnvelopeViewer = {
  /** Email of the viewer. It cannot be the email of a recipient of the envelope. */
  email: string;
  name: string;
};

export type EnvelopeDocument = {
  sourceDocumentId: string;
  name: string;
  recipients: EnvelopeRecipient[];
};

export type CreateEnvelopeParams = {
  documents: EnvelopeDocument[];
  requesterName: string;
  metadata?: object;
  /**
   * Days until the envelope and its signing links expire, counted from creation
   * (min 1, max 90). Defaults to the account's envelope expiration setting.
   */
  expiresInDays?: number;
  /**
   * ID of the branding shown in the signing emails, on the signing page and
   * in the audit log. When omitted, the default branding of the account is
   * used. Pass `null` to use no branding.
   */
  brandingId?: string | null;
  /**
   * Subject of the signature request email, on one line and up to 200
   * characters. The placeholders `{{documentName}}`, `{{recipientName}}` and
   * `{{requesterName}}` are replaced when the email is sent.
   */
  requestSubject?: string;
  /**
   * Message of the signature request email, as plain text of up to 2,000
   * characters. Line breaks are kept and the same placeholders as in
   * `requestSubject` can be used. It replaces the default text of the email.
   */
  requestNote?: string;
  /**
   * Up to 10 people who do not sign and receive the signed documents by
   * email. Viewers cannot be changed after the envelope is created.
   */
  viewers?: EnvelopeViewer[];
};

export type CreateEnvelopeResponse = PdfGateEnvelope;

export type SendEnvelopeParams = {
  id: string;
};

export type SendEnvelopeResponse = PdfGateEnvelope;

export type GetEnvelopeParams = {
  id: string;
};

export type GetEnvelopeResponse = PdfGateEnvelope;

export type VoidEnvelopeParams = {
  id: string;
  /**
   * Reason for voiding (max 500 characters). Visible to recipients: included in
   * the cancellation email sent to recipients who had not signed yet.
   */
  reason?: string;
};

export type VoidEnvelopeResponse = PdfGateEnvelope;

export type DeleteEnvelopeParams = {
  id: string;
};

export type DeleteEnvelopeResponse = void;

export type CreateEmbedLinkParams = {
  /** The envelope ID. The envelope must be in `in_progress` status. */
  id: string;
  /** The envelope document ID (`sourceDocumentId`). */
  documentId: string;
  /** The recipient ID of the embedded recipient. */
  recipientId: string;
  /** URL the signing session redirects to when it ends. */
  returnUrl: string;
};

export type CreateEmbedLinkResponse = EmbedLinkResponse;

export type ChangeEnvelopeRecipientParams = {
  /** The envelope ID. The envelope must be in `created` or `in_progress` status. */
  id: string;
  /** ID of the recipient to replace, as returned in the envelope's recipients. */
  recipientId: string;
  /**
   * The `sourceDocumentId` of each envelope document to change the recipient on.
   * When omitted, every document the recipient has not signed is changed.
   */
  documentIds?: string[];
  /** ID of the recipient who takes the place. Must be different from `recipientId`. */
  newRecipientId: string;
};

export type ChangeEnvelopeRecipientResponse = PdfGateEnvelope;

/** A stored document that a signing template takes a copy of. */
export type SigningTemplateDocument = {
  /**
   * ID of a stored document with fillable fields. The template gets its own
   * copy of the document and of its fields.
   */
  sourceDocumentId: string;
  /** Name of the document inside the signing template and its envelopes. */
  name: string;
};

export type CreateSigningTemplateParams = {
  name: string;
  documents: SigningTemplateDocument[];
  metadata?: object;
};

export type CreateSigningTemplateResponse = PdfGateSigningTemplate;

export type ListSigningTemplatesParams = {
  /** Page to return, starting from 1. Defaults to 1. */
  page?: number;
  /** Signing templates per page, from 1 to 100. Defaults to 20. */
  limit?: number;
};

export type ListSigningTemplatesResponse = {
  signingTemplates: PdfGateSigningTemplate[];
  pagination: SigningTemplatePagination;
};

export type GetSigningTemplateParams = {
  id: string;
};

export type GetSigningTemplateResponse = PdfGateSigningTemplate;

export type UpdateSigningTemplateParams = {
  id: string;
  name?: string;
  /** Replaces the stored metadata as a whole. */
  metadata?: object;
  /**
   * Replaces every document of the template with new copies. Each new
   * document gets a new `documentId`.
   */
  documents?: SigningTemplateDocument[];
};

export type UpdateSigningTemplateResponse = PdfGateSigningTemplate;

export type DeleteSigningTemplateParams = {
  id: string;
};

export type DeleteSigningTemplateResponse = void;

/** A recipient of an envelope created from a signing template. */
export type SigningTemplateEnvelopeRecipient = Omit<EnvelopeRecipient, 'role'> & {
  /** The role of the template document that this recipient takes. */
  role: string;
};

export type SigningTemplateEnvelopeDocument = {
  /** The `documentId` of the document in the signing template. */
  documentId: string;
  /** Name of the document in the envelope. Defaults to its name in the template. */
  name?: string;
  /** One recipient for each role of the template document. */
  recipients: SigningTemplateEnvelopeRecipient[];
};

/**
 * The parameters of {@link CreateEnvelopeParams}, with the documents named by
 * the `documentId` they have in the signing template.
 */
export type CreateSigningTemplateEnvelopeParams = Omit<CreateEnvelopeParams, 'documents'> & {
  /** The signing template ID. */
  id: string;
  /** Every document of the signing template, each one once. */
  documents: SigningTemplateEnvelopeDocument[];
};

export type CreateSigningTemplateEnvelopeResponse = PdfGateEnvelope;

export type CreateBrandingParams = {
  /** Name of the branding, up to 100 characters. */
  name: string;
  /**
   * The logo image, as a PNG or JPG file of 200 KB or less. Its width and its
   * height can be up to 2000 pixels each.
   */
  logo: FileParam;
  /**
   * Colour of the buttons and links, as a hex value such as `#0055d4`. It
   * must be dark enough for white text.
   */
  primaryColor?: string;
  /** Makes this the default branding of the account, in place of the previous one. */
  isDefault?: boolean;
  metadata?: object;
};

export type CreateBrandingResponse = PdfGateBranding;

export type ListBrandingsResponse = {
  brandings: PdfGateBranding[];
};

export type GetBrandingParams = {
  id: string;
};

export type GetBrandingResponse = PdfGateBranding;

export type UpdateBrandingParams = {
  id: string;
  name?: string;
  /**
   * New logo image, as a PNG or JPG file. The earlier `logoUrl` keeps working.
   * Its ending follows the file type, so it changes when a PNG is replaced
   * with a JPG.
   */
  logo?: FileParam;
  /** New colour as a hex value such as `#0055d4`. Pass `null` to remove the colour. */
  primaryColor?: string | null;
  /** `true` makes this the default branding, `false` removes the mark from it. */
  isDefault?: boolean;
  /** Replaces the stored metadata as a whole. */
  metadata?: object;
};

export type UpdateBrandingResponse = PdfGateBranding;

export type DeleteBrandingParams = {
  id: string;
};

export type DeleteBrandingResponse = void;

export type CreateRecipientParams = {
  /** Recipient email. Stored lowercased and cannot be changed later. */
  email: string;
  name?: string;
  metadata?: object;
};

export type CreateRecipientResponse = PdfGateRecipient;

export type ListRecipientsParams = {
  /** Email to look up (case-insensitive). */
  email: string;
};

export type ListRecipientsResponse = {
  recipients: PdfGateRecipient[];
};

export type GetRecipientParams = {
  id: string;
};

export type GetRecipientResponse = PdfGateRecipient;

export type UpdateRecipientParams = {
  id: string;
  name?: string;
  metadata?: object;
};

export type UpdateRecipientResponse = PdfGateRecipient;

export type DeleteRecipientParams = {
  id: string;
};

export type DeleteRecipientResponse = void;

export type RequestRecipientSignatureParams = {
  id: string;
};

export type RequestRecipientSignatureResponse = PdfGateRecipient;

export type RemoveRecipientSignatureParams = {
  id: string;
};

export type RemoveRecipientSignatureResponse = PdfGateRecipient;
