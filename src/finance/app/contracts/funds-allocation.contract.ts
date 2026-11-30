export interface IFundsAllocationSource {
    isWalletAllocated(userId: string, walletId: string): Promise<boolean>;

    isTransactionAllocated(
        userId: string,
        transactionId: string,
    ): Promise<boolean>;
}

export interface IFundsAllocationRegistry extends IFundsAllocationSource {
    register(source: IFundsAllocationSource): void;
}
