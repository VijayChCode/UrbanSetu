import cron from 'node-cron';
import Listing from '../models/listing.model.js';
import Agent from '../models/agent.model.js';
import User from '../models/user.model.js';
import PromotionOrder from '../models/promotionOrder.model.js';
import Notification from '../models/notification.model.js';

/**
 * Periodically expires ended Property Promotions & Agent Subscriptions.
 */
export const expireCompletedPromotions = async () => {
  const now = new Date();
  let expiredListingsCount = 0;
  let expiredAgentsCount = 0;

  try {
    const expiredListings = await Listing.find({
      'promotion.isPromoted': true,
      'promotion.expiresAt': { $lte: now },
    }).select('_id name userRef promotion');

    if (expiredListings.length > 0) {
      const ids = expiredListings.map((l) => l._id);
      await Listing.updateMany(
        { _id: { $in: ids } },
        {
          $set: {
            'promotion.isPromoted': false,
            'promotion.tier': 'none',
            'promotion.boostWeight': 0,
            'promotion.badgeLabel': null,
          },
        }
      );

      await PromotionOrder.updateMany(
        {
          kind: 'listing_boost',
          status: 'completed',
          expiresAt: { $lte: now },
        },
        { $set: { status: 'expired' } }
      );

      await User.updateMany(
        {
          'promotionPlan.isActive': true,
          'promotionPlan.expiresAt': { $lte: now },
        },
        {
          $set: {
            'promotionPlan.isActive': false,
            'promotionPlan.tier': 'none',
            'promotionPlan.boostWeight': 0,
            'promotionPlan.badgeLabel': null,
          },
        }
      );

      const notifications = expiredListings
        .filter((l) => l.userRef)
        .map((l) => ({
          userId: l.userRef,
          type: 'platform_update',
          title: 'Property Promotion Ended',
          message: `Your promotion campaign for "${l.name}" reached ${l.promotion?.clicks || 0} clicks and ${l.promotion?.impressions || 0} impressions. Renew anytime from My Listings.`,
          listingId: l._id,
        }));
      if (notifications.length > 0) {
        await Notification.insertMany(notifications).catch(() => {});
      }
      expiredListingsCount = expiredListings.length;
    }

    const expiredAgents = await Agent.find({
      'subscription.tier': { $in: ['pro', 'elite'] },
      'subscription.expiresAt': { $lte: now },
    }).select('_id userId name subscription');

    if (expiredAgents.length > 0) {
      const agentIds = expiredAgents.map((a) => a._id);
      await Agent.updateMany(
        { _id: { $in: agentIds } },
        {
          $set: {
            'subscription.tier': 'free',
            'subscription.status': 'expired',
            'subscription.badgeLabel': 'Verified Agent',
            'subscription.priorityWeight': 0,
            'subscription.boostCreditsRemaining': 0,
          },
        }
      );

      await PromotionOrder.updateMany(
        {
          kind: 'agent_subscription',
          agentId: { $in: agentIds },
          status: 'completed',
          expiresAt: { $lte: now },
        },
        { $set: { status: 'expired' } }
      );

      const agentNotifs = expiredAgents.map((a) => ({
        userId: a.userId,
        type: 'platform_update',
        title: 'Agent Subscription Expired',
        message: 'Your Pro/Elite Agent subscription has ended and reverted to Starter Free. Renew from your Agent Dashboard to restore priority directory placement and boost credits.',
      }));
      if (agentNotifs.length > 0) {
        await Notification.insertMany(agentNotifs).catch(() => {});
      }
      expiredAgentsCount = expiredAgents.length;
    }
  } catch (err) {
    console.error('[PromotionExpiryScheduler] Error expiring promotions:', err.message);
  }

  return { expiredListingsCount, expiredAgentsCount };
};

export const startPromotionExpiryScheduler = () => {
  // Run hourly at minute 15
  cron.schedule('15 * * * *', async () => {
    const res = await expireCompletedPromotions();
    if (res.expiredListingsCount || res.expiredAgentsCount) {
      console.log(
        `[PromotionExpiryScheduler] Expired ${res.expiredListingsCount} listing boosts and ${res.expiredAgentsCount} agent subscriptions.`
      );
    }
  });

  // Also run once shortly after boot to catch anything missed during downtime
  setTimeout(() => {
    expireCompletedPromotions().catch(() => {});
  }, 15_000);
};
