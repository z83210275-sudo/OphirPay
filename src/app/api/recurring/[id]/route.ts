import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { scheduledPayments } from '@/lib/schema';
import { eq, and } from 'drizzle-orm';
import { getSession } from '@/lib/auth';

const editSchema = z.object({
  amount: z.string().optional().refine(
    (val) =>!val || (!isNaN(Number(val)) && Number(val) > 0),
    { message: 'Amount must be a positive number' }
  ),
  scheduledAt: z.string().optional().refine(
    (val) =>!val || new Date(val).getTime() > Date.now(),
    { message: 'Scheduled date must be in the future' }
  ),
  memo: z.string().max(200).optional(),
});

type RouteParams = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: RouteParams) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const payment = await db.query.scheduledPayments.findFirst({
    where: and(
      eq(scheduledPayments.id, params.id),
      eq(scheduledPayments.userId, session.userId)
    ),
  });

  if (!payment) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(payment);
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = editSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    if (Object.keys(parsed.data).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    const existing = await db.query.scheduledPayments.findFirst({
      where: and(
        eq(scheduledPayments.id, params.id),
        eq(scheduledPayments.userId, session.userId)
      ),
    });

    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (existing.status === 'executed') {
      return NextResponse.json({ error: 'Cannot edit an executed payment' }, { status: 409 });
    }
    if (existing.status === 'cancelled') {
      return NextResponse.json({ error: 'Cannot edit a cancelled payment' }, { status: 409 });
    }

    const [updated] = await db
     .update(scheduledPayments)
     .set({
       ...parsed.data,
        status: 'scheduled',
        editedAt: new Date(),
        updatedAt: new Date(),
      })
     .where(eq(scheduledPayments.id, params.id))
     .returning();

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await db.query.scheduledPayments.findFirst({
    where: and(
      eq(scheduledPayments.id, params.id),
      eq(scheduledPayments.userId, session.userId)
    ),
  });

  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  if (existing.status === 'executed') {
    return NextResponse.json({ error: 'Cannot cancel an executed payment' }, { status: 409 });
  }
  if (existing.status === 'cancelled') {
    return NextResponse.json({ error: 'Payment already cancelled' }, { status: 409 });
  }

  const [cancelled] = await db
   .update(scheduledPayments)
   .set({
      status: 'cancelled',
      cancelledAt: new Date(),
      updatedAt: new Date(),
    })
   .where(eq(scheduledPayments.id, params.id))
   .returning();

  return NextResponse.json(cancelled);
}
