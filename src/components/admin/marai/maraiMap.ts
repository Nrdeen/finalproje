import type {
  AdminInquiryItem,
  AdminReportItem,
  AdminReviewItem,
  AdminSection,
  AdminUserSummary,
  AuditLog,
  Breed,
  Category,
  Listing,
  SellerProfile,
  User,
  UserRole,
} from '../../../types/marketplace';
import type { CommissionRecord } from '../../../lib/commission';
import { formatRelativeArabicTime } from '../../../lib/format';
import {
  INITIAL_ACTIVITIES,
  INITIAL_CATEGORIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PEDIGREE_RECORDS,
  INITIAL_ROLE_PERMISSIONS,
  INITIAL_REVIEWS,
  INITIAL_SERVICE_REQUESTS,
  type ActivityItem,
  type AdminMessage,
  type BreederReview,
  type BreederVerification,
  type BreedingServiceRequest,
  type CategoryBreed,
  type CommissionTransaction,
  type ListingItem,
  type MirbaCategory,
  type NavSectionId,
  type NotificationItem,
  type OpenReport,
  type PlatformUser,
  type PlatformUserRole,
} from './data/dashboardData';

const MIRBA_COLORS: Record<MirbaCategory, string> = {
  الأغنام: '#1D5438',
  الإبل: '#C79A54',
  الماعز: '#3B82F6',
  الأبقار: '#DC2626',
  'الخيول والدواجن': '#0D9488',
};

export const adminSectionToNav = (section: AdminSection): NavSectionId => {
  switch (section) {
    case 'listings':
      return 'ads-review';
    case 'catalog':
      return 'categories';
    case 'verification':
      return 'verifications';
    case 'moderation':
      return 'reports-reviews';
    case 'inquiries':
      return 'messages-requests';
    case 'audit':
      return 'reports-settings';
    case 'content':
      return 'content';
    case 'overview':
    case 'users':
    case 'commissions':
      return section;
    default:
      return 'overview';
  }
};

export const navToAdminSection = (nav: NavSectionId): AdminSection => {
  switch (nav) {
    case 'ads-review':
      return 'listings';
    case 'categories':
      return 'catalog';
    case 'verifications':
      return 'verification';
    case 'reports-reviews':
      return 'moderation';
    case 'messages-requests':
      return 'inquiries';
    case 'reports-settings':
      return 'audit';
    case 'content':
      return 'content';
    case 'overview':
    case 'users':
    case 'commissions':
      return nav;
    default:
      return 'overview';
  }
};

function inferCategoryFromText(text: string): MirbaCategory {
  const t = text.toLowerCase();
  if (t.includes('جمل') || t.includes('إبل') || t.includes('ناقة')) return 'الإبل';
  if (t.includes('ماعز') || t.includes('تيس') || t.includes('عارضي')) return 'الماعز';
  if (t.includes('بقر') || t.includes('أبقار') || t.includes('عجل')) return 'الأبقار';
  if (t.includes('خيل') || t.includes('دواجن') || t.includes('دجاج')) return 'الخيول والدواجن';
  return 'الأغنام';
}

function listingStatus(status: Listing['status']): ListingItem['status'] {
  if (status === 'Published') return 'approved';
  if (status === 'Pending') return 'pending';
  return 'rejected';
}

function mapUserRole(role: string, verified?: boolean): PlatformUserRole {
  if (role === 'admin') return 'مدير المنصة';
  if (role === 'seller' && verified) return 'مربي موثق';
  if (role === 'seller') return 'صاحب حلال';
  return 'مشتري';
}

export function mapListingsToMarai(
  listings: Listing[],
  sellers: SellerProfile[],
  regions: { id: string; name: string }[],
  breeds: { id: string; name: string }[] = []
): ListingItem[] {
  return listings.map((l, idx) => {
    const seller = sellers.find((s) => s.userId === l.sellerId);
    const region = regions.find((r) => r.id === l.regionId);
    const breed = breeds.find((b) => b.id === l.breedId);
    return {
      id: l.id,
      title: l.title,
      category: inferCategoryFromText(
        `${l.title || ''} ${l.description || ''} ${breed?.name || ''}`
      ),
      breed: breed?.name || l.breedId || '—',
      pedigreeCode: `MRB-${String(100 + idx).padStart(3, '0')}`,
      isSire: /فحل|صنف/.test(l.title || ''),
      seller: seller?.displayName || 'مربي',
      city: l.city || region?.name || '—',
      price: l.priceAmount || 0,
      status: listingStatus(l.status),
      createdAt: formatRelativeArabicTime(l.createdAt),
      views: l.viewsCount || 0,
    };
  });
}

export function mapSellersToVerifications(sellers: SellerProfile[]): BreederVerification[] {
  return sellers
    .filter((s) => s.verificationStatus === 'Pending' || s.verificationStatus === 'Verified')
    .map((s) => ({
      id: s.userId,
      name: s.displayName,
      farmName: s.displayName,
      city: s.city || '—',
      herdSize: s.totalSales || 0,
      specialty: inferCategoryFromText(s.specialty || s.displayName || ''),
      licenseNumber: s.userId.slice(-6).toUpperCase(),
      submittedAt: formatRelativeArabicTime(
        s.verifiedAt || new Date().toISOString()
      ),
      status: s.verificationStatus === 'Verified' ? 'verified' : 'pending',
    }));
}

export function mapAdminSellersToVerifications(
  users: AdminUserSummary[]
): BreederVerification[] {
  return users
    .filter(
      (u) =>
        u.sellerProfile &&
        (u.sellerProfile.verificationStatus === 'Pending' ||
          u.sellerProfile.verificationStatus === 'Verified')
    )
    .map((u) => {
      const s = u.sellerProfile!;
      return {
        id: u.id,
        name: s.displayName || u.name,
        farmName: s.displayName || u.name,
        city: s.city || '—',
        herdSize: s.totalSales || 0,
        specialty: inferCategoryFromText(s.specialty || s.displayName || u.name),
        licenseNumber: u.id.slice(-6).toUpperCase(),
        submittedAt: formatRelativeArabicTime(
          s.verificationRequestedAt || s.verifiedAt || u.createdAt
        ),
        status: s.verificationStatus === 'Verified' ? 'verified' : 'pending',
      };
    });
}

export function mapLiveCategories(
  categories: Category[],
  breeds: Breed[]
): CategoryBreed[] {
  const roots = categories.filter((c) => !c.parentId);
  if (!roots.length) return INITIAL_CATEGORIES;
  return roots.map((cat) => {
    const name = inferCategoryFromText(cat.name);
    return {
      id: cat.id,
      name,
      color: MIRBA_COLORS[name],
      breeds: breeds.filter((b) => b.categoryId === cat.id).map((b) => b.name),
    };
  });
}

export function mapReviewsToMarai(reviews: AdminReviewItem[]): BreederReview[] {
  if (!reviews.length) return INITIAL_REVIEWS;
  return reviews.map((r) => ({
    id: r.id,
    breederName: r.sellerName || 'مربي',
    reviewerName: r.reviewerName || 'مراجع',
    rating: r.rating,
    comment: r.comment || '',
    createdAt: formatRelativeArabicTime(r.createdAt),
    status: 'منشور',
  }));
}

export function mapServiceRequests(
  inquiries: AdminInquiryItem[]
): BreedingServiceRequest[] {
  const rows = inquiries.filter((i) => i.kind === 'service_request');
  if (!rows.length) return INITIAL_SERVICE_REQUESTS;
  return rows.map((i) => ({
    id: i.referenceId,
    serviceType: (i.serviceType as BreedingServiceRequest['serviceType']) ||
      'استشارة بيطرية وإرشادية',
    breederName: i.name || i.email || 'مربي',
    city: i.region || '—',
    animalsCount: 1,
    breed: i.category || '—',
    status: i.status === 'resolved' ? 'مكتمل' : 'قيد المعالجة',
    requestedAt: formatRelativeArabicTime(i.receivedAt),
  }));
}

export function maraiRoleToUserRole(role: PlatformUserRole): UserRole | null {
  if (role === 'مدير المنصة' || role === 'مشرف مراجعة') return 'admin';
  if (role === 'مربي موثق' || role === 'صاحب حلال') return 'seller';
  if (role === 'مشتري') return 'buyer';
  return null;
}

export function buildLiveNotifications(input: {
  pendingAds: number;
  pendingVerifications: number;
  openReports: number;
  newMessages: number;
}): NotificationItem[] {
  const items: NotificationItem[] = [];
  if (input.pendingAds > 0) {
    items.push({
      id: 'n-ads',
      title: `${input.pendingAds} إعلان بانتظار المراجعة`,
      time: 'الآن',
      read: false,
      targetSection: 'ads-review',
    });
  }
  if (input.pendingVerifications > 0) {
    items.push({
      id: 'n-verif',
      title: `${input.pendingVerifications} طلب توثيق معلق`,
      time: 'الآن',
      read: false,
      targetSection: 'verifications',
    });
  }
  if (input.openReports > 0) {
    items.push({
      id: 'n-reports',
      title: `${input.openReports} بلاغ مفتوح`,
      time: 'الآن',
      read: false,
      targetSection: 'reports-reviews',
    });
  }
  if (input.newMessages > 0) {
    items.push({
      id: 'n-msg',
      title: `${input.newMessages} رسالة أو طلب جديد`,
      time: 'الآن',
      read: false,
      targetSection: 'messages-requests',
    });
  }
  return items.length ? items : INITIAL_NOTIFICATIONS;
}

export function mapReportsToMarai(reports: AdminReportItem[]): OpenReport[] {
  return reports.map((r) => ({
    id: r.id,
    title: r.reason || 'بلاغ',
    targetAd: r.listingTitle || r.listingId || '—',
    reporter: r.reporterName || 'مستخدم',
    priority: r.status === 'open' ? 'عالية' : 'متوسطة',
    status: r.status === 'resolved' || r.status === 'dismissed' ? 'resolved' : 'open',
    createdAt: formatRelativeArabicTime(r.createdAt),
  }));
}

export function mapUsersToMarai(users: AdminUserSummary[]): PlatformUser[] {
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    role: mapUserRole(u.role, u.sellerProfile?.verificationStatus === 'Verified'),
    city: u.sellerProfile?.city || '—',
    adsCount: u.listingsCount || 0,
    status: u.status === 'suspended' ? 'معلق' : 'نشط',
    joinedAt: formatRelativeArabicTime(u.createdAt),
  }));
}

export function mapCommissionsToMarai(rows: CommissionRecord[]): CommissionTransaction[] {
  return rows.map((c) => ({
    id: c.id,
    listingTitle: c.listingTitle || c.listingId || 'إعلان',
    breederName: c.sellerName || 'مربي',
    city: '—',
    saleAmount: c.saleAmountSar || 0,
    commissionAmount: c.commissionAmountSar || 0,
    status: c.status === 'approved' ? 'محصل' : 'بانتظار التحويل',
    date: formatRelativeArabicTime(c.createdAt),
  }));
}

export function mapInquiriesToMessages(items: AdminInquiryItem[]): AdminMessage[] {
  return items.map((m) => ({
    id: m.referenceId,
    senderName: m.name || m.email || 'مرسل',
    senderRole: m.kind === 'service_request' ? 'طلب خدمة' : 'استفسار',
    subject: m.topic || m.category || m.serviceType || 'رسالة',
    body: m.message || m.details || '',
    timeAgo: formatRelativeArabicTime(m.receivedAt),
    read: m.status !== 'new',
    replies: [],
  }));
}

export function mapAuditToActivities(logs: AuditLog[]): ActivityItem[] {
  if (!logs.length) return INITIAL_ACTIVITIES;
  return logs.slice(0, 12).map((l) => ({
    id: l.id,
    title: l.note || l.action || 'عملية إدارية',
    detail: `${l.actorName || 'مشرف'} · ${l.targetType}`,
    timeAgo: formatRelativeArabicTime(l.createdAt),
    type: l.targetType === 'listing' ? 'ad' : l.targetType === 'user' ? 'user' : 'check',
  }));
}

export function defaultNotifications(): NotificationItem[] {
  return INITIAL_NOTIFICATIONS;
}

export function defaultCategories() {
  return INITIAL_CATEGORIES;
}

export function defaultPedigree() {
  return INITIAL_PEDIGREE_RECORDS;
}

export function defaultReviews() {
  return INITIAL_REVIEWS;
}

export function defaultServiceRequests() {
  return INITIAL_SERVICE_REQUESTS;
}

export function defaultRolePermissions() {
  return INITIAL_ROLE_PERMISSIONS;
}

export function adminDisplayName(user: User): string {
  return user.name?.trim() || 'مدير المنصة';
}
