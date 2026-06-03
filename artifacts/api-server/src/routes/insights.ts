import { Router, type IRouter } from "express";
import { db, eventsTable, sessionsTable, anomaliesTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/insights", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const today = from;
  const now = new Date();

  const [sessionStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      converted: sql<number>`count(*) filter (where is_converted = true)::int`,
      avgDwell: sql<number>`coalesce(avg(dwell_ms), 0)::int`,
      returning: sql<number>`count(*) filter (where is_reentry = true)::int`,
    })
    .from(sessionsTable)
    .where(sql`store_id = ${storeId} AND is_staff = false AND session_start >= ${today}`);

  const [queueStats] = await db
    .select({
      joins: sql<number>`count(*) filter (where event_type = 'BILLING_QUEUE_JOIN')::int`,
      abandons: sql<number>`count(*) filter (where event_type = 'BILLING_QUEUE_ABANDON')::int`,
    })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND timestamp >= ${today}`);

  const zoneStats = await db
    .select({
      zoneId: eventsTable.zoneId,
      visitors: sql<number>`count(distinct visitor_id)::int`,
      avgDwell: sql<number>`coalesce(avg(dwell_ms), 0)::int`,
    })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND zone_id IS NOT NULL AND is_staff = false AND timestamp >= ${today}`)
    .groupBy(eventsTable.zoneId)
    .orderBy(sql`count(distinct visitor_id) DESC`);

  const [activeAnomalies] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(anomaliesTable)
    .where(sql`store_id = ${storeId} AND resolved_at IS NULL`);

  const total = sessionStats?.total ?? 0;
  const converted = sessionStats?.converted ?? 0;
  const convRate = total > 0 ? converted / total : 0;
  const avgDwell = sessionStats?.avgDwell ?? 0;
  const joins = queueStats?.joins ?? 0;
  const abandons = queueStats?.abandons ?? 0;
  const abandonRate = joins > 0 ? abandons / joins : 0;

  const insights = [];
  const recommendations = [];

  // Insight 1: Conversion rate
  if (total > 0) {
    insights.push({
      id: "conversion-rate",
      type: "conversion",
      title: convRate > 0.15 ? "Strong Conversion Performance" : "Low Conversion Rate Detected",
      description: convRate > 0.15
        ? `Store is converting ${(convRate * 100).toFixed(1)}% of visitors — above industry benchmark.`
        : `Only ${(convRate * 100).toFixed(1)}% of visitors are converting. ${total - converted} customers left without purchasing.`,
      priority: convRate < 0.1 ? "high" : convRate < 0.15 ? "medium" : "low",
      metric_value: convRate * 100,
      metric_label: "Conversion Rate %",
      trend: convRate > 0.15 ? "up" : "down",
    });
  }

  // Insight 2: Queue health
  if (joins > 0 && abandonRate > 0.2) {
    insights.push({
      id: "queue-abandonment",
      type: "queue",
      title: "High Queue Abandonment",
      description: `${(abandonRate * 100).toFixed(0)}% of customers are abandoning the billing queue. This is causing direct revenue loss.`,
      priority: abandonRate > 0.4 ? "high" : "medium",
      metric_value: abandonRate * 100,
      metric_label: "Abandonment Rate %",
      trend: "up",
    });

    recommendations.push({
      id: "open-counter",
      title: "Open Additional Billing Counter",
      description: "High abandonment rate indicates billing congestion. Opening a second counter during peak hours could recover lost conversions.",
      impact: "high",
      effort: "low",
      category: "operations",
    });
  }

  // Insight 3: Dwell time
  if (avgDwell > 0) {
    const dwellMin = avgDwell / 60000;
    insights.push({
      id: "dwell-time",
      type: "engagement",
      title: dwellMin > 5 ? "Good Customer Engagement" : "Low Dwell Time",
      description: `Average visitor dwell time is ${dwellMin.toFixed(1)} minutes. ${dwellMin < 3 ? "Customers may not be finding products easily." : "Visitors are spending quality time exploring the store."}`,
      priority: dwellMin < 2 ? "high" : "low",
      metric_value: dwellMin,
      metric_label: "Avg Dwell (minutes)",
      trend: dwellMin > 5 ? "up" : "neutral",
    });
  }

  // Insight 4: Top zones
  const topZone = zoneStats[0];
  if (topZone?.zoneId) {
    insights.push({
      id: "top-zone",
      type: "zone",
      title: `Highest Traffic Zone: ${formatZoneName(topZone.zoneId)}`,
      description: `${formatZoneName(topZone.zoneId)} attracted ${topZone.visitors} unique visitors today. Consider product positioning and staffing in this area.`,
      priority: "low",
      metric_value: topZone.visitors,
      metric_label: "Zone Visitors",
      trend: "up",
    });
  }

  // Insight 5: Active anomalies
  if ((activeAnomalies?.count ?? 0) > 0) {
    insights.push({
      id: "active-anomalies",
      type: "alert",
      title: `${activeAnomalies!.count} Active Alert${activeAnomalies!.count > 1 ? 's' : ''}`,
      description: `There are ${activeAnomalies!.count} unresolved operational alerts requiring attention.`,
      priority: "high",
      metric_value: activeAnomalies!.count,
      metric_label: "Active Alerts",
      trend: "up",
    });
  }

  // Returning visitors insight
  const returningPct = total > 0 ? ((sessionStats?.returning ?? 0) / total) * 100 : 0;
  if (returningPct > 0) {
    insights.push({
      id: "returning-visitors",
      type: "loyalty",
      title: "Visitor Loyalty Signal",
      description: `${returningPct.toFixed(0)}% of today's visitors are returning customers, indicating strong brand loyalty.`,
      priority: "low",
      metric_value: returningPct,
      metric_label: "Returning Visitors %",
      trend: returningPct > 20 ? "up" : "neutral",
    });
  }

  // Add general recommendations
  recommendations.push({
    id: "zone-optimization",
    title: "Optimize High-Traffic Zone Layout",
    description: `Position best-selling products in ${topZone?.zoneId ? formatZoneName(topZone.zoneId) : "high-traffic zones"} to capitalize on existing footfall patterns.`,
    impact: "medium",
    effort: "medium",
    category: "merchandising",
  });

  if (convRate < 0.15) {
    recommendations.push({
      id: "staff-engagement",
      title: "Increase Staff Engagement on Floor",
      description: "Low conversion rate suggests customers need more guidance. Deploy staff to engage visitors in browsing zones.",
      impact: "high",
      effort: "low",
      category: "staffing",
    });
  }

  recommendations.push({
    id: "peak-staffing",
    title: "Review Peak Hour Staffing",
    description: "Analyze the hourly traffic timeline to ensure adequate staffing during peak visitor windows.",
    impact: "medium",
    effort: "low",
    category: "operations",
  });

  const healthScore = Math.min(100, Math.round(
    (convRate * 100 * 0.4) +
    (Math.max(0, 1 - abandonRate) * 100 * 0.3) +
    (Math.min(avgDwell / 300000, 1) * 100 * 0.2) +
    (Math.max(0, 1 - (activeAnomalies?.count ?? 0) / 5) * 100 * 0.1)
  ));

  const summaryParts = [];
  if (total > 0) summaryParts.push(`${total} visitors today`);
  if (convRate > 0) summaryParts.push(`${(convRate * 100).toFixed(1)}% conversion`);
  if (joins > 0) summaryParts.push(`${joins} billing queue joins`);
  if ((activeAnomalies?.count ?? 0) > 0) summaryParts.push(`${activeAnomalies!.count} active alert${activeAnomalies!.count > 1 ? 's' : ''}`);

  const executiveSummary = summaryParts.length > 0
    ? `Store ${storeId} | ${summaryParts.join(' | ')}. Health score: ${healthScore}/100. ${insights.find(i => i.priority === 'high')?.title || 'Operations nominal.'}`
    : `No visitor data available for ${storeId} today. Ensure the detection pipeline has processed recent footage.`;

  res.json({
    store_id: storeId,
    insights,
    recommendations,
    executive_summary: executiveSummary,
    store_health_score: healthScore,
    generated_at: now.toISOString(),
  });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatZoneName(zoneId: string): string {
  return zoneId
    .replace(/^(PURPLLE_[A-Z]+_\d+_)?/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

export default router;
