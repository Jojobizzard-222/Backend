import test from 'node:test';
import assert from 'node:assert/strict';
import type { Response } from 'express';

import { createCampaign } from '../components/v1/campaign/campaign.controller';
import AppDataSource from '../config/persistence/data-source';
import CampaignEntity from '../components/v1/campaign/campaign.entity';
import AuditLogEntity from '../components/v1/audit/auditLog.entity';
import WalletEntity from '../components/v1/wallet/wallet.entity';
import UserEntity from '../components/v1/user/user.entity';
import type { IRequest } from '../types/global';

process.env.CAIRO_MOCK = 'true';

const createMockResponse = () => {
    const response: Partial<Response> & {
        statusCode: number;
        jsonData: any;
    } = {
        statusCode: 200,
        jsonData: null,
        status(code: number) {
            this.statusCode = code;
            return this as Response;
        },
        json(data: any) {
            this.jsonData = data;
            return this as Response;
        },
    };
    return response;
};

const validBody = {
    campaign_ref: 'ABCDE',
    target_amount: '1000',
    donation_token: '0x123abc',
    title: 'My campaign',
};

const makeQueryBuilder = () => {
    const qb: any = {
        update() {
            return qb;
        },
        set() {
            return qb;
        },
        where() {
            return qb;
        },
        async execute() {
            return {};
        },
    };
    return qb;
};

const makeRequest = (overrides: Partial<IRequest> = {}): IRequest =>
    ({
        auth: { userId: 'user-1', walletAddress: '0xwallet' },
        body: validBody,
        ...overrides,
    }) as unknown as IRequest;

type RepoMap = {
    campaigns: any;
    audits: any;
    wallets: any;
    users: any;
};

const installRepos = (repos: RepoMap) => {
    const map = new Map<unknown, any>([
        [CampaignEntity, repos.campaigns],
        [AuditLogEntity, repos.audits],
        [WalletEntity, repos.wallets],
        [UserEntity, repos.users],
    ]);
    (AppDataSource as any).isInitialized = true;
    (AppDataSource as any).getRepository = (entity: unknown) => map.get(entity);
};

const defaultRepos = (): RepoMap => ({
    campaigns: {
        findOne: async () => null,
        create: (data: any) => data,
        save: async (entity: any) => ({
            ...entity,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
        createQueryBuilder: makeQueryBuilder,
    },
    audits: {
        create: (data: any) => data,
        save: async () => ({}),
    },
    wallets: {
        findOne: async () => ({ address: '0xwallet', balance: '10' }),
    },
    users: {
        createQueryBuilder: makeQueryBuilder,
    },
});

const withDataSource = async (fn: () => Promise<void>) => {
    const originalInitialized = (AppDataSource as any).isInitialized;
    const originalGetRepository = (AppDataSource as any).getRepository;
    try {
        await fn();
    } finally {
        (AppDataSource as any).isInitialized = originalInitialized;
        (AppDataSource as any).getRepository = originalGetRepository;
    }
};

test('createCampaign returns 401 when the user is not authenticated', async () => {
    await withDataSource(async () => {
        const res = createMockResponse();
        const req = makeRequest({ auth: undefined });

        await createCampaign(req, res as Response);

        assert.equal(res.statusCode, 401);
        assert.equal(res.jsonData.error.code, 'AUTH_REQUIRED');
    });
});

test('createCampaign returns 400 for an invalid body', async () => {
    await withDataSource(async () => {
        const res = createMockResponse();
        const req = makeRequest({ body: { campaign_ref: 'bad' } });

        await createCampaign(req, res as Response);

        assert.equal(res.statusCode, 400);
        assert.equal(res.jsonData.error.code, 'VALIDATION_ERROR');
        assert.ok(res.jsonData.error.details.issues);
    });
});

test('createCampaign returns 500 when the data source is not initialized', async () => {
    await withDataSource(async () => {
        const repos = defaultRepos();
        installRepos(repos);
        (AppDataSource as any).isInitialized = false;
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 500);
        assert.equal(res.jsonData.error.code, 'DB_NOT_READY');
    });
});

test('createCampaign creates a campaign and returns 201', async () => {
    await withDataSource(async () => {
        installRepos(defaultRepos());
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 201);
        assert.equal(res.jsonData.success, true);
        assert.equal(res.jsonData.data.campaign_ref, 'ABCDE');
        assert.equal(res.jsonData.data.campaign_id, 'mock_ABCDE');
        assert.equal(res.jsonData.data.title, 'My campaign');
        assert.equal(res.jsonData.data.created_at, '2026-01-01T00:00:00.000Z');
    });
});

test('createCampaign maps missing wallet address to 400', async () => {
    await withDataSource(async () => {
        installRepos(defaultRepos());
        const res = createMockResponse();
        const req = makeRequest();
        req.auth = { userId: 'user-1' };

        await createCampaign(req, res as Response);

        assert.equal(res.statusCode, 400);
        assert.equal(res.jsonData.error.code, 'MISSING_WALLET_ADDRESS');
    });
});

test('createCampaign maps missing wallet to WALLET_NOT_FOUND', async () => {
    await withDataSource(async () => {
        const repos = defaultRepos();
        repos.wallets.findOne = async () => null;
        installRepos(repos);
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 400);
        assert.equal(res.jsonData.error.code, 'WALLET_NOT_FOUND');
    });
});

test('createCampaign maps zero balance to INSUFFICIENT_BALANCE', async () => {
    await withDataSource(async () => {
        const repos = defaultRepos();
        repos.wallets.findOne = async () => ({ address: '0xwallet', balance: '0' });
        installRepos(repos);
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 400);
        assert.equal(res.jsonData.error.code, 'INSUFFICIENT_BALANCE');
    });
});

test('createCampaign maps duplicate campaign ref to 409', async () => {
    await withDataSource(async () => {
        const repos = defaultRepos();
        repos.campaigns.findOne = async () => ({
            campaignRef: 'ABCDE',
            transactionHash: '0xexisting',
        });
        installRepos(repos);
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 409);
        assert.equal(res.jsonData.error.code, 'DUPLICATE_CAMPAIGN_REF');
    });
});

test('createCampaign returns 500 with the error message for unexpected errors', async () => {
    await withDataSource(async () => {
        const repos = defaultRepos();
        repos.campaigns.save = async () => {
            const error = new Error('db is down');
            (error as any).code = 'ECONNRESET';
            throw error;
        };
        installRepos(repos);
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 500);
        assert.equal(res.jsonData.error.code, 'ECONNRESET');
        assert.equal(res.jsonData.error.message, 'db is down');
    });
});

test('createCampaign uses a generic message for non-Error failures', async () => {
    await withDataSource(async () => {
        const repos = defaultRepos();
        repos.wallets.findOne = async () => {
            throw 'unexpected';
        };
        installRepos(repos);
        const res = createMockResponse();

        await createCampaign(makeRequest(), res as Response);

        assert.equal(res.statusCode, 500);
        assert.equal(res.jsonData.error.code, 'INTERNAL_ERROR');
        assert.equal(res.jsonData.error.message, 'Internal server error');
    });
});
