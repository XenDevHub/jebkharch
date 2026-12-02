import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { COIN_CONSTANTS } from '@jebkharch/shared';
import { TransactionSource, TransactionType, TransactionStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ReferralService {
  private readonly logger = new Logger(ReferralService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getMyCode(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { referralCode: true, referredBy: true },
    });
    if (!user) throw new NotFoundException('User not found.');

    const [totalReferrals, totalReward] = await Promise.all([
      this.prisma.referral.count({ where: { referrerId: userId, rewardGiven: true } }),
      this.prisma.walletTransaction.aggregate({
        where: { userId, source: TransactionSource.REFERRAL_BONUS },
        _sum: { amount: true },
      }),
    ]);

    return {
      code: user.referralCode,
      shareLink: `https://jaibkharch.com/?ref=${user.referralCode}`,
      totalReferrals,
      totalRewardEarned: totalReward._sum.amount || 0,
      bonusPerReferral: COIN_CONSTANTS.REFERRAL_BONUS,
      alreadyReferred: Boolean(user.referredBy),
    };
  }

  async applyReferralCode(userId: string, referralCode: string, deviceId?: string) {
    const cleanCode = referralCode?.trim().toUpperCase();
    if (!cleanCode) {
      throw new BadRequestException('Please enter a valid referral code.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, coins: true, referredBy: true },
    });
    if (!user) throw new NotFoundException('User not found.');

    // Check user hasn't already been referred
    if (user.referredBy) {
      throw new BadRequestException('You have already used a referral code.');
    }

    const referrer = await this.prisma.user.findFirst({
      where: { referralCode: cleanCode },
      select: { id: true, coins: true },
    });
    if (!referrer) throw new BadRequestException('Invalid referral code.');
    if (referrer.id === userId) throw new BadRequestException('You cannot use your own referral code.');

    // Device fraud check
    if (deviceId) {
      const deviceAlreadyReferred = await this.prisma.referral.findFirst({ where: { deviceId } });
      if (deviceAlreadyReferred) {
        this.logger.warn(`Referral fraud attempt: device ${deviceId} already claimed reward`);
        throw new BadRequestException('This device has already claimed a referral reward.');
      }
    }

    const bonus = COIN_CONSTANTS.REFERRAL_BONUS;

    await this.prisma.$transaction(async (tx) => {
      // 1. Create referral record
      await tx.referral.create({
        data: {
          id: uuidv4(),
          referrerId: referrer.id,
          referredUserId: userId,
          rewardGiven: true,
          deviceId,
        },
      });

      // 2. Link referredBy and credit bonus to user
      await tx.user.update({
        where: { id: userId },
        data: {
          referredBy: referrer.id,
          coins: { increment: bonus },
        },
      });

      await tx.walletTransaction.create({
        data: {
          id: uuidv4(),
          userId,
          type: TransactionType.CREDIT,
          amount: bonus,
          source: TransactionSource.REFERRAL_BONUS,
          status: TransactionStatus.COMPLETED,
          balanceBefore: user.coins,
          balanceAfter: user.coins + bonus,
          description: "Referral bonus — you used a friend's code!",
        },
      });

      // 3. Credit bonus to referrer
      await tx.user.update({
        where: { id: referrer.id },
        data: { coins: { increment: bonus } },
      });

      await tx.walletTransaction.create({
        data: {
          id: uuidv4(),
          userId: referrer.id,
          type: TransactionType.CREDIT,
          amount: bonus,
          source: TransactionSource.REFERRAL_BONUS,
          status: TransactionStatus.COMPLETED,
          balanceBefore: referrer.coins,
          balanceAfter: referrer.coins + bonus,
          description: `Referral bonus — your friend ${user.name || 'a player'} joined!`,
        },
      });
    });

    return {
      message: `Referral code applied! You both received ${bonus} bonus coins!`,
      bonusCoins: bonus,
      referrerId: referrer.id,
    };
  }
}
