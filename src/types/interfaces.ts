import {
  DocumentFieldType,
  DocumentRecipientStatus,
  PageSizeType,
  DocumentStatus,
  DocumentType,
  EnvelopeDocumentStatus,
  EnvelopeStatus,
  EmulateMediaType,
  FileOrientation,
  SignatureAdoptionMethod,
  StoredSignatureStatus,
  WebhookEventType,
  WebhookStatus,
} from './enums.js';

export interface GetDocumentRequest {
  id: string;
  preSignedUrlExpiresIn?: number;
}

export interface GetFileRequest {
  documentId: string;
}

export interface PdfGateDocument {
  id: string;
  status: DocumentStatus;
  type?: DocumentType;
  fileUrl?: string;
  size?: number;
  metadata?: object;
  derivedFrom?: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface WebhookEvent {
  eventId: string;
  event: string;
  timestamp: Date;
  resource: {
    kind: string;
    id: string;
  };
  data: Record<string, any>;
}

export interface WebhookResponse {
  id: string;
  url: string;
  eventTypes: WebhookEventType[];
  status: WebhookStatus;
  description?: string;
  /**
   * The signing secret used to verify webhook payloads. Only returned once,
   * when the webhook is created.
   */
  secret?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export interface EnvelopeFieldResponse {
  name: string;
  type: DocumentFieldType;
  value?: any;
  checked?: boolean;
  /**
   * IANA timezone identifier for the stored `value`. For `datetime` fields the
   * `value` is normalized to UTC, so this is `"UTC"` once a value is captured.
   */
  timezone?: string;
  /**
   * Where the value originated: `"server"` for auto-filled fields or `"user"`
   * for values submitted by the recipient.
   */
  source?: string;
  /**
   * The original value exactly as submitted by the recipient, before any
   * UTC normalization (populated for `datetime` fields).
   */
  userValue?: string;
  /**
   * The IANA timezone the recipient submitted `userValue` in (populated for
   * `datetime` fields).
   */
  userTimezone?: string;
}

export interface EnvelopeRecipientResponse {
  /** ID of the stored recipient linked to this envelope recipient. */
  recipientId?: string;
  email: string;
  /** Whether the recipient signs through embedded signing. Embedded recipients receive no emails and have no signingLink. */
  embedded: boolean;
  /** Signing order of the recipient. Absent on envelopes created without a signing order. */
  signingOrder?: number;
  /** Whether the recipient is signed automatically with their stored signature. */
  autoSign: boolean;
  /** Whether the recipient is emailed the signed document when the document completes. */
  sendSignedCopy: boolean;
  /** The time it became the recipient's turn to sign. Absent until the recipient is activated. */
  activatedAt?: Date;
  status: DocumentRecipientStatus;
  signedAt?: Date;
  viewedAt?: Date;
  fields: EnvelopeFieldResponse[];
  signingLink?: string;
  previewLink?: string;
  /** Subject of the signature request email set for this recipient only. */
  requestSubject?: string;
  /** Message of the signature request email set for this recipient only. */
  requestNote?: string;
}

export interface EnvelopeDocumentResponse {
  sourceDocumentId: string;
  signedDocumentId?: string;
  auditLogDocumentId?: string;
  recipients: EnvelopeRecipientResponse[];
  status: EnvelopeDocumentStatus;
  completedAt?: Date;
}

export interface PdfGateEnvelope {
  id: string;
  status: EnvelopeStatus;
  documents: EnvelopeDocumentResponse[];
  createdAt: Date;
  /** When the envelope will expire if it is not completed. */
  expiresAt?: Date;
  completedAt?: Date;
  expiredAt?: Date;
  voidedAt?: Date;
  voidReason?: string;
  metadata?: object;
  /** ID of the branding of the envelope. Absent when it has none. */
  brandingId?: string;
  /** Subject of the signature request email set on the envelope, with its placeholders. */
  requestSubject?: string;
  /** Message of the signature request email set on the envelope, with its placeholders. */
  requestNote?: string;
  /** The viewers of the envelope. Absent when it has none. */
  viewers?: EnvelopeViewerResponse[];
  /**
   * The signing template the envelope was created from. Absent when the
   * envelope was not created from a signing template.
   */
  template?: EnvelopeTemplateResponse;
}

export interface EnvelopeTemplateResponse {
  /** ID of the signing template. */
  id: string;
  /** Version of the signing template when the envelope was created. */
  version: number;
}

/** One choice of a select or radio field of a signing template. */
export interface SigningTemplateFieldOptionResponse {
  label: string;
  value?: any;
  /** Page of a radio button, starting from 1. */
  page?: number;
  buttonValue?: string;
}

/**
 * A field of a signing template. Everything after `required` is present only
 * when it is set on the field.
 */
export interface SigningTemplateFieldResponse {
  name: string;
  type: DocumentFieldType;
  /** Whether the recipient must fill in the field. */
  required: boolean;
  /** Page of the document the field is on, starting from 1. */
  page?: number;
  description?: string;
  /** Date and time format of a date, time or datetime field. */
  format?: string;
  maxLength?: number;
  /** Whether the field is read-only for the recipient. */
  disabled?: boolean;
  /** Whether a datetime field is filled in with the date and time of signing. */
  autoFill?: boolean;
  checked?: boolean;
  /** The value the field starts with. */
  value?: any;
  options?: SigningTemplateFieldOptionResponse[];
}

/** A role of a signing template document, with the fields its recipient fills in. */
export interface SigningTemplateRoleResponse {
  /** The `role` to send for the recipient who takes this place. */
  name: string;
  fields: SigningTemplateFieldResponse[];
}

export interface SigningTemplateDocumentResponse {
  /** The ID to send as `documentId` when an envelope is created from the template. */
  documentId: string;
  name: string;
  /** Every role needs one recipient in an envelope created from the template. */
  roles: SigningTemplateRoleResponse[];
}

/**
 * One or more documents with fillable fields and roles, sent for signing more
 * than once. Each envelope created from it gets its own copy of the documents.
 */
export interface PdfGateSigningTemplate {
  id: string;
  name: string;
  /**
   * Version of the template that the latest envelope was created from. Absent
   * until the first envelope is created from the template.
   */
  version?: number;
  documents: SigningTemplateDocumentResponse[];
  metadata?: object;
  createdAt: Date;
  updatedAt?: Date;
}

export interface SigningTemplatePagination {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

export interface EnvelopeViewerResponse {
  email: string;
  name: string;
  /**
   * Link to the signed documents and audit logs of the envelope. Present once
   * a document is completed, and replaced by a new link each time another
   * document is completed.
   */
  previewLink?: string;
}

/**
 * A logo and an optional colour shown in the signing emails, on the signing
 * page and in the audit log of an envelope, in place of the PDFGate ones.
 */
export interface PdfGateBranding {
  id: string;
  name: string;
  /** Whether this is the default branding of the account. */
  isDefault: boolean;
  /** Public address of the logo image. */
  logoUrl: string;
  /** Width of the logo in pixels. */
  logoWidth: number;
  /** Height of the logo in pixels. */
  logoHeight: number;
  /** Colour of the buttons and links as a hex value. Absent when none is set. */
  primaryColor?: string;
  metadata?: object;
  createdAt: Date;
  updatedAt?: Date;
}

export interface PdfGateRecipient {
  id: string;
  email?: string;
  name?: string;
  metadata?: object;
  createdAt: Date;
  updatedAt?: Date;
  /** Last time the recipient was referenced by an envelope. */
  lastUsedAt?: Date;
  /**
   * Automatic signing. The stored signature of the recipient or the state of
   * its enrolment. Absent until an enrolment was requested.
   */
  signature?: RecipientStoredSignature;
}

/**
 * Automatic signing. The reusable signature a recipient stored through the
 * enrolment link, or the state of the enrolment.
 */
export interface RecipientStoredSignature {
  status: StoredSignatureStatus;
  /** When the enrolment link was last sent. */
  requestedAt?: Date;
  /** How the recipient created the signature. */
  adoptionMethod?: SignatureAdoptionMethod;
  /** When the recipient completed the enrolment. */
  enrolledAt?: Date;
  /** When the signature was removed. */
  revokedAt?: Date;
  /** When the signature was last applied to a document. */
  lastUsedAt?: Date;
  /** How many documents the signature was applied to. */
  useCount: number;
  /**
   * The signature as a PNG data URL. Returned only by `getRecipient` while
   * the signature is active.
   */
  image?: string;
}

export interface EmbedLinkResponse {
  /** Signing URL to render inside your application. */
  url: string;
  /** When the link expires. Links are valid for 10 minutes. */
  expiresAt: Date;
}

export interface GeneratePdfRequest {
  html?: string;
  url?: string;
  pageSizeType?: PageSizeType;
  width?: number;
  height?: number;
  orientation?: FileOrientation;
  header?: string;
  footer?: string;
  margin?: PdfPageMargin;
  timeout?: number;
  javascript?: string;
  css?: string;
  emulateMediaType?: EmulateMediaType;
  httpHeaders?: Record<string, string>;
  metadata?: object;
  waitForSelector?: string;
  clickSelector?: string;
  clickSelectorChainSetup?: ClickSelectorChainSetup;
  waitForNetworkIdle?: boolean;
  grayscale?: boolean;
  enableFormFields?: boolean;
  delay?: number;
  loadImages?: boolean;
  scale?: number;
  pageRanges?: string;
  printBackground?: boolean;
  preSignedUrlExpiresIn?: number;
  userAgent?: string;
  authentication?: PageAuthentication;
  viewport?: Viewport;
}

export interface PdfPageMargin {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
}

export interface ClickSelectorChainSetup {
  ignoreFailingChains?: boolean;
  chains: ClickSelectorChain[];
}

export interface ClickSelectorChain {
  selectors: string[];
}

export interface PageAuthentication {
  username: string;
  password: string;
}

export interface Viewport {
  width: number;
  height: number;
}
