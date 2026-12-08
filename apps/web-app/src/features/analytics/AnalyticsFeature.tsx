'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Eye,
  Download,
  Share2,
  TrendingUp,
  RefreshCw,
  Award,
  QrCode,
  Radio,
  Globe,
  MessageCircle,
} from 'lucide-react';
import {
  Button,
  PageHeader,
  Skeleton,
  TrendBars,
  cn,
} from '@onebridge/ui-kit';
import type {
  AnalyticsSummary,
  AnalyticsTimeseriesResponse,
  AnalyticsLeaderboardResponse,
} from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { useFeatures } from '../../flags/useFeatures';

export interface AnalyticsFeatureProps {
  tenantId: string;
  userRole?: string;
  branchId?: string;
  cardId?: string;
  className?: string;
}

type PeriodDays = 7 | 30 | 90;

const panel = 'rounded-[14px] bg-charcoal border border-white/[0.08] p-5';

export const AnalyticsFeature: React.FC<AnalyticsFeatureProps> = ({
  tenantId,
  userRole = 'admin',
  branchId,
  cardId,
  className,
}) => {
  const [periodDays, setPeriodDays] = useState<PeriodDays>(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [timeseries, setTimeseries] = useState<AnalyticsTimeseriesResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<AnalyticsLeaderboardResponse | null>(null);

  const isAdmin = userRole === 'owner' || userRole === 'admin';

  // The basic page is views, saves and leads per person. Trends, channels and rates are the advanced feature.
  const features = useFeatures();
  const advanced = features?.has('analytics_advanced') ?? false;

  const fetchData = useCallback(async () => {
    if (!features) return;
    setLoading(true);
    setError(null);
    try {
      const [sum, time, lead] = await Promise.all([
        apiClient.getAnalyticsSummary({
          tenantId,
          branchId,
          cardId,
          periodDays,
        }),
        advanced
          ? apiClient.getAnalyticsTimeseries({
              tenantId,
              branchId,
              cardId,
              periodDays,
            })
          : Promise.resolve(null),
        isAdmin
          ? apiClient.getAnalyticsLeaderboard({
              tenantId,
              branchId,
              periodDays,
              limit: 10,
            }).catch(() => null) // the totals still show if only the team table fails
          : Promise.resolve(null),
      ]);

      setSummary(sum);
      setTimeseries(time);
      setLeaderboard(lead);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load analytics metrics');
    } finally {
      setLoading(false);
    }
  }, [tenantId, branchId, cardId, periodDays, isAdmin, features, advanced]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Derived metrics
  const totalViews = summary?.totalViews ?? 0;
  const totalSaves = summary?.contactSaves ?? 0;
  const totalLeads = summary?.leadsGenerated ?? 0;

  const saveRate = totalViews > 0 ? ((totalSaves / totalViews) * 100).toFixed(1) : '0.0';
  const leadRate = totalViews > 0 ? ((totalLeads / totalViews) * 100).toFixed(1) : '0.0';

  const nothingYet = !loading && !error && totalViews + totalSaves + totalLeads === 0;

  // Timeseries transformation for TrendBars
  const trendPoints =
    timeseries?.points?.map((pt) => ({
      date: pt.date,
      primary: pt.views,
      secondary: pt.saves,
    })) ?? [];

  // Channel breakdown percentages
  const sources = {
    qr: summary?.sourceBreakdown?.qr ?? 0,
    nfc: summary?.sourceBreakdown?.nfc ?? 0,
    direct: summary?.sourceBreakdown?.direct ?? 0,
    social: summary?.sourceBreakdown?.social ?? 0,
  };
  const totalSourceEvents = Math.max(
    1,
    sources.qr + sources.nfc + sources.direct + sources.social
  );

  return (
    <div className={cn('space-y-6', className)} data-testid="analytics-feature">
      {/* Header with period toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <PageHeader
          title="Analytics & Insights"
          subtitle={`How many people opened your cards, saved the contact and sent their details in the last ${periodDays} days.`}
        />

        <div className="flex items-center gap-2 bg-charcoal border border-white/10 rounded-[10px] p-1">
          {([7, 30, 90] as PeriodDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setPeriodDays(d)}
              className={cn(
                'min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                periodDays === d
                  ? 'bg-bridge-orange text-charcoal shadow-sm'
                  : 'text-warm-paper/70 hover:text-warm-paper hover:bg-white/5'
              )}
            >
              {d} Days
            </button>
          ))}
          <button
            type="button"
            onClick={fetchData}
            aria-label="Refresh analytics data"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-warm-paper/60 hover:text-warm-paper"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error ? (
        // No tiles under a failed load: zeros would read as real numbers.
        <div role="alert" className="p-4 rounded-[12px] bg-error/15 border border-error/30 text-error flex items-center justify-between gap-3">
          <span>Could not load. Try again.</span>
          <Button variant="secondary" onClick={fetchData}>
            Retry
          </Button>
        </div>
      ) : nothingYet ? (
        <div className={cn(panel, 'text-center py-10')}>
          <p className="text-sm font-bold text-warm-paper">No data for this period yet</p>
          <p className="text-xs text-warm-paper/60 mt-1">Numbers appear here after someone opens a card.</p>
        </div>
      ) : (
        <>

      {/* Primary KPI Tiles */}
      <div className={cn('grid grid-cols-1 sm:grid-cols-3 gap-4', advanced && 'lg:grid-cols-5')}>
        {/* Card Views */}
        <div className={panel}>
          <div className="flex items-center justify-between text-warm-paper/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Card Views</span>
            <Eye className="w-4 h-4 text-brand-orange" aria-hidden="true" />
          </div>
          {loading ? (
            <Skeleton width="60%" height={32} />
          ) : (
            <div className="text-2xl font-bold text-warm-paper">{totalViews.toLocaleString('en-IN')}</div>
          )}
          <p className="text-xs text-warm-paper/50 mt-1">Total public card visits</p>
        </div>

        {/* Contact Saves */}
        <div className={panel}>
          <div className="flex items-center justify-between text-warm-paper/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">vCard Saves</span>
            <Download className="w-4 h-4 text-[#8FD7AE]" aria-hidden="true" />
          </div>
          {loading ? (
            <Skeleton width="60%" height={32} />
          ) : (
            <div className="text-2xl font-bold text-warm-paper">{totalSaves.toLocaleString('en-IN')}</div>
          )}
          <p className="text-xs text-warm-paper/50 mt-1">Saved to visitor contacts</p>
        </div>

        {/* Leads Captured */}
        <div className={panel}>
          <div className="flex items-center justify-between text-warm-paper/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Leads Captured</span>
            <Share2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
          </div>
          {loading ? (
            <Skeleton width="60%" height={32} />
          ) : (
            <div className="text-2xl font-bold text-warm-paper">{totalLeads.toLocaleString('en-IN')}</div>
          )}
          <p className="text-xs text-warm-paper/50 mt-1">Share-back forms submitted</p>
        </div>

        {advanced && (
          <>
        {/* Save Rate */}
        <div className={panel}>
          <div className="flex items-center justify-between text-warm-paper/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Save Rate</span>
            <TrendingUp className="w-4 h-4 text-brand-orange" aria-hidden="true" />
          </div>
          {loading ? (
            <Skeleton width="60%" height={32} />
          ) : (
            <div className="text-2xl font-bold text-warm-paper">{saveRate}%</div>
          )}
          <p className="text-xs text-warm-paper/50 mt-1">Saves per 100 views</p>
        </div>

        {/* Lead Conversion Rate */}
        <div className={panel}>
          <div className="flex items-center justify-between text-warm-paper/60 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Lead Conv.</span>
            <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
          </div>
          {loading ? (
            <Skeleton width="60%" height={32} />
          ) : (
            <div className="text-2xl font-bold text-warm-paper">{leadRate}%</div>
          )}
          <p className="text-xs text-warm-paper/50 mt-1">Leads per 100 views</p>
        </div>
          </>
        )}
      </div>

      {/* Engagement Timeseries Chart & Channel Breakdown */}
      {advanced && (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Continuous Timeseries */}
        <div className={cn(panel, 'lg:col-span-2')}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-warm-paper">Daily Engagement Trend</h2>
              <p className="text-xs text-warm-paper/60">
                Orange bars represent card views; sand ticks represent contact saves.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="h-44 flex items-center justify-center">
              <Skeleton width="100%" height={160} />
            </div>
          ) : trendPoints.length > 0 ? (
            <TrendBars
              points={trendPoints}
              primaryLabel="Views"
              secondaryLabel="Saves"
              title={`Card views and saves per day over the last ${periodDays} days`}
            />
          ) : (
            <div className="h-44 flex items-center justify-center text-xs text-warm-paper/40">
              No engagement recorded during this period.
            </div>
          )}
        </div>

        {/* Traffic Sources & Channel Distribution */}
        <div className={panel}>
          <h2 className="text-sm font-bold text-warm-paper mb-1">Traffic Channels</h2>
          <p className="text-xs text-warm-paper/60 mb-4">How visitors accessed your cards.</p>

          <div className="space-y-3">
            {/* QR Scan */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-warm-paper/80">
                  <QrCode className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                  QR Code Scans
                </span>
                <span className="font-semibold text-warm-paper">
                  {sources.qr} ({Math.round((sources.qr / totalSourceEvents) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-bridge-orange rounded-full transition-all duration-300"
                  style={{ width: `${(sources.qr / totalSourceEvents) * 100}%` }}
                />
              </div>
            </div>

            {/* NFC Tap */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-warm-paper/80">
                  <Radio className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  NFC Card Taps
                </span>
                <span className="font-semibold text-warm-paper">
                  {sources.nfc} ({Math.round((sources.nfc / totalSourceEvents) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 rounded-full transition-all duration-300"
                  style={{ width: `${(sources.nfc / totalSourceEvents) * 100}%` }}
                />
              </div>
            </div>

            {/* Social / WhatsApp */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-warm-paper/80">
                  <MessageCircle className="w-3.5 h-3.5 text-[#8FD7AE]" aria-hidden="true" />
                  WhatsApp / Social Sharing
                </span>
                <span className="font-semibold text-warm-paper">
                  {sources.social} ({Math.round((sources.social / totalSourceEvents) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#8FD7AE] rounded-full transition-all duration-300"
                  style={{ width: `${(sources.social / totalSourceEvents) * 100}%` }}
                />
              </div>
            </div>

            {/* Direct / Shortlinks */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="flex items-center gap-1.5 text-warm-paper/80">
                  <Globe className="w-3.5 h-3.5 text-sand" aria-hidden="true" />
                  Direct / Shortlinks
                </span>
                <span className="font-semibold text-warm-paper">
                  {sources.direct} ({Math.round((sources.direct / totalSourceEvents) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sand rounded-full transition-all duration-300"
                  style={{
                    width: `${(sources.direct / totalSourceEvents) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Leaderboard (Admins & Branch Managers) */}
      {isAdmin && (
        <div className={panel}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-warm-paper flex items-center gap-2">
                <Award className="w-4 h-4 text-brand-orange" aria-hidden="true" />
                {advanced ? 'Team Card Performance Leaderboard' : 'Results by person'}
              </h2>
              <p className="text-xs text-warm-paper/60">
                {advanced ? 'Top performing employees ranked by card engagement and lead capture.' : 'Views, saves and leads for each card.'}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton width="100%" height={36} />
              <Skeleton width="100%" height={36} />
              <Skeleton width="100%" height={36} />
            </div>
          ) : !leaderboard?.entries ? (
            <div className="text-center py-8 text-xs text-warm-paper/60">Could not load. Try again.</div>
          ) : leaderboard.entries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-warm-paper/80">
                <thead>
                  <tr className="border-b border-white/10 text-warm-paper/50 uppercase tracking-wider">
                    {advanced && <th scope="col" className="py-2.5 px-3">Rank</th>}
                    <th scope="col" className="py-2.5 px-3">Card Name</th>
                    <th scope="col" className="py-2.5 px-3">Branch</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Views</th>
                    <th scope="col" className="py-2.5 px-3 text-right">vCards</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Leads</th>
                    {advanced && <th scope="col" className="py-2.5 px-3 text-right">Save Rate</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {leaderboard.entries.map((entry, idx) => {
                    const rowSaveRate =
                      entry.views > 0 ? ((entry.saves / entry.views) * 100).toFixed(1) + '%' : '0.0%';
                    return (
                      <tr key={entry.cardId} className="hover:bg-white/[0.03] transition-colors">
                        {advanced && (
                          <td className="py-3 px-3 font-semibold text-warm-paper">
                            {idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`}
                          </td>
                        )}
                        <td className="py-3 px-3 font-bold text-warm-paper">{entry.personName}</td>
                        <td className="py-3 px-3 text-warm-paper/60">{entry.branchName || '—'}</td>
                        <td className="py-3 px-3 text-right font-medium">{entry.views.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-medium">{entry.saves.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-medium text-[#8FD7AE]">
                          {entry.leads.toLocaleString('en-IN')}
                        </td>
                        {advanced && <td className="py-3 px-3 text-right font-bold">{rowSaveRate}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-warm-paper/40">
              No team cards have recorded visits in this date range yet.
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};
