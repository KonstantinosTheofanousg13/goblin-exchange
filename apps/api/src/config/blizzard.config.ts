import {ConfigType, registerAs} from '@nestjs/config';
import {envSchema} from './env.schema';

/** Typed Blizzard settings (like Spring @ConfigurationProperties). Inject with @Inject(blizzardConfig.KEY). */
export const blizzardConfig = registerAs('blizzard', () => {
    const env = envSchema.parse(process.env);
    return {
        clientId: env.BLIZZARD_CLIENT_ID,
        clientSecret: env.BLIZZARD_CLIENT_SECRET,
        region: env.BLIZZARD_REGION,
        oauthTokenUrl: 'https://oauth.battle.net/token',
        apiBaseUrl: `https://${env.BLIZZARD_REGION}.api.blizzard.com`,
        locale: 'en_GB',
        commoditiesTimeoutMs: env.BLIZZARD_COMMODITIES_TIMEOUT_MS,
        itemTimeoutMs: env.BLIZZARD_ITEM_TIMEOUT_MS,
    };
});

export type BlizzardConfig = ConfigType<typeof blizzardConfig>;
