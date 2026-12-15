export type Language = 'RU' | 'EN';
export type UserRole = 'USER' | 'PROVIDER' | 'MODERATOR' | 'ADMIN';
export type CardStatus = 'DRAFT' | 'ON_MODERATION' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED';
export type ProviderType = 'ORGANIZATION' | 'TRAINER';
export type CatalogObjectType = 'EVENT' | 'ORGANIZATION' | 'TRAINER';
export type EventType = 'COMPETITION' | 'TRAINING' | 'MASTER_CLASS' | 'RACE' | 'TOURNAMENT' | 'CAMP' | 'OTHER';
export type BookingStatus = 'SUBMITTED' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED_BY_USER';
export type MediaType = 'IMAGE' | 'DOCUMENT' | 'VIDEO_LINK';
export type MediaChange = 'UNCHANGED' | 'ADDED' | 'REMOVED';
export type ModerationDecision = 'APPROVED' | 'REJECTED';

export interface FieldError {
  field: string;
  message: string;
}

export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  reason?: 'BAD_CREDENTIALS' | 'LOCKED' | 'EMAIL_NOT_VERIFIED' | 'BLOCKED' | 'MFA_REQUIRED';
  lockedUntil?: string;
  errors?: FieldError[];
}

export interface LocalizedTextDto {
  ru: string;
  en: string | null;
}

export interface AddressDto {
  district: string | null;
  locality: string;
  street: string | null;
  building: string | null;
}

export interface PublicAddressResponse {
  region: string;
  district: string | null;
  locality: string;
  street: string | null;
  building: string | null;
}

export interface DictionaryItemResponse {
  id: number;
  code: string;
  name: string;
}

export interface AdminSportResponse {
  id: number;
  code: string;
  name: LocalizedTextDto;
}

export interface LocalityResponse {
  id: number;
  name: string;
  nameRu: string;
  nameEn: string | null;
  regionCode: string;
  latitude: number;
  longitude: number;
}

export interface CurrentUserResponse {
  id: number;
  email: string;
  role: UserRole;
  displayName: string | null;
  preferredLanguage: Language;
  mfaEnabled: boolean;
  canUseMfa: boolean;
}

export interface ProfileResponse {
  id: number;
  email: string;
  role: UserRole;
  displayName: string | null;
  phone: string | null;
  region: DictionaryItemResponse | null;
  sportInterests: DictionaryItemResponse[];
  preferredLanguage: Language;
  emailVerified: boolean;
  personalizationConsent: boolean;
  emailNotifications: boolean;
  consentsAcceptedAt: string | null;
  deletionRequestedAt: string | null;
  createdAt: string;
}

export interface CatalogItemResponse {
  objectType: CatalogObjectType;
  id: number;
  title: string;
  description: string | null;
  sports: string[];
  address: string;
  startsAt: string | null;
  endsAt: string | null;
  format: EventType | null;
  organizer: string | null;
  minPrice: number | null;
  currency: string | null;
  ageMin: number | null;
  ageMax: number | null;
  freeSeats: number | null;
  participantLimit: number | null;
  imageUrl: string | null;
  publishedAt: string | null;
}

export interface CatalogResponse {
  content: CatalogItemResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  countsByType: Record<CatalogObjectType, number>;
  countsBySport: Record<string, number>;
}

export interface MapMarkerResponse {
  id: number;
  title: string;
  startsAt: string | null;
  locality: string;
  region: string;
  address: string;
  price: number | null;
  currency: string | null;
  sports: string[];
  imageUrl: string | null;
  latitude: number;
  longitude: number;
}

export interface PopularSportResponse {
  id: number;
  code: string;
  name: string;
  eventCount: number;
}

export interface HomeResponse {
  nearestEvents: CatalogItemResponse[];
  featuredProviders: CatalogItemResponse[];
  popularSports: PopularSportResponse[];
  regions: DictionaryItemResponse[];
}

export interface MediaResponse {
  id: number;
  type: MediaType;
  fileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  url: string;
  change: MediaChange | null;
}

export interface OfferResponse {
  id: number;
  title: string;
  price: number;
  currency: string;
}

export interface EventDetailsResponse {
  id: number;
  type: EventType;
  title: string;
  description: string;
  conditions: string;
  program: string | null;
  skillLevel: string | null;
  sports: DictionaryItemResponse[];
  startsAt: string;
  endsAt: string | null;
  address: PublicAddressResponse;
  latitude: number | null;
  longitude: number | null;
  ageMin: number | null;
  ageMax: number | null;
  offers: OfferResponse[];
  organizer: { id: number; name: string };
  contactPhone: string | null;
  contactEmail: string | null;
  participantLimit: number | null;
  freeSeats: number | null;
  registrationDeadline: string | null;
  registrationOpen: boolean;
  media: MediaResponse[];
}

export interface EventListItemResponse {
  id: number;
  type: EventType;
  title: string;
  description: string;
  sports: string[];
  startsAt: string;
  endsAt: string | null;
  address: PublicAddressResponse;
  organizer: string;
  minPrice: number | null;
  currency: string | null;
  ageMin: number | null;
  ageMax: number | null;
}

export interface PublicProviderResponse {
  id: number;
  type: ProviderType;
  name: string;
  description: string;
  sports: DictionaryItemResponse[];
  region: string;
  address: AddressDto | null;
  latitude: number | null;
  longitude: number | null;
  serviceArea: string | null;
  workingHours: string;
  contactPhone: string | null;
  contactEmail: string | null;
}

export interface RevisionResponse {
  status: CardStatus;
  statusLabel: string;
  rejectionReason: string | null;
  submittedAt: string;
  proposedVersion: Record<string, unknown> | null;
}

export interface ProviderProfileResponse {
  id: number;
  type: ProviderType;
  status: CardStatus;
  statusLabel: string;
  rejectionReason: string | null;
  revision: RevisionResponse | null;
  name: LocalizedTextDto;
  description: LocalizedTextDto;
  sportIds: number[];
  regionId: number;
  address: AddressDto | null;
  latitude: number | null;
  longitude: number | null;
  serviceArea: LocalizedTextDto | null;
  workingHours: LocalizedTextDto;
  contactPhone: string | null;
  contactEmail: string | null;
  phonePublic: boolean;
  emailPublic: boolean;
  createdAt: string;
}

export interface ProviderEventSummaryResponse {
  id: number;
  providerId: number;
  providerName: string;
  title: string;
  status: CardStatus;
  statusLabel: string;
  rejectionReason: string | null;
  revision: RevisionResponse | null;
  startsAt: string;
  updatedAt: string;
}

export interface ProviderEventResponse {
  id: number;
  providerId: number;
  status: CardStatus;
  statusLabel: string;
  rejectionReason: string | null;
  revision: RevisionResponse | null;
  type: EventType;
  title: LocalizedTextDto;
  description: LocalizedTextDto;
  conditions: LocalizedTextDto;
  program: LocalizedTextDto | null;
  skillLevel: LocalizedTextDto | null;
  sportIds: number[];
  startsAt: string;
  endsAt: string | null;
  regionId: number;
  address: AddressDto;
  latitude: number | null;
  longitude: number | null;
  ageMin: number | null;
  ageMax: number | null;
  participantLimit: number | null;
  registrationDeadline: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  offers: Array<{ id: number; title: LocalizedTextDto; price: number; currency: string }>;
  media: MediaResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface BookingResponse {
  id: number;
  eventId: number;
  eventTitle: string;
  eventStartsAt: string | null;
  offerId: number;
  offerTitle: string;
  price: number;
  currency: string;
  status: BookingStatus;
  statusLabel: string;
  contactName: string;
  contactPhone: string | null;
  contactEmail: string | null;
  rejectionReason: string | null;
  createdAt: string;
  cancelable: boolean;
}

export interface NotificationResponse {
  id: number;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  createdAt: string;
  read: boolean;
}

export interface ReviewResponse {
  id: number;
  eventId: number;
  eventTitle: string;
  author: string;
  rating: number;
  body: string;
  status: CardStatus;
  statusLabel: string;
  rejectionReason: string | null;
  createdAt: string;
}

export interface EventReviewsResponse {
  content: ReviewResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  averageRating: number | null;
}

export interface ModerationQueueItemResponse {
  submissionId: number;
  eventId: number;
  title: string;
  providerName: string;
  startsAt: string;
  submittedAt: string;
  revision: boolean;
}

export interface ProviderModerationQueueItemResponse {
  submissionId: number;
  providerId: number;
  type: ProviderType;
  name: string;
  submittedAt: string;
  revision: boolean;
}

export interface ModerationCheckResponse {
  code: string;
  passed: boolean;
  message: string;
}

export interface ModerationReviewResponse {
  eventId: number;
  submissionId: number;
  submittedAt: string;
  submittedBy: string;
  changedFields: string[];
  submittedVersion: Record<string, unknown>;
  approvedVersion: Record<string, unknown> | null;
  media: MediaResponse[];
  checks: ModerationCheckResponse[];
}

export interface ProviderModerationReviewResponse {
  providerId: number;
  submissionId: number;
  submittedAt: string;
  submittedBy: string;
  changedFields: string[];
  submittedVersion: Record<string, unknown>;
  approvedVersion: Record<string, unknown> | null;
}

export interface ModerationHistoryItemResponse {
  submissionId: number;
  submittedAt: string;
  submittedById: number;
  submittedByName: string | null;
  decision: ModerationDecision | null;
  reason: string | null;
  moderatorId: number | null;
  moderatorName: string | null;
  decidedAt: string | null;
}

export interface AdminUserResponse {
  id: number;
  email: string;
  role: UserRole;
  displayName: string | null;
  emailVerified: boolean;
  blocked: boolean;
  lockedUntil: string | null;
  deletionRequestedAt: string | null;
  createdAt: string;
}

export interface AdminBookingRow {
  id: number;
  eventId: number;
  eventTitle: string;
  providerName: string;
  userEmail: string;
  status: BookingStatus;
  statusLabel: string;
  createdAt: string;
}

export interface AdminDashboardResponse {
  users: number;
  providers: number;
  events: number;
  publishedEvents: number;
  bookings: number;
  pendingBookings: number;
  reviews: number;
  pendingReviews: number;
  pendingModerations: number;
  pendingEventModerations: number;
  pendingProviderModerations: number;
  settings: Record<string, string>;
  eventsBySport: Array<{ label: string; count: number }>;
  eventsByRegion: Array<{ label: string; count: number }>;
}

export interface MfaStatusResponse {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesRemaining: number;
}

export interface MfaSetupResponse {
  secret: string;
  uri: string;
  qrDataUri: string;
}

export interface MfaConfirmResponse {
  enabled: boolean;
  enabledAt: string;
  recoveryCodes: string[];
}

export interface SystemStatusResponse {
  maintenanceMode: boolean;
  message: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
