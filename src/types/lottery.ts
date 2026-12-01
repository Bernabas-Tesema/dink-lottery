export type LanguageCode = "en" | "am";

export type UserRole = "guest" | "customer" | "store_owner" | "admin";

export type StatusKind =
  | "active"
  | "approved"
  | "paid"
  | "verified"
  | "pending"
  | "under_review"
  | "expiring_soon"
  | "reserved"
  | "additional_docs"
  | "rejected"
  | "expired"
  | "revoked"
  | "failed"
  | "draft"
  | "closed"
  | "restricted"
  | "submitted"
  | "awaiting_draw"
  | "completed";

export type CampaignCategory = string;

export interface CategoryItem {
  id: string;
  label: BilingualText;
}

export type OwnershipType = "platform" | "store";

export interface BilingualText {
  en: string;
  am: string;
}

export interface StoreLicenseDocument {
  id: string;
  docType: "business_registration" | "lottery_permit" | "identity_document" | "supporting";
  fileName: string;
  fileSizeKb: number;
  uploadedAtUtc: string;
  expiryDateUtc?: string;
  status: "uploaded" | "under_review" | "approved" | "rejected" | "additional_docs";
  reviewerNote?: string;
}

export interface EquipmentGalleryItem {
  id: string;
  imageUrl: string;
  title: BilingualText;
  caption: BilingualText;
  tiktokUrl?: string;
}

export interface SocialLinks {
  tiktok?: string;
  telegram?: string;
  instagram?: string;
  website?: string;
}

export interface OrganizerStore {
  id: string;
  slug: string;
  name: BilingualText;
  ownerName: string;
  ownerPhone: string;
  ownerPhoto?: string;
  coverPhoto?: string;
  bio?: BilingualText;
  socialLinks?: SocialLinks;
  equipmentGallery?: EquipmentGalleryItem[];
  city: BilingualText;
  status:
    | "draft"
    | "submitted"
    | "under_review"
    | "additional_docs"
    | "pending_approval"
    | "active"
    | "restricted"
    | "rejected";
  rentalPaid: boolean;
  rentalPlanName: string;
  rentalRenewalUtc: string;
  rentalAmountEtb: number;
  perEquipmentFeePercent: number;
  agreedToPlatformFees: boolean;
  agreedAtUtc?: string;
  licenseNumber: string;
  issuingAuthority: BilingualText;
  licenseIssueUtc: string;
  licenseExpiryUtc: string;
  licenseStatus:
    | "submitted"
    | "under_review"
    | "additional_docs"
    | "approved"
    | "rejected"
    | "expired"
    | "revoked";
  restrictionReason?: BilingualText;
  documents: StoreLicenseDocument[];
}

export interface Campaign {
  id: string;
  slug: string;
  storeId: string | null; // null = platform-owned (Model A)
  ownership: OwnershipType;
  organizerName: BilingualText;
  organizerLicenseNumber: string;
  organizerLicenseStatus: "approved" | "expiring_soon" | "expired" | "revoked";
  title: BilingualText;
  category: CampaignCategory;
  location: BilingualText;
  prizeDescription: BilingualText;
  prizeValueEtb: number;
  ticketPriceEtb: number;
  totalTickets: number;
  confirmedTickets: number;
  reservedTickets: number;
  startsAtUtc: string;
  endsAtUtc: string;
  drawDateUtc: string;
  imageBase: string; // e.g. /images/bajaj-boxer
  customImageUrl?: string; // Uploaded equipment/prize image data URL
  tiktokUrl?: string; // TikTok link where the lottery draw is announced
  galleryCaptions: BilingualText[];
  status:
    | "draft"
    | "under_review"
    | "approved"
    | "active"
    | "closed"
    | "awaiting_draw"
    | "completed"
    | "rejected";
  allowManualNumberPick: boolean;
  eligibilityRules: BilingualText;
  drawRules: BilingualText;
  takenNumbers: number[];
}

export interface CustomerTicket {
  id: string;
  ticketCode: string; // non-sequential public verification code e.g. ETH-94A2-0142
  ticketNumber: number;
  campaignId: string;
  campaignTitle: BilingualText;
  organizerName: BilingualText;
  orderReference: string;
  chapaReference: string;
  amountEtb: number;
  purchasedAtUtc: string;
  status: "paid" | "reserved" | "failed" | "refunded";
  qrPayload: string;
}

export interface CustomerOrder {
  id: string;
  orderReference: string;
  chapaReference: string;
  campaignId: string;
  campaignTitle: BilingualText;
  ticketCount: number;
  ticketNumbers: number[];
  totalEtb: number;
  status: "paid" | "pending" | "reserved" | "failed";
  createdAtUtc: string;
  reservationExpiresAtUtc?: string;
  smsSender?: string;
  smsRecipientPhone?: string;
  smsMessage?: string;
}

export interface DrawResultRecord {
  id: string;
  campaignId: string;
  campaignTitle: BilingualText;
  organizerName: BilingualText;
  organizerPermitNumber?: string;
  ownership: OwnershipType;
  prizeValueEtb: number;
  prizeImage: string;
  winnerPhoto?: string;
  winnerName?: string;
  winnerCity?: BilingualText;
  handoverSummary?: BilingualText;
  tiktokUrl?: string;
  eligibleTicketCount: number;
  winningTicketCode: string;
  winnerMaskedPhone: string;
  drawTimestampUtc: string;
  auditCommitmentHash: string;
  primaryOperator: string;
  secondaryApprover: string;
  status: "completed" | "awaiting_draw";
}

export interface LicenseReviewAuditItem {
  id: string;
  storeId: string;
  storeName: string;
  action: "approved" | "rejected" | "additional_docs" | "revoked" | "submitted";
  reason: string;
  reviewer: string;
  timestampUtc: string;
}

export interface AppNotification {
  id: string;
  title: BilingualText;
  body: BilingualText;
  createdAtUtc: string;
  read: boolean;
  kind: "info" | "success" | "warning";
}

export interface WinnerNotificationPreferences {
  smsEnabled: boolean;
  emailEnabled: boolean;
  email: string;
  phoneE164: string;
}

export interface WinnerNotificationDispatch {
  id: string;
  drawId: string;
  campaignId: string;
  campaignTitle: BilingualText;
  ticketNumber: number | null;
  ticketCode: string;
  smsCode: string;
  winnerName: string;
  recipientPhone?: string;
  recipientEmail?: string;
  channels: Array<"sms" | "email">;
  smsMessage?: string;
  emailSubject?: string;
  emailBody?: string;
  dispatchedAtUtc: string;
  matchedCustomerTicketId?: string;
  status: "sent";
}

export interface AuthSession {
  isAuthenticated: boolean;
  role: UserRole;
  fullName: string;
  phoneE164: string;
  email?: string;
  phoneVerified: boolean;
  storeId?: string;
}
