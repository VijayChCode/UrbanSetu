import buffer from 'buffer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

// Node 26+ compatibility shim for transitive buffer-equal-constant-time dependency (jwa/jsonwebtoken)
if (!buffer.SlowBuffer) {
  buffer.SlowBuffer = buffer.Buffer;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load api/.env BEFORE dynamically importing emailService (transporter reads env at import time)
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(name);
const getArgValue = (prefix) => {
  const match = args.find((a) => a.startsWith(`${prefix}=`));
  return match ? match.slice(prefix.length + 1).trim() : null;
};

const year = parseInt(getArgValue('--year') || String(new Date().getFullYear()), 10);
const limit = parseInt(getArgValue('--limit') || '500', 10);
const singleEmail = getArgValue('--email');
const dryRun = hasFlag('--dry-run');
const forceResend = hasFlag('--force');

if (!Number.isFinite(year) || year < 2000 || year > 2100) {
  console.error('Invalid --year value.');
  process.exit(1);
}

if (!process.env.MONGO) {
  console.error('Missing MONGO connection string in api/.env.');
  process.exit(1);
}

const [{ default: User }, { sendYearInReviewEmail }, { getOrCreateYearInReviewToken }] =
  await Promise.all([
    import('../models/user.model.js'),
    import('../utils/emailService.js'),
    import('../utils/yearInReviewToken.js'),
  ]);

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO);
    console.log(`Connected to MongoDB. Mode: ${dryRun ? 'DRY RUN' : 'LIVE SEND'} | Year: ${year} | Force: ${forceResend}`);

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const query = {
      status: 'active',
      createdAt: { $lte: oneDayAgo },
    };

    if (singleEmail) {
      query.email = singleEmail.toLowerCase();
    } else if (!forceResend) {
      query.yearInReviewSent = { $ne: year };
    }

    const [alreadySentCount, activeEligibleCount, users] = await Promise.all([
      User.countDocuments({ yearInReviewSent: year }),
      User.countDocuments({ status: 'active', createdAt: { $lte: oneDayAgo } }),
      User.find(query)
        .select('email username role yearInReviewSent yearInReviewTokens')
        .limit(limit),
    ]);

    console.log(
      `Stats: alreadySent(${year})=${alreadySentCount}, activeEligible=${activeEligibleCount}, matchedThisRun=${users.length}`
    );

    if (users.length === 0) {
      console.log('No matching users to process.');
      return;
    }

    if (dryRun) {
      console.log('Preview (first 10 recipients):');
      for (const u of users.slice(0, 10)) {
        const existingToken =
          u.yearInReviewTokens instanceof Map
            ? u.yearInReviewTokens.get(String(year))
            : u.yearInReviewTokens?.[String(year)];
        console.log(
          `  - ${u.email} (role=${u.role || 'user'}, alreadySent=${(u.yearInReviewSent || []).includes(year)}, hasToken=${Boolean(existingToken)})`
        );
      }
      console.log('Dry run complete. No emails were sent and no DB records were modified.');
      return;
    }

    let successCount = 0;
    let failCount = 0;

    for (const user of users) {
      try {
        const reviewToken = await getOrCreateYearInReviewToken(user._id, year);
        const result = await sendYearInReviewEmail(
          user.email,
          user.username,
          year,
          user.role,
          reviewToken
        );

        if (result?.success) {
          await User.findByIdAndUpdate(user._id, {
            $addToSet: { yearInReviewSent: year },
          });
          successCount++;
          console.log(`[OK] Sent to ${user.email} (${user.role || 'user'})`);
          await new Promise((resolve) => setTimeout(resolve, 400));
        } else {
          failCount++;
          console.error(`[FAIL] ${user.email}:`, result?.error || 'Unknown error');
        }
      } catch (err) {
        failCount++;
        console.error(`[ERROR] ${user.email}:`, err?.message || err);
      }
    }

    console.log(`Done. Year=${year} | Success=${successCount} | Failed=${failCount}`);
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
};

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
