/**
 * Fills in name, quality, class and icon for items that ingestion stored as bare ids.
 * Pages through due items (no name, never looked up or last tried over a week ago),
 * 4 at a time. Item-specific errors are skipped for a week; Blizzard-wide errors end the run.
 */
import {Injectable, Logger} from '@nestjs/common';
import {BlizzardClient} from '../../blizzard/blizzard.client';
import {BlizzardApiError} from '../../blizzard/blizzard.errors';
import {PrismaService} from '../../prisma/prisma.service';

export const METADATA_BATCH_SIZE = 200;
export const METADATA_CONCURRENCY = 4;
export const METADATA_RECHECK_AFTER_MS = 7 * 24 * 60 * 60_000;

export interface ItemMetadataResult {
    checked: number;
    filled: number;
    notFound: number;
    failed: number;
    durationMs: number;
}

type Outcome = 'filled' | 'notFound' | 'failed';

@Injectable()
export class ItemMetadataService {
    private readonly logger = new Logger(ItemMetadataService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly blizzard: BlizzardClient,
    ) {
    }

    async fillMissingMetadata(): Promise<ItemMetadataResult> {
        const startedAt = performance.now();
        const result = {checked: 0, filled: 0, notFound: 0, failed: 0};
        const recheckBefore = new Date(Date.now() - METADATA_RECHECK_AFTER_MS);

        let ids = await this.findDueItems(0, recheckBefore);
        while (ids.length > 0) {
            await forEachConcurrently(ids, METADATA_CONCURRENCY, async (id) => {
                result[await this.fillItem(id)]++;
                result.checked++;
            });
            this.logger.log(
                `Item metadata: ${result.checked} checked so far (${result.filled} filled, ` +
                `${result.notFound} not found, ${result.failed} failed)`,
            );
            ids = await this.findDueItems(ids[ids.length - 1], recheckBefore);
        }

        const durationMs = Math.round(performance.now() - startedAt);
        if (result.checked > 0) {
            this.logger.log(
                `Item metadata run done in ${(durationMs / 1000).toFixed(1)}s: ${result.checked} checked, ` +
                `${result.filled} filled, ${result.notFound} not found, ${result.failed} failed`,
            );
        }
        return {...result, durationMs};
    }

    private async findDueItems(afterId: number, recheckBefore: Date): Promise<number[]> {
        const items = await this.prisma.item.findMany({
            where: {
                id: {gt: afterId},
                name: null,
                OR: [
                    {metadataCheckedAt: null},
                    {metadataCheckedAt: {lt: recheckBefore}},
                ],
            },
            orderBy: {id: 'asc'},
            take: METADATA_BATCH_SIZE,
            select: {id: true},
        });
        return items.map((item) => item.id);
    }

    private async fillItem(id: number): Promise<Outcome> {
        return this.lookupAndStore(id).catch((error) => this.skipItem(id, error));
    }

    private async lookupAndStore(id: number): Promise<Outcome> {
        const details = await this.blizzard.fetchItem(id);
        if (!details) {
            await this.markChecked(id);
            return 'notFound';
        }
        const icon = await this.blizzard.fetchItemIcon(details.mediaId);
        await this.prisma.item.update({
            where: {id},
            data: {
                name: details.name,
                quality: details.quality,
                classId: details.classId,
                className: details.className,
                subclassId: details.subclassId,
                subclassName: details.subclassName,
                level: details.level,
                icon,
                metadataCheckedAt: new Date(),
            },
        });
        return 'filled';
    }

    private async skipItem(id: number, error: unknown): Promise<Outcome> {
        if (!isItemSpecificError(error)) throw error;
        this.logger.warn(
            `Item ${id}: ${(error as Error).message}; retrying in a week`,
        );
        await this.markChecked(id);
        return 'failed';
    }

    private async markChecked(id: number): Promise<void> {
        await this.prisma.item.update({
            where: {id},
            data: {metadataCheckedAt: new Date()},
        });
    }
}

function isItemSpecificError(error: unknown): boolean {
    if (!(error instanceof BlizzardApiError)) return false;
    const {status} = error;
    return (
        status === undefined ||
        (status >= 400 && status < 500 && status !== 408 && status !== 429)
    );
}

async function forEachConcurrently<T>(
    values: readonly T[],
    concurrency: number,
    task: (value: T) => Promise<void>,
): Promise<void> {
    let next = 0;
    let failure: { error: unknown } | undefined;
    const worker = async () => {
        while (!failure && next < values.length) {
            const value = values[next++];
            try {
                await task(value);
            } catch (error) {
                failure ??= {error};
            }
        }
    };
    await Promise.all(
        Array.from({length: Math.min(concurrency, values.length)}, worker),
    );
    if (failure) throw failure.error;
}
