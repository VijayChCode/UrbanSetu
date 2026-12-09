import cron from 'node-cron';
import User from '../models/user.model.js';
import { sendAnnualTermsUpdateEmail, sendQuarterlyTermsUpdateEmail } from '../utils/emailService.js';
import { buildAnnualCycle, buildQuarterlyCycle } from '../utils/policyConsent.js';

let isAnnualBatchRunning = false;
let isQuarterlyBatchRunning = false;

export const getQuarterInfo = (date = new Date()) => {
    const month = date.getMonth(); // 0-11
    const year = date.getFullYear();
    const quarterNumber = Math.floor(month / 3) + 1;
    const quarterLabel = `Q${quarterNumber}`;
    return {
        year,
        quarterNumber,
        quarterLabel,
        quarterKey: `${year}-${quarterLabel}`
    };
};

/**
 * Sends Annual Terms & Conditions update emails in batches to active users
 * who have not yet received the notice for the specified year.
 */
export const sendAnnualTermsUpdateBatch = async (year = new Date().getFullYear(), limit = 100, io = null) => {
    if (isAnnualBatchRunning) {
        console.log(`[TermsUpdate] Annual batch already in progress for ${year}, skipping overlapping run.`);
        return { skipped: true };
    }

    isAnnualBatchRunning = true;
    try {
        const users = await User.find({
            status: 'active',
            email: { $exists: true, $ne: null },
            annualTermsSent: { $ne: year }
        })
            .select('email username role annualTermsSent')
            .limit(limit);

        if (users.length === 0) {
            console.log(`[TermsUpdate] Annual ${year}: no pending users.`);
            return { processed: 0, successCount: 0, failCount: 0 };
        }

        console.log(`[TermsUpdate] Sending Annual Terms update (${year}) to ${users.length} users...`);

        let successCount = 0;
        let failCount = 0;

        for (const user of users) {
            try {
                const result = await sendAnnualTermsUpdateEmail(user.email, user.username, year, user.role);
                if (result.success) {
                    await User.updateOne(
                        { _id: user._id },
                        { $addToSet: { annualTermsSent: year } }
                    );
                    if (io) {
                        const cycle = buildAnnualCycle(year);
                        io.to(user._id.toString()).emit('policyUpdateRequired', {
                            version: cycle?.version || `annual-${year}`,
                            type: 'annual'
                        });
                    }
                    successCount++;
                    await new Promise((resolve) => setTimeout(resolve, 500));
                } else {
                    failCount++;
                    console.error(`[TermsUpdate] Annual send failed for ${user.email}:`, result.error);
                }
            } catch (err) {
                failCount++;
                console.error(`[TermsUpdate] Annual error for ${user.email}:`, err);
            }
        }

        console.log(`[TermsUpdate] Annual ${year} batch complete. Success: ${successCount}, Failed: ${failCount}`);
        return { processed: users.length, successCount, failCount };
    } catch (error) {
        console.error('[TermsUpdate] Annual batch error:', error);
        return { processed: 0, successCount: 0, failCount: 0, error: error.message };
    } finally {
        isAnnualBatchRunning = false;
    }
};

/**
 * Sends Quarterly Terms & Conditions update emails in batches to active users
 * who have not yet received the notice for the given quarterKey (e.g. '2026-Q1').
 */
export const sendQuarterlyTermsUpdateBatch = async (
    { quarterNumber, quarterLabel, quarterKey, year } = getQuarterInfo(),
    limit = 100,
    io = null
) => {
    if (isQuarterlyBatchRunning) {
        console.log(`[TermsUpdate] Quarterly batch already in progress for ${quarterKey}, skipping overlapping run.`);
        return { skipped: true };
    }

    isQuarterlyBatchRunning = true;
    try {
        const users = await User.find({
            status: 'active',
            email: { $exists: true, $ne: null },
            quarterlyTermsSent: { $ne: quarterKey }
        })
            .select('email username role quarterlyTermsSent')
            .limit(limit);

        if (users.length === 0) {
            console.log(`[TermsUpdate] Quarterly ${quarterKey}: no pending users.`);
            return { processed: 0, successCount: 0, failCount: 0 };
        }

        console.log(`[TermsUpdate] Sending Quarterly Terms update (${quarterKey}) to ${users.length} users...`);

        let successCount = 0;
        let failCount = 0;

        for (const user of users) {
            try {
                const result = await sendQuarterlyTermsUpdateEmail(user.email, user.username, quarterLabel, year, user.role);
                if (result.success) {
                    await User.updateOne(
                        { _id: user._id },
                        { $addToSet: { quarterlyTermsSent: quarterKey } }
                    );
                    if (io) {
                        const parsedQ = quarterNumber || parseInt(String(quarterLabel || '').replace('Q', ''), 10);
                        const cycle = buildQuarterlyCycle(year, parsedQ);
                        io.to(user._id.toString()).emit('policyUpdateRequired', {
                            version: cycle?.version || `quarterly-${quarterKey}`,
                            type: 'quarterly'
                        });
                    }
                    successCount++;
                    await new Promise((resolve) => setTimeout(resolve, 500));
                } else {
                    failCount++;
                    console.error(`[TermsUpdate] Quarterly send failed for ${user.email}:`, result.error);
                }
            } catch (err) {
                failCount++;
                console.error(`[TermsUpdate] Quarterly error for ${user.email}:`, err);
            }
        }

        console.log(`[TermsUpdate] Quarterly ${quarterKey} batch complete. Success: ${successCount}, Failed: ${failCount}`);
        return { processed: users.length, successCount, failCount };
    } catch (error) {
        console.error('[TermsUpdate] Quarterly batch error:', error);
        return { processed: 0, successCount: 0, failCount: 0, error: error.message };
    } finally {
        isQuarterlyBatchRunning = false;
    }
};

/**
 * Initializes automated Annual (December 15-17) and Quarterly (Jan/Apr/Jul/Oct 5-7)
 * Terms & Conditions update schedulers.
 */
export const initializeTermsUpdateScheduler = (getIo = null) => {
    // Annual Terms & Conditions update: runs hourly across 3 days in December (Dec 15, 16, 17)
    // Multi-day hourly batching + per-user annualTermsSent tracking guarantees full coverage without duplicates.
    cron.schedule(
        '15 * 15-17 12 *',
        async () => {
            const currentYear = new Date().getFullYear();
            await sendAnnualTermsUpdateBatch(currentYear, 100, typeof getIo === 'function' ? getIo() : null);
        },
        {
            scheduled: true,
            timezone: 'Asia/Kolkata'
        }
    );

    // Quarterly Terms & Conditions update: runs hourly across 3 days at each quarter start (Jan 5-7, Apr 5-7, Jul 5-7, Oct 5-7)
    cron.schedule(
        '30 * 5-7 1,4,7,10 *',
        async () => {
            const quarterInfo = getQuarterInfo(new Date());
            await sendQuarterlyTermsUpdateBatch(quarterInfo, 100, typeof getIo === 'function' ? getIo() : null);
        },
        {
            scheduled: true,
            timezone: 'Asia/Kolkata'
        }
    );

    console.log('✅ Annual (Dec 15-17) & Quarterly (Jan/Apr/Jul/Oct 5-7) Terms Update Schedulers initialized');
};
