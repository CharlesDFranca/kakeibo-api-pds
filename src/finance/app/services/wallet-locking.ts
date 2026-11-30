import { Wallet } from '@/finance/domain/entities/wallet.entity';
import { IWalletRepository } from '@/finance/domain/repositories/wallet-repository.interface';
import { WalletNotFoundError } from '../errors/wallet-not-found.error';

export class WalletLocker {
    static async lock(
        walletRepository: IWalletRepository,
        userId: string,
        walletIds: string[],
    ): Promise<Wallet[]> {
        const wallets = new Map<string, Wallet>();

        for (const walletId of [...new Set(walletIds)].sort()) {
            const wallet = await walletRepository.findUserWalletById(
                userId,
                walletId,
                { forUpdate: true },
            );

            if (!wallet) throw new WalletNotFoundError();

            wallets.set(walletId, wallet);
        }

        return walletIds.map((walletId) => {
            const wallet = wallets.get(walletId);

            if (!wallet) throw new WalletNotFoundError();

            return wallet;
        });
    }

    static async lockPair(
        walletRepository: IWalletRepository,
        userId: string,
        firstWalletId: string,
        secondWalletId: string,
    ): Promise<[Wallet, Wallet]> {
        const [first, second] = await WalletLocker.lock(
            walletRepository,
            userId,
            [firstWalletId, secondWalletId],
        );

        if (!first || !second) throw new WalletNotFoundError();

        return [first, second];
    }
}
