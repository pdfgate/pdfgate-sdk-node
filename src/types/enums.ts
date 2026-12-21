export enum DocumentStatus {
  COMPLETED = 'completed',
  PROCESSING = 'processing',
  EXPIRED = 'expired',
  FAILED = 'failed',
}

export enum DocumentType {
  FROM_HTML = 'from_html',
  UPLOADED = 'uploaded',
  FLATTENED = 'flattened',
  WATERMARKED = 'watermarked',
  ENCRYPTED = 'encrypted',
  COMPRESSED = 'compressed',
  SIGNED = 'signed',
  SIGNATURE_AUDIT_LOG = 'signature_audit_log',
  DOCUMENT_FIELDS_ADDED = 'document_fields_added',
  SIGNING_TEMPLATE = 'signing_template',
}

export enum EnvelopeStatus {
  DRAFT = 'draft',
  CREATED = 'created',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  VOIDED = 'voided',
}

export enum EnvelopeDocumentStatus {
  PENDING = 'pending',
  EXPIRED = 'expired',
  VOIDED = 'voided',
  SENT_FOR_SIGNING = 'sent_for_signing',
  SIGNING_IN_PROGRESS = 'signing_in_progress',
  SIGNING_FAILED = 'signing_failed',
  COMPLETED = 'completed',
}

export enum DocumentRecipientStatus {
  PENDING = 'pending',
  EXPIRED = 'expired',
  VOIDED = 'voided',
  SIGNED = 'signed',
}

export enum WebhookStatus {
  ACTIVE = 'active',
  DISABLED = 'disabled',
}

/**
 * Events that a webhook can subscribe to.
 */
export enum WebhookEventType {
  ENVELOPE_SENT = 'envelope.sent',
  ENVELOPE_COMPLETED = 'envelope.completed',
  ENVELOPE_EXPIRED = 'envelope.expired',
  ENVELOPE_VOIDED = 'envelope.voided',
  ENVELOPE_DELETED = 'envelope.deleted',
  ENVELOPE_RECIPIENT_SIGNED = 'envelope.recipient.signed',
  ENVELOPE_RECIPIENT_ACTIVATED = 'envelope.recipient.activated',
  /** A recipient who had not signed was replaced with another recipient on a document. */
  ENVELOPE_RECIPIENT_CHANGED = 'envelope.recipient.changed',
  ENVELOPE_DOCUMENT_COMPLETED = 'envelope.document.completed',
  /** A recipient completed the enrolment of a stored signature (automatic signing). */
  RECIPIENT_SIGNATURE_ENROLLED = 'recipient.signature.enrolled',
  /** An active stored signature was removed from a recipient. */
  RECIPIENT_SIGNATURE_REVOKED = 'recipient.signature.revoked',
}

/**
 * State of a recipient's stored signature (automatic signing).
 */
export enum StoredSignatureStatus {
  /** The enrolment link was sent but the recipient has not completed it. */
  PENDING = 'pending',
  /** The signature can be applied to documents. */
  ACTIVE = 'active',
  /** The signature was removed. */
  REVOKED = 'revoked',
}

/**
 * How a recipient created their stored signature.
 */
export enum SignatureAdoptionMethod {
  TYPE_SIGNATURE = 'type_signature',
  DRAW_SIGNATURE = 'draw_signature',
  UPLOAD_SIGNATURE = 'upload_signature',
}

export enum DocumentFieldType {
  SIGNATURE = 'signature',
  TEXT = 'text',
  NUMBER = 'number',
  TEXT_AREA = 'textarea',
  DATE = 'date',
  TIME = 'time',
  DATETIME = 'datetime',
  CHECKBOX = 'checkbox',
  RADIO_BUTTON = 'radio',
  SELECT = 'select',
}

export enum PageSizeType {
  a0 = 'a0',
  a1 = 'a1',
  a2 = 'a2',
  a3 = 'a3',
  a4 = 'a4',
  a5 = 'a5',
  a6 = 'a6',
  ledger = 'ledger',
  tabloid = 'tabloid',
  legal = 'legal',
  letter = 'letter',
}

export enum FileOrientation {
  portrait = 'portrait',
  landscape = 'landscape',
}

export enum EmulateMediaType {
  screen = 'screen',
  print = 'print',
}

export enum PdfStandardFont {
  TimesRoman = 'times-roman',
  TimesBold = 'times-bold',
  TimesItalic = 'times-italic',
  TimesBoldItalic = 'times-bolditalic',
  Helvetica = 'helvetica',
  HelveticaBold = 'helvetica-bold',
  HelveticaOblique = 'helvetica-oblique',
  HelveticaBoldOblique = 'helvetica-boldoblique',
  Courier = 'courier',
  CourierBold = 'courier-bold',
  CourierOblique = 'courier-oblique',
  CourierBoldOblique = 'courier-boldoblique',
}
