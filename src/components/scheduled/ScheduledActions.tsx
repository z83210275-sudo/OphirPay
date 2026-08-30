'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ScheduledPayment = {
  id: string;
  amount: string;
  scheduledAt: string;
  status: 'scheduled' | 'cancelled' | 'executed';
};

export function ScheduledActions({
  payment,
  onUpdate,
}: {
  payment: ScheduledPayment;
  onUpdate: () => void;
}) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [amount, setAmount] = useState(payment.amount);
  const [scheduledAt, setScheduledAt] = useState(
    new Date(payment.scheduledAt).toISOString().slice(0, 16)
  );
  const [isLoading, setIsLoading] = useState(false);

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this scheduled payment?')) return;

    setIsLoading(true);
    try {
      const res = await fetch(`/api/recurring/${payment.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to cancel');
      }
      onUpdate();
    } catch (err) {
      alert(err instanceof Error? err.message : 'Failed to cancel');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/recurring/${payment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount,
          scheduledAt: new Date(scheduledAt).toISOString(),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(JSON.stringify(data.error) || 'Failed to edit');
      }
      setIsEditOpen(false);
      onUpdate();
    } catch (err) {
      alert(err instanceof Error? err.message : 'Failed to edit');
    } finally {
      setIsLoading(false);
    }
  };

  if (payment.status!== 'scheduled') {
    return (
      <span className="inline-flex rounded-full px-2 py-1 text-xs font-medium capitalize border">
        {payment.status}
      </span>
    );
  }

  return (
    <>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setIsEditOpen(true)} disabled={isLoading}>
          Edit
        </Button>
        <Button variant="destructive" size="sm" onClick={handleCancel} disabled={isLoading}>
          Cancel
        </Button>
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Scheduled Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                step="0.0000001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Scheduled Date</Label>
              <Input
                id="date"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Close</Button>
            <Button onClick={handleEdit} disabled={isLoading}>
              {isLoading? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
