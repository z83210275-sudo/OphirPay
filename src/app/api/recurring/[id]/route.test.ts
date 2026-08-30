import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PATCH, DELETE } from './route';

vi.mock('@/lib/auth', () => ({ getSession: vi.fn(() => Promise.resolve({ userId: 'user_1' })) }));
vi.mock('@/lib/db', () => ({
  db: {
    query: { scheduledPayments: { findFirst: vi.fn() } },
    update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn(() => ({ returning: vi.fn(() => Promise.resolve([{ id: '1', status: 'cancelled' }])) })) })) })),
  },
}));

describe('Issue #173 - Cancel or edit scheduled payment', () => {
  beforeEach(() => vi.clearAllMocks());

  it('PATCH should return 409 for executed payment', async () => {
    const { db } = await import('@/lib/db');
    // @ts-ignore
    db.query.scheduledPayments.findFirst.mockResolvedValue({ id: '1', status: 'executed', userId: 'user_1' });

    const req = new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ amount: '10' }) });
    // @ts-ignore
    const res = await PATCH(req, { params: { id: '1' } });
    expect(res.status).toBe(409);
  });

  it('DELETE should cancel scheduled payment', async () => {
    const { db } = await import('@/lib/db');
    // @ts-ignore
    db.query.scheduledPayments.findFirst.mockResolvedValue({ id: '1', status: 'scheduled', userId: 'user_1' });

    const req = new Request('http://localhost', { method: 'DELETE' });
    // @ts-ignore
    const res = await DELETE(req, { params: { id: '1' } });
    expect(res.status).toBe(200);
  });
});
