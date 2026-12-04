const {
    BadRequestError,
    ForbiddenError,
    NotFoundError,
} = require('../../shared/errors/AppError');

class UsersService {
    constructor(usersRepository) {
        this.usersRepository = usersRepository;
    }

    formatUnifiedProfile(row) {
        return {
            id: row.id,
            email: row.email,
            fullName: row.full_name,
            phone: row.phone,
            role: row.role,
            isStorefrontActive: row.is_storefront_active,
            canSell: row.can_sell,
            canBuy: row.can_buy,
            createdAt: row.created_at,
            storefront: row.storefront_id
                ? {
                    id: row.storefront_id,
                    shopName: row.shop_name,
                    description: row.storefront_description,
                    rating: Number(row.storefront_rating),
                }
                : null,
        };
    }

    async getMyProfile(userId) {
        const profile = await this.usersRepository.findUnifiedProfileById(userId);
        if (!profile) {
            throw new NotFoundError('Користувача не знайдено');
        }

        return this.formatUnifiedProfile(profile);
    }

    async updateMyProfile(userId, payload) {
        const client = await this.usersRepository.getTransactionClient();

        try {
            await client.query('BEGIN');

            const current = await this.usersRepository.findUnifiedProfileById(userId, client);
            if (!current) {
                throw new NotFoundError('Користувача не знайдено');
            }

            const hasStorefrontUpdates =
                payload.shopName !== undefined || payload.description !== undefined;

            if (hasStorefrontUpdates && !current.storefront_id) {
                throw new BadRequestError(
                    'Спочатку активуйте «Режим вітрини», щоб налаштувати дані магазину'
                );
            }

            if (payload.fullName !== undefined || payload.phone !== undefined) {
                await this.usersRepository.updateUserFields(client, userId, {
                    fullName: payload.fullName,
                    phone: payload.phone,
                });
            }

            if (hasStorefrontUpdates) {
                await this.usersRepository.updateStorefrontProfile(client, userId, {
                    shopName: payload.shopName,
                    description: payload.description,
                });
            }

            const updated = await this.usersRepository.findUnifiedProfileById(userId, client);
            await client.query('COMMIT');

            return this.formatUnifiedProfile(updated);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async toggleStorefrontMode(userId, { isStorefrontActive, shopName, description }) {
        const client = await this.usersRepository.getTransactionClient();

        try {
            await client.query('BEGIN');

            const current = await this.usersRepository.findUnifiedProfileById(userId, client);
            if (!current) {
                throw new NotFoundError('Користувача не знайдено');
            }

            if (current.is_banned) {
                throw new ForbiddenError('Ваш обліковий запис заблоковано адміністратором');
            }

            // Перевірка обмежень акаунту (F-12) перед активацією режиму продавця
            if (isStorefrontActive && !current.can_sell) {
                throw new ForbiddenError('Вам заборонено активувати «Режим вітрини» та продавати товари');
            }

            // Зберігаємо статус перемикача в єдиній сутності User
            await this.usersRepository.updateUserFields(client, userId, {
                isStorefrontActive,
            });

            if (isStorefrontActive) {
                if (!current.storefront_id) {
                    // Перша активація: створюємо запис у storefront_profiles (0..1 -> 1)
                    const resolvedShopName = shopName || `Майстерня ${current.full_name}`;
                    await this.usersRepository.createStorefrontProfile(client, {
                        userId,
                        shopName: resolvedShopName,
                        description: description ?? null,
                    });
                } else if (shopName !== undefined || description !== undefined) {
                    // Повторна активація з оновленням даних вітрини
                    await this.usersRepository.updateStorefrontProfile(client, userId, {
                        shopName,
                        description,
                    });
                }
            }

            const updated = await this.usersRepository.findUnifiedProfileById(userId, client);
            await client.query('COMMIT');

            return this.formatUnifiedProfile(updated);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async getPublicStorefront(userId) {
        const row = await this.usersRepository.findPublicStorefrontByUserId(userId);
        if (!row) {
            throw new NotFoundError('Активну вітрину користувача не знайдено');
        }

        return {
            userId: row.user_id,
            fullName: row.full_name,
            isStorefrontActive: row.is_storefront_active,
            createdAt: row.created_at,
            activeProductsCount: row.active_products_count,
            storefront: {
                id: row.storefront_id,
                shopName: row.shop_name,
                description: row.storefront_description,
                rating: Number(row.storefront_rating),
            },
        };
    }
}

module.exports = UsersService;