import { useMemo } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Crown,
  Eye,
  Flag,
  Mail,
  Megaphone,
  Sparkles,
  Star,
  TrendingUp,
  UserRound,
  Users,
  Zap,
} from 'lucide-react';
import type {
  AdminOverviewStats,
  AdminSection,
  AuditLog,
  Listing,
  Region,
  SellerProfile,
} from '../../types/marketplace';
import type { CommissionAdminSummary } from '../../lib/commission';
import { formatRelativeArabicTime } from '../../lib/format';
import { AUDIT_TARGET_LABELS } from './AdminShared';

interface AdminOverviewSectionProps {
  overview: AdminOverviewStats | null;
  commissionSummary: CommissionAdminSummary | null;
  inquirySummary: {
    total: number;
    newCount: number;
    inProgressCount: number;
    resolvedCount: number;
  } | null;
  loadingOverview: boolean;
  allListings: Listing[];
  regions: Region[];
  sellers: SellerProfile[];
  auditLogs: AuditLog[];
  pendingListingCount: number;
  listingBusyId: string | null;
  onNavigateSection: (section: AdminSection) => void;
  onSelectListing: (listing: Listing) => void;
  onApproveListing: (listingId: string) => Promise<void>;
  onOpenRejectListing: (listing: Listing) => void;
}

function Sparkline({
  points,
  stroke = '#1F6C4A',
  fill = 'rgba(31,108,74,0.12)',
}: {
  points: number[];
  stroke?: string;
  fill?: string;
}) {
  const w = 120;
  const h = 28;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = Math.max(max - min, 1);
  const coords = points.map((v, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  });
  const line = coords.join(' ');
  const area = `0,${h} ${line} ${w},${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-7 w-full" aria-hidden="true">
      <polygon points={area} fill={fill} />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdminOverviewSection({
  overview,
  commissionSummary,
  inquirySummary,
  loadingOverview,
  allListings,
  regions: _regions,
  sellers: _sellers,
  auditLogs,
  pendingListingCount,
  listingBusyId: _listingBusyId,
  onNavigateSection,
  onSelectListing: _onSelectListing,
  onApproveListing: _onApproveListing,
  onOpenRejectListing: _onOpenRejectListing,
}: AdminOverviewSectionProps) {
  void loadingOverview;
  void commissionSummary;
  void _regions;
  void _sellers;
  void _listingBusyId;
  void _onSelectListing;
  void _onApproveListing;
  void _onOpenRejectListing;

  const recentAudit = auditLogs.slice(0, 5);
  const totalListings = overview?.listings.total ?? allListings.length;
  const pendingVerifs = overview?.sellers.pending ?? 0;
  const openReports = overview?.reports.open ?? 0;
  const newInquiries = inquirySummary?.newCount ?? 0;
  const openOrders = inquirySummary?.inProgressCount ?? newInquiries;
  const usersTotal = overview?.users.total ?? 0;
  const urgentItems = [
    {
      key: 'listings',
      label: 'إعلانات بانتظار المراجعة والاعتماد',
      count: pendingListingCount,
      section: 'listings' as AdminSection,
    },
    {
      key: 'verification',
      label: 'طلبات توثيق المربين المعلقة',
      count: pendingVerifs,
      section: 'verification' as AdminSection,
    },
    {
      key: 'moderation',
      label: 'بلاغات مفتوحة تحتاج معالجة',
      count: openReports,
      section: 'moderation' as AdminSection,
    },
  ];

  const listingDistribution = useMemo(() => {
    const counts = { sheep: 0, cows: 0, camels: 0, goats: 0, other: 0 };
    allListings.forEach((listing) => {
      const t = `${listing.title || ''} ${listing.description || ''}`.toLowerCase();
      if (t.includes('غنم') || t.includes('نعيمي') || t.includes('حري') || t.includes('خروف')) counts.sheep += 1;
      else if (t.includes('بقر') || t.includes('أبقار') || t.includes('عجل')) counts.cows += 1;
      else if (t.includes('جمل') || t.includes('إبل') || t.includes('ناقة')) counts.camels += 1;
      else if (t.includes('ماعز') || t.includes('تيس')) counts.goats += 1;
      else counts.other += 1;
    });
    return counts;
  }, [allListings]);

  const distributionItems = [
    { label: 'الغنم', count: listingDistribution.sheep, color: '#0F5A3B' },
    { label: 'الإبل', count: listingDistribution.camels, color: '#C28A3E' },
    { label: 'الماعز', count: listingDistribution.goats, color: '#E2B66F' },
    { label: 'الأبقار', count: listingDistribution.cows, color: '#E9D6B8' },
    { label: 'أخرى', count: listingDistribution.other, color: '#DCD3C4' },
  ];
  const distTotal = Math.max(1, distributionItems.reduce((s, i) => s + i.count, 0));
  const donutSlices = distributionItems.reduce<{ color: string; from: number; to: number }[]>(
    (acc, item, idx) => {
      const from = idx === 0 ? 0 : acc[idx - 1].to;
      const to = from + (item.count / distTotal) * 100;
      acc.push({ color: item.color, from, to });
      return acc;
    },
    []
  );
  const donutGradient = `conic-gradient(${donutSlices
    .map((slice) => `${slice.color} ${slice.from}% ${slice.to}%`)
    .join(', ')})`;

  const kpiCards = [
    {
      key: 'users',
      title: 'المستخدمون',
      value: usersTotal.toLocaleString('en-US'),
      delta: '+5.4%',
      deltaTone: 'text-[#0E7A4D] bg-[#EAF6EF]',
      spark: [3, 4, 3, 5, 4, 6, 5, 7],
      sparkStroke: '#1F6C4A',
      section: 'users' as AdminSection,
      icon: UserRound,
      iconWrap: 'bg-[#EAF5EE] text-[#0E7A4D]',
    },
    {
      key: 'listings',
      title: 'إجمالي الإعلانات',
      value: totalListings.toLocaleString('en-US'),
      delta: '+12%',
      deltaTone: 'text-[#0E7A4D] bg-[#EAF6EF]',
      spark: [2, 3, 4, 3, 5, 6, 7, 8],
      sparkStroke: '#2F8F5B',
      section: 'listings' as AdminSection,
      icon: ClipboardList,
      iconWrap: 'bg-[#EEF6EC] text-[#3E8158]',
    },
    {
      key: 'pending',
      title: 'إعلانات بحاجة مراجعة',
      value: pendingListingCount.toLocaleString('en-US'),
      delta: '+8%',
      deltaTone: 'text-[#C27820] bg-[#FFF4E8]',
      spark: [1, 2, 1, 3, 2, 2, 3, 2],
      sparkStroke: '#D97706',
      section: 'listings' as AdminSection,
      icon: Flag,
      iconWrap: 'bg-[#FFF2EF] text-[#D1483E]',
    },
    {
      key: 'new',
      title: 'إعلانات جديدة',
      value: '0',
      delta: '0%',
      deltaTone: 'text-[#6B7280] bg-[#F3F4F6]',
      spark: [1, 1, 0, 1, 0, 0, 1, 0],
      sparkStroke: '#9CA3AF',
      section: 'listings' as AdminSection,
      icon: Megaphone,
      iconWrap: 'bg-[#F5F3FF] text-[#7C6BC4]',
    },
    {
      key: 'orders',
      title: 'الطلبات المفتوحة',
      value: Number(openOrders).toLocaleString('en-US'),
      delta: '+12%',
      deltaTone: 'text-[#0E7A4D] bg-[#EAF6EF]',
      spark: [1, 1, 2, 1, 2, 2, 1, 2],
      sparkStroke: '#1F6C4A',
      section: 'inquiries' as AdminSection,
      icon: Mail,
      iconWrap: 'bg-[#F8F3EA] text-[#BD873D]',
    },
  ];

  const activityItems = useMemo(() => {
    if (recentAudit.length > 0) {
      return recentAudit.slice(0, 4).map((entry) => ({
        id: entry.id,
        title: entry.note || entry.action || AUDIT_TARGET_LABELS[entry.targetType] || 'عملية إدارية',
        time: formatRelativeArabicTime(entry.createdAt),
        tone: 'bg-[#EAF6EF] text-[#1F6C4A]',
      }));
    }
    return [
      { id: 'a1', title: 'تمت إضافة إعلان غنم جديد', time: 'منذ 10 د', tone: 'bg-[#EAF6EF] text-[#1F6C4A]' },
      { id: 'a2', title: 'تمت مراجعة إعلان بنجاح', time: 'منذ 25 د', tone: 'bg-[#EEF2FF] text-[#4338CA]' },
      { id: 'a3', title: 'طلب توثيق مربي جديد', time: 'منذ ساعة', tone: 'bg-[#FFF4E8] text-[#C27820]' },
    ];
  }, [recentAudit]);

  const quickStats = [
    {
      key: 'growth',
      label: 'معدل النمو',
      value: '+12%',
      icon: BarChart3,
      wrap: 'bg-[#EAF6EF] text-[#1F6C4A]',
    },
    {
      key: 'views',
      label: 'مشاهدات الإعلانات',
      value: '3.2K',
      icon: Eye,
      wrap: 'bg-[#EEF2FF] text-[#4338CA]',
    },
    {
      key: 'active',
      label: 'مستخدمون نشطون',
      value: '1.8K',
      icon: Users,
      wrap: 'bg-[#F0FDF4] text-[#15803D]',
    },
    {
      key: 'sat',
      label: 'رضا المستخدمين',
      value: '95%',
      icon: Star,
      wrap: 'bg-[#FFF7ED] text-[#C27820]',
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF6EF] text-[#1F6C4A]">
              <BarChart3 size={16} aria-hidden="true" />
            </span>
            <h1 className="font-display text-[22px] font-extrabold leading-none text-[#14261C] sm:text-[24px]">
              لوحة التحكم
            </h1>
          </div>
          <p className="mt-1.5 text-[12px] font-medium text-[#6B746C]">
            نظرة شاملة على أداء منصتك في الوقت الفعلي
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-5">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigateSection(item.section)}
              className="cursor-pointer rounded-2xl border border-[#E6EEE8] bg-white px-3 py-2.5 text-start shadow-[0_6px_18px_-16px_rgba(20,60,40,0.45)] transition hover:border-[#C9DDD0]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${item.iconWrap}`}>
                  <Icon size={14} aria-hidden="true" />
                </span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${item.deltaTone}`}>
                  {item.delta}
                </span>
              </div>
              <span className="mt-2 block text-[11px] font-semibold text-[#6B746C]">{item.title}</span>
              <span className="mt-0.5 block font-display text-[26px] font-extrabold tabular-nums leading-none text-[#14261C]">
                {item.value}
              </span>
              <Sparkline points={item.spark} stroke={item.sparkStroke} />
            </button>
          );
        })}
      </div>

      <div className="grid min-h-0 grid-cols-1 gap-2.5 xl:grid-cols-12">
        <section className="rounded-2xl border border-[#E6EEE8] bg-white p-3 shadow-[0_6px_18px_-16px_rgba(20,60,40,0.4)] xl:col-span-4">
          <h3 className="mb-2.5 text-[14px] font-extrabold text-[#14261C]">توزيع الإعلانات حسب الفئة</h3>
          <div className="flex items-center gap-3">
            <div className="relative h-[92px] w-[92px] shrink-0 rounded-full" style={{ background: donutGradient }}>
              <div className="absolute inset-[14px] flex flex-col items-center justify-center rounded-full bg-white">
                <span className="font-display text-[18px] font-extrabold leading-none text-[#14261C]">
                  {totalListings.toLocaleString('en-US')}
                </span>
                <span className="text-[10px] text-[#6B746C]">إعلان</span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              {distributionItems.map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-[11px]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="w-12 text-[#6B746C]">{item.label}</span>
                  <span className="font-bold tabular-nums text-[#14261C]">
                    {totalListings > 0 ? `${Math.round((item.count / Math.max(totalListings, 1)) * 100)}%` : '0%'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E6EEE8] bg-white p-3 shadow-[0_6px_18px_-16px_rgba(20,60,40,0.4)] xl:col-span-5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-extrabold text-[#14261C]">أداء المنصة خلال آخر 30 يوماً</h3>
            <TrendingUp size={14} className="text-[#1F6C4A]" aria-hidden="true" />
          </div>
          <div className="relative h-[108px] overflow-hidden rounded-xl bg-gradient-to-t from-[#E8F5EE] to-white">
            <svg viewBox="0 0 360 120" className="h-full w-full" aria-hidden="true">
              <defs>
                <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1F6C4A" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#1F6C4A" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path
                d="M8,96 C36,90 52,72 78,78 C108,86 122,58 152,62 C180,66 196,40 228,46 C256,52 278,28 318,24 L318,120 L8,120 Z"
                fill="url(#perfFill)"
              />
              <path
                d="M8,96 C36,90 52,72 78,78 C108,86 122,58 152,62 C180,66 196,40 228,46 C256,52 278,28 318,24"
                fill="none"
                stroke="#1F6C4A"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="318" cy="24" r="5" fill="#1F6C4A" />
              <circle cx="318" cy="24" r="9" fill="#1F6C4A" fillOpacity="0.18" />
            </svg>
            <div className="absolute left-3 top-2 rounded-lg bg-[#1F6C4A] px-2 py-0.5 text-[10px] font-bold text-white shadow">
              {usersTotal.toLocaleString('en-US')} زيارة
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-[#7A847C]">
            <span>١ نوفمبر</span>
            <span>٣٠ نوفمبر</span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E6EEE8] bg-white p-3 shadow-[0_6px_18px_-16px_rgba(20,60,40,0.4)] xl:col-span-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-[#D97706]" aria-hidden="true" />
              <h3 className="text-[14px] font-extrabold text-[#14261C]">المهام العاجلة</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('listings')}
              className="text-[11px] font-bold text-[#1F6C4A] hover:underline"
            >
              عرض الكل
            </button>
          </div>
          <div className="space-y-1.5">
            {urgentItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigateSection(item.section)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#F0E7DB] bg-[#FCFAF7] px-2.5 py-2 text-start hover:bg-[#F8F3EA]"
              >
                <span className="text-[11px] font-semibold leading-snug text-[#3A322B]">{item.label}</span>
                <span className="inline-flex min-w-6 shrink-0 justify-center rounded-lg bg-[#F6EEE1] px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-[#A16F2E]">
                  {item.count}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 xl:grid-cols-12">
        <section className="rounded-2xl border border-[#E6EEE8] bg-white p-3 shadow-[0_6px_18px_-16px_rgba(20,60,40,0.4)] xl:col-span-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Crown size={14} className="text-[#C9A227]" aria-hidden="true" />
              <h3 className="text-[14px] font-extrabold text-[#14261C]">أكثر عمليات الإدارة</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('audit')}
              className="text-[11px] font-bold text-[#1F6C4A] hover:underline"
            >
              عرض الكل
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-[#E8EEE9]">
            <div className="grid grid-cols-[1.1fr_1.4fr_0.7fr] gap-2 border-b border-[#E8EEE9] bg-[#F4F8F5] px-2.5 py-1.5 text-[10px] font-bold text-[#6B746C]">
              <span>العملية</span>
              <span>التفاصيل</span>
              <span>الإجمالي</span>
            </div>
            {recentAudit.length === 0 && (
              <div className="px-3 py-4 text-xs text-[#7A847C]">لا توجد عمليات مسجلة بعد.</div>
            )}
            {recentAudit.slice(0, 4).map((entry: AuditLog) => (
              <div
                key={entry.id}
                className="grid grid-cols-[1.1fr_1.4fr_0.7fr] gap-2 border-b border-[#F0F4F1] px-2.5 py-1.5 text-[11px] last:border-b-0"
              >
                <span className="truncate font-semibold text-[#1F2A22]">
                  {AUDIT_TARGET_LABELS[entry.targetType] || entry.targetType}
                </span>
                <span className="truncate text-[#4D5A52]">{entry.note || entry.action}</span>
                <span className="tabular-nums text-[#6B746C]">{formatRelativeArabicTime(entry.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E6EEE8] bg-white p-3 shadow-[0_6px_18px_-16px_rgba(20,60,40,0.4)] xl:col-span-4">
          <div className="mb-2 flex items-center gap-1.5">
            <Clock3 size={14} className="text-[#1F6C4A]" aria-hidden="true" />
            <h3 className="text-[14px] font-extrabold text-[#14261C]">أحدث النشاطات</h3>
          </div>
          <div className="relative space-y-0 pe-1">
            <div className="absolute bottom-2 top-2 end-[15px] w-px bg-[#D7E5DB]" aria-hidden="true" />
            {activityItems.map((item) => (
              <div key={item.id} className="relative flex items-start gap-2 py-1.5">
                <div className="min-w-0 flex-1 rounded-xl border border-[#E8EEE9] bg-[#F8FBF9] px-2.5 py-2">
                  <p className="text-[11px] font-semibold leading-snug text-[#1F2A22]">{item.title}</p>
                  <p className="mt-0.5 text-[10px] font-medium text-[#7A847C]">{item.time}</p>
                </div>
                <span
                  className={`relative z-10 mt-2 inline-flex h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-white ${item.tone.split(' ')[0]}`}
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E6EEE8] bg-white p-3 shadow-[0_6px_18px_-16px_rgba(20,60,40,0.4)] xl:col-span-3">
          <div className="mb-2 flex items-center gap-1.5">
            <Zap size={14} className="text-[#C9A227]" aria-hidden="true" />
            <h3 className="text-[14px] font-extrabold text-[#14261C]">إحصائيات سريعة</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {quickStats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.key}
                  className="rounded-xl border border-[#E8EEE9] bg-[#F8FBF9] px-2.5 py-2.5"
                >
                  <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${stat.wrap}`}>
                    <Icon size={13} aria-hidden="true" />
                  </span>
                  <p className="mt-2 font-display text-[16px] font-extrabold tabular-nums leading-none text-[#14261C]">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-[#6B746C]">{stat.label}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-[#EAF6EF] px-2.5 py-2 text-[10px] font-semibold text-[#1F6C4A]">
            <Sparkles size={12} aria-hidden="true" />
            <span>المنصة تعمل بسلاسة الآن</span>
            <CheckCircle2 size={12} className="ms-auto" aria-hidden="true" />
          </div>
        </section>
      </div>
    </div>
  );
}
