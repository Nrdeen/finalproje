import { useEffect, useMemo, useState } from 'react';
import type {
  AdminInquiryItem,
  AdminOverviewStats,
  AdminReportItem,
  AdminReviewItem,
  AdminSection,
  AdminUserSummary,
  Article,
  AuditLog,
  Breed,
  Category,
  FAQ,
  IndicativePrice,
  Listing,
  Region,
  SellerProfile,
  User,
} from '../../../types/marketplace';
import type { CommissionAdminSummary, CommissionRecord } from '../../../lib/commission';
import { api } from '../../../lib/api';
import { AdminContentSection } from '../AdminContentSection';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { OverviewDashboard } from './OverviewDashboard';
import {
  AdsReviewSectionView,
  CategoriesRecordsView,
  CommissionsView,
  MessagesRequestsView,
  ReportsReviewsView,
  ReportsSettingsView,
  UsersPermissionsView,
  VerificationsView,
} from './SecondaryViews';
import { PrintableReport } from './PrintableReport';
import type { ExportFormat } from './utils/exportReports';
import {
  exportDataJson,
  exportListingsCsv,
  exportWorkbookXlsx,
} from './utils/exportReports';
import type { ListingItem, NavSectionId, PedigreeRecord } from './data/dashboardData';
import {
  adminDisplayName,
  adminSectionToNav,
  buildLiveNotifications,
  defaultPedigree,
  defaultRolePermissions,
  mapAdminSellersToVerifications,
  mapAuditToActivities,
  mapCommissionsToMarai,
  mapInquiriesToMessages,
  mapListingsToMarai,
  mapLiveCategories,
  mapReportsToMarai,
  mapReviewsToMarai,
  mapSellersToVerifications,
  mapServiceRequests,
  mapUsersToMarai,
  maraiRoleToUserRole,
  navToAdminSection,
} from './maraiMap';

export interface MaraiAdminShellProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  currentUser: User;
  allListings: Listing[];
  categories: Category[];
  breeds: Breed[];
  regions: Region[];
  sellers: SellerProfile[];
  adminSellers?: AdminUserSummary[];
  auditLogs: AuditLog[];
  overview: AdminOverviewStats | null;
  adminUsers: AdminUserSummary[];
  adminReports: AdminReportItem[];
  adminInquiries: AdminInquiryItem[];
  commissions: CommissionRecord[];
  commissionSummary: CommissionAdminSummary | null;
  articles?: Article[];
  faqs?: FAQ[];
  indicativePrices?: IndicativePrice[];
  onRefreshData?: () => Promise<void>;
  onNavigateAccount?: () => void;
  onNavigateMarketplace?: () => void;
  onLogout?: () => void;
  onSelectListing: (listing: Listing) => void;
  onApproveListing: (listingId: string) => Promise<void>;
  onRejectListing: (listingId: string, reason: string) => Promise<void>;
  onNotify?: (message: string) => void;
  onCreateBreed?: (payload: {
    name: string;
    categoryId: string;
    origin: string;
    summary: string;
    avgWeightKg: string;
    priceRangeSar: string;
  }) => Promise<void>;
}

export function MaraiAdminShell({
  activeSection,
  onSectionChange,
  currentUser,
  allListings,
  categories: liveCategories,
  breeds,
  regions,
  sellers,
  adminSellers = [],
  auditLogs,
  overview,
  adminUsers,
  adminReports,
  adminInquiries,
  commissions,
  commissionSummary,
  articles = [],
  faqs = [],
  onRefreshData,
  onNavigateAccount,
  onNavigateMarketplace,
  onLogout,
  onSelectListing,
  onApproveListing,
  onRejectListing,
  onNotify,
  onCreateBreed,
}: MaraiAdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [pedigreeRecords, setPedigreeRecords] = useState<PedigreeRecord[]>(defaultPedigree());
  const [rolePermissions, setRolePermissions] = useState(defaultRolePermissions());
  const [liveReviews, setLiveReviews] = useState<AdminReviewItem[]>([]);
  const [commissionRate, setCommissionRate] = useState(2.5);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [selectedMaraiListing, setSelectedMaraiListing] = useState<ListingItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const navSection = adminSectionToNav(activeSection);

  const maraiListings = useMemo(
    () => mapListingsToMarai(allListings, sellers, regions, breeds),
    [allListings, sellers, regions, breeds]
  );
  const maraiVerifications = useMemo(() => {
    const fromAdmin = mapAdminSellersToVerifications(adminSellers);
    if (fromAdmin.length) return fromAdmin;
    return mapSellersToVerifications(sellers);
  }, [adminSellers, sellers]);
  const maraiReports = useMemo(() => mapReportsToMarai(adminReports), [adminReports]);
  const maraiUsers = useMemo(() => mapUsersToMarai(adminUsers), [adminUsers]);
  const maraiCommissions = useMemo(() => mapCommissionsToMarai(commissions), [commissions]);
  const maraiMessages = useMemo(
    () => mapInquiriesToMessages(adminInquiries.filter((i) => i.kind !== 'service_request')),
    [adminInquiries]
  );
  const serviceRequests = useMemo(
    () => mapServiceRequests(adminInquiries),
    [adminInquiries]
  );
  const maraiActivities = useMemo(() => mapAuditToActivities(auditLogs), [auditLogs]);
  const maraiCategories = useMemo(
    () => mapLiveCategories(liveCategories, breeds),
    [liveCategories, breeds]
  );
  const maraiReviews = useMemo(() => mapReviewsToMarai(liveReviews), [liveReviews]);

  const pendingAdsCount = maraiListings.filter((l) => l.status === 'pending').length;
  const pendingVerificationsCount = maraiVerifications.filter((v) => v.status === 'pending').length;
  const openReportsCount = maraiReports.filter((r) => r.status === 'open').length;
  const messagesAndRequestsCount =
    maraiMessages.filter((m) => !m.read).length +
    serviceRequests.filter((s) => s.status === 'قيد المعالجة').length;

  const notifications = useMemo(() => {
    const base = buildLiveNotifications({
      pendingAds: pendingAdsCount,
      pendingVerifications: pendingVerificationsCount,
      openReports: openReportsCount,
      newMessages: messagesAndRequestsCount,
    });
    return notificationsRead ? base.map((n) => ({ ...n, read: true })) : base;
  }, [
    pendingAdsCount,
    pendingVerificationsCount,
    openReportsCount,
    messagesAndRequestsCount,
    notificationsRead,
  ]);

  const totalCommissionsSar =
    commissionSummary?.totalApprovedSar ??
    maraiCommissions.filter((c) => c.status === 'محصل').reduce((s, c) => s + c.commissionAmount, 0);
  const pendingPayoutsSar =
    commissionSummary?.totalPendingReviewSar ??
    maraiCommissions
      .filter((c) => c.status === 'بانتظار التحويل')
      .reduce((s, c) => s + c.commissionAmount, 0);

  useEffect(() => {
    void (async () => {
      try {
        const [reviewsRes, settingsRes] = await Promise.all([
          api.getAdminReviews({ limit: 40 }).catch(() => null),
          api.getCommissionSettings().catch(() => null),
        ]);
        if (reviewsRes?.reviews) setLiveReviews(reviewsRes.reviews);
        if (typeof settingsRes?.settings?.commissionRatePercent === 'number') {
          setCommissionRate(settingsRes.settings.commissionRatePercent);
        }
      } catch {
        /* keep defaults */
      }
    })();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    onNotify?.(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const withBusy = async (fn: () => Promise<void>, okMessage: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await fn();
      showToast(okMessage);
      await onRefreshData?.();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تنفيذ العملية');
    } finally {
      setActionBusy(false);
    }
  };

  const selectNav = (nav: NavSectionId) => {
    onSectionChange(navToAdminSection(nav));
    setMobileOpen(false);
  };

  const handleRefresh = async () => {
    if (!onRefreshData || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshData();
      const reviewsRes = await api.getAdminReviews({ limit: 40 }).catch(() => null);
      if (reviewsRes?.reviews) setLiveReviews(reviewsRes.reviews);
      showToast('تم تحديث بيانات منصة مرباع بنجاح');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleApproveAd = async (id: string) => {
    await withBusy(async () => {
      await onApproveListing(id);
      setSelectedMaraiListing((prev) =>
        prev && prev.id === id ? { ...prev, status: 'approved' } : prev
      );
    }, 'تم اعتماد الإعلان ونشره');
  };

  const handleRejectAd = async (id: string) => {
    await withBusy(async () => {
      await onRejectListing(id, 'رفض من لوحة الإدارة');
      setSelectedMaraiListing((prev) =>
        prev && prev.id === id ? { ...prev, status: 'rejected' } : prev
      );
    }, 'تم رفض الإعلان');
  };

  const handleSelectListing = (item: ListingItem) => {
    setSelectedMaraiListing(item);
    const live = allListings.find((l) => l.id === item.id);
    if (live) onSelectListing(live);
  };

  const handleVerifyBreeder = async (id: string) => {
    await withBusy(async () => {
      await api.reviewSellerVerification(id, { status: 'Verified' });
    }, 'تم توثيق المربي بنجاح');
  };

  const handleToggleUserStatus = async (id: string) => {
    const user = adminUsers.find((u) => u.id === id);
    if (!user) {
      showToast('المستخدم غير موجود في البيانات المحمّلة');
      return;
    }
    await withBusy(async () => {
      if (user.status === 'suspended') {
        await api.reactivateAdminUser(id, 'إعادة تفعيل من لوحة مرباع');
      } else {
        await api.suspendAdminUser(id, 'إيقاف من لوحة مرباع');
      }
    }, user.status === 'suspended' ? 'تم إعادة تفعيل المستخدم' : 'تم إيقاف المستخدم');
  };

  const handleChangeUserRole = async (id: string, role: Parameters<typeof maraiRoleToUserRole>[0]) => {
    const next = maraiRoleToUserRole(role);
    if (!next) {
      showToast('لا يمكن تعيين هذا الدور على النظام الحالي');
      return;
    }
    await withBusy(async () => {
      await api.changeAdminUserRole(id, next);
    }, `تم تحديث دور المستخدم إلى ${role}`);
  };

  const handleResolveReport = async (id: string) => {
    await withBusy(async () => {
      await api.resolveReport(id, 'resolved', 'تم الحل من لوحة مرباع');
    }, 'تم إغلاق البلاغ');
  };

  const handleSettleCommission = async (id: string) => {
    await withBusy(async () => {
      await api.reviewCommissionRecord(id, 'approved', 'تحصيل من لوحة مرباع');
    }, 'تم اعتماد العمولة');
  };

  const handleReplyMessage = async (id: string, text: string) => {
    await withBusy(async () => {
      await api.updateAdminInquiry(id, {
        status: 'in_progress',
        adminNote: text.trim() || 'تم الرد من لوحة الإدارة',
      });
    }, 'تم حفظ الرد على الرسالة');
  };

  const handleMarkMessageRead = async (id: string) => {
    await withBusy(async () => {
      await api.updateAdminInquiry(id, { status: 'in_progress' });
    }, 'تم تعليم الرسالة كمقروءة');
  };

  const handleCompleteService = async (id: string) => {
    await withBusy(async () => {
      await api.updateAdminInquiry(id, {
        status: 'resolved',
        adminNote: 'اكتمل طلب الخدمة من لوحة مرباع',
      });
    }, 'تم إكمال طلب الخدمة');
  };

  const handleToggleReviewStatus = async (id: string) => {
    const review = liveReviews.find((r) => r.id === id);
    if (!review) {
      showToast('التقييم غير متاح في البيانات الحية');
      return;
    }
    await withBusy(async () => {
      await api.deleteAdminReview(id);
      setLiveReviews((prev) => prev.filter((r) => r.id !== id));
    }, 'تم إخفاء/حذف التقييم');
  };

  const handleChangeCommissionRate = async (rate: number) => {
    setCommissionRate(rate);
    await withBusy(async () => {
      await api.updateCommissionSettings({ commissionRatePercent: rate });
    }, `تم حفظ نسبة العمولة ${rate}%`);
  };

  const handleExport = (format: ExportFormat) => {
    if (format === 'csv') exportListingsCsv(maraiListings);
    else if (format === 'json')
      exportDataJson(maraiListings, maraiCommissions, maraiCategories, commissionRate);
    else if (format === 'xlsx')
      exportWorkbookXlsx(maraiListings, maraiCommissions, maraiCategories, commissionRate);
    else window.print();
    showToast('تم تجهيز التصدير');
  };

  const handleAddBreed = async (catId: string, breedName: string) => {
    const parent =
      liveCategories.find((c) => c.id === catId) ||
      liveCategories.find((c) => !c.parentId) ||
      liveCategories[0];
    if (!onCreateBreed || !parent) {
      showToast('تعذر ربط السلالة بفئة حية');
      return;
    }
    await withBusy(async () => {
      await onCreateBreed({
        name: breedName,
        categoryId: parent.id,
        origin: 'السعودية',
        summary: breedName,
        avgWeightKg: '',
        priceRangeSar: '',
      });
    }, `تمت إضافة السلالة: ${breedName}`);
  };

  const totalUsers = overview?.users.total ?? maraiUsers.length;

  return (
    <>
      <div
        dir="rtl"
        className="owner-console flex h-full min-h-screen w-full bg-[#F5F6F7] text-[#111827] print:hidden"
        style={{ fontFamily: "'IBM Plex Sans Arabic', 'Cairo', system-ui, sans-serif" }}
      >
        <Sidebar
          activeSection={navSection}
          onSelectSection={selectNav}
          pendingAdsCount={pendingAdsCount}
          pendingVerificationsCount={pendingVerificationsCount}
          openReportsCount={openReportsCount}
          messagesAndRequestsCount={messagesAndRequestsCount}
          onRefresh={() => void handleRefresh()}
          isRefreshing={isRefreshing}
          onOpenAccount={() => onNavigateAccount?.()}
          onSignOutClick={() => setShowSignOutModal(true)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          adminName={adminDisplayName(currentUser)}
          adminRoleLabel="مدير منصة مرباع"
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F5F6F7]">
          <TopBar
            activeSection={navSection}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            notifications={notifications}
            onMarkAllRead={() => setNotificationsRead(true)}
            onNavigate={selectNav}
            onOpenMobileMenu={() => setMobileOpen(true)}
            onOpenStorePreview={() => onNavigateMarketplace?.()}
            listings={maraiListings}
          />

          <main className="marai-main-scrollbar mx-auto min-h-0 w-full max-w-[1440px] flex-1 overflow-y-auto px-5 py-4 lg:px-6 lg:py-4">
            {navSection === 'overview' && (
              <OverviewDashboard
                totalUsers={totalUsers}
                listings={maraiListings}
                verifications={maraiVerifications}
                reports={maraiReports}
                messagesAndRequestsCount={messagesAndRequestsCount}
                totalCommissionsSar={totalCommissionsSar}
                pendingPayoutsSar={pendingPayoutsSar}
                categories={maraiCategories}
                activities={maraiActivities}
                onNavigate={selectNav}
                onApproveAd={(id) => void handleApproveAd(id)}
                onVerifyBreeder={(id) => void handleVerifyBreeder(id)}
                onSelectListing={handleSelectListing}
                onExport={handleExport}
              />
            )}

            {navSection === 'ads-review' && (
              <AdsReviewSectionView
                listings={maraiListings}
                onApproveAd={(id) => void handleApproveAd(id)}
                onRejectAd={(id) => void handleRejectAd(id)}
                onSelectListing={handleSelectListing}
                onAddListing={(item) => {
                  showToast(`أضف الإعلان من واجهة السوق: ${item.title}`);
                }}
              />
            )}

            {navSection === 'categories' && (
              <CategoriesRecordsView
                categories={maraiCategories}
                listings={maraiListings}
                pedigreeRecords={pedigreeRecords}
                onAddBreed={(catId, breedName) => void handleAddBreed(catId, breedName)}
                onVerifyPedigree={(id) => {
                  setPedigreeRecords((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, status: 'موثق' } : p))
                  );
                  showToast('تم توثيق السجل محلياً (لا توجد واجهة خلفية مستقلة للسجل)');
                }}
                onAddPedigreeRecord={(rec) => {
                  setPedigreeRecords((prev) => [
                    {
                      ...rec,
                      id: `PED-${Date.now()}`,
                      registeredAt: 'الآن',
                      status: 'قيد الفحص',
                    },
                    ...prev,
                  ]);
                  showToast('تمت إضافة سجل سلالة محلياً للعرض');
                }}
              />
            )}

            {navSection === 'users' && (
              <UsersPermissionsView
                users={maraiUsers}
                permissions={rolePermissions}
                onToggleUserStatus={(id) => void handleToggleUserStatus(id)}
                onChangeUserRole={(id, role) => void handleChangeUserRole(id, role)}
                onTogglePermission={(role, key) => {
                  setRolePermissions((prev) =>
                    prev.map((p) =>
                      p.role === role ? { ...p, [key]: !p[key as keyof typeof p] } : p
                    )
                  );
                  showToast('تم تحديث مصفوفة الصلاحيات محلياً في الواجهة');
                }}
              />
            )}

            {navSection === 'verifications' && (
              <VerificationsView
                verifications={maraiVerifications}
                onVerifyBreeder={(id) => void handleVerifyBreeder(id)}
              />
            )}

            {navSection === 'reports-reviews' && (
              <ReportsReviewsView
                reports={maraiReports}
                reviews={maraiReviews}
                onResolveReport={(id) => void handleResolveReport(id)}
                onToggleReviewStatus={(id) => void handleToggleReviewStatus(id)}
              />
            )}

            {navSection === 'commissions' && (
              <CommissionsView
                transactions={maraiCommissions}
                commissionRate={commissionRate}
                onSettleCommission={(id) => void handleSettleCommission(id)}
              />
            )}

            {navSection === 'messages-requests' && (
              <MessagesRequestsView
                messages={maraiMessages}
                requests={serviceRequests}
                onReplyMessage={(id, text) => void handleReplyMessage(id, text)}
                onMarkMessageRead={(id) => void handleMarkMessageRead(id)}
                onCompleteService={(id) => void handleCompleteService(id)}
              />
            )}

            {navSection === 'reports-settings' && (
              <ReportsSettingsView
                listings={maraiListings}
                transactions={maraiCommissions}
                commissionRate={commissionRate}
                onChangeCommissionRate={(rate) => void handleChangeCommissionRate(rate)}
                onExport={handleExport}
                onSaveToast={showToast}
              />
            )}

            {navSection === 'content' && (
              <div className="rounded-2xl border border-[#E8ECEF] bg-white p-4 shadow-sm">
                <AdminContentSection
                  articles={articles}
                  faqs={faqs}
                  onRefreshData={onRefreshData}
                  onNotify={onNotify}
                />
              </div>
            )}
          </main>
        </div>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 flex items-center gap-2.5 rounded-xl border border-[#2A6F4D]/40 bg-[#111E17] px-4 py-2.5 text-xs font-bold text-white shadow-lg"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="mr-1 text-[#8EA398] hover:text-white"
            aria-label="إغلاق الإشعار"
          >
            ×
          </button>
        </div>
      )}

      {showSignOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <h2 className="font-display text-base font-extrabold text-[#111827]">
              تسجيل الخروج من منصة مرباع
            </h2>
            <p className="mt-1.5 text-xs text-[#6B7280]">
              هل ترغب في إنهاء جلسة إدارة سوق المواشي السعودية لحساب {adminDisplayName(currentUser)}؟
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSignOutModal(false)}
                className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-bold text-[#4B5563] hover:bg-[#F9FAFB]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSignOutModal(false);
                  void onLogout?.();
                }}
                className="rounded-xl bg-[#1D5438] px-4 py-2 text-xs font-bold text-white hover:bg-[#16422B]"
              >
                تأكيد الخروج
              </button>
            </div>
          </div>
        </div>
      )}

      <PrintableReport
        listings={maraiListings}
        transactions={maraiCommissions}
        totalUsers={totalUsers}
        commissionRate={commissionRate}
      />

      <span className="hidden">{selectedMaraiListing?.id}</span>
    </>
  );
}
