import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, Pencil, Trash2, Check, AlertCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  addressInputSchema,
  INDIAN_STATES_AND_UTS,
  type AddressInput,
  type AddressRecord,
} from '../../schemas/commerce.schema';
import {
  deleteCustomerAddress,
  listCustomerAddresses,
  saveCustomerAddress,
  setDefaultCustomerAddress,
} from '../../services/customerFirestoreService';

interface AddressBookPanelProps {
  selectable?: boolean;
  selectedAddressId?: string | null;
  onSelectAddress?: (address: AddressRecord) => void;
  onAddressesLoaded?: (addresses: AddressRecord[]) => void;
}

const EMPTY_FORM: AddressInput = {
  label: 'Home',
  recipientName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  landmark: '',
  city: '',
  state: 'Maharashtra',
  pincode: '',
  countryCode: 'IN',
  isDefault: false,
};

export function AddressBookPanel({
  selectable = false,
  selectedAddressId = null,
  onSelectAddress,
  onAddressesLoaded,
}: AddressBookPanelProps) {
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<AddressInput>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listCustomerAddresses();
      setAddresses(list);
      onAddressesLoaded?.(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your saved addresses right now.',
      );
    } finally {
      setLoading(false);
    }
  }, [onAddressesLoaded]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormState({ ...EMPTY_FORM, isDefault: addresses.length === 0 });
    setFieldErrors({});
    setNotice(null);
    setShowForm(true);
  };

  const openEditForm = (addr: AddressRecord) => {
    setEditingId(addr.id);
    setFormState({
      label: addr.label,
      recipientName: addr.recipientName,
      phone: addr.phone,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2,
      landmark: addr.landmark,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      countryCode: 'IN',
      isDefault: addr.isDefault,
    });
    setFieldErrors({});
    setNotice(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setFieldErrors({});

    const parsed = addressInputSchema.safeParse(formState);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setBusy(true);
    try {
      const updated = await saveCustomerAddress(parsed.data, editingId ?? undefined);
      setAddresses(updated);
      onAddressesLoaded?.(updated);
      if (selectable && onSelectAddress) {
        const match =
          updated.find((a) => a.id === editingId) ??
          updated.find((a) => a.isDefault) ??
          updated[0];
        if (match) onSelectAddress(match);
      }
      setShowForm(false);
      setEditingId(null);
      setNotice(editingId ? 'Address updated.' : 'Address saved to your address book.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await setDefaultCustomerAddress(addressId);
      setAddresses(updated);
      onAddressesLoaded?.(updated);
      setNotice('Default shipping address updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update default address.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (addressId: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteCustomerAddress(addressId);
      setAddresses(updated);
      onAddressesLoaded?.(updated);
      setNotice('Address removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete address.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#172B3A]">
            {selectable ? 'Select Delivery Address' : 'Indian Address Book'}
          </h2>
          <p className="mt-1 text-xs text-[#5B6066]">
            Saved delivery addresses across India (6-digit PIN code &amp; 10-digit Indian mobile number).
          </p>
        </div>
        {!showForm && (
          <Button variant="outline" size="sm" onClick={openCreateForm} disabled={busy}>
            <Plus className="h-3.5 w-3.5" />
            Add Address
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 border border-[#D4B3B0] bg-[#FDF8F7] p-3.5 text-xs text-[#7A2E2A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {notice && (
        <div className="border border-[#C5D5CB] bg-[#F4F8F5] px-4 py-3 text-xs text-[#263D32]">
          {notice}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          noValidate
          className="space-y-4 border border-[#E2DDD3] bg-[#F6F4EF] p-5 sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-[#E2DDD3] pb-3">
            <h3 className="text-sm font-semibold text-[#172B3A]">
              {editingId ? 'Edit Saved Address' : 'New Indian Shipping Address'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="text-xs text-[#5B6066] underline underline-offset-4 hover:text-[#172B3A]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="addr-label" className="block text-xs font-medium text-[#172B3A]">
                Address Label *
              </label>
              <Input
                id="addr-label"
                value={formState.label}
                onChange={(e) => setFormState((s) => ({ ...s, label: e.target.value }))}
                placeholder="Home, Office, Studio"
                className="mt-1"
              />
              {fieldErrors.label && <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.label}</p>}
            </div>

            <div>
              <label htmlFor="addr-recipient" className="block text-xs font-medium text-[#172B3A]">
                Recipient Full Name *
              </label>
              <Input
                id="addr-recipient"
                value={formState.recipientName}
                onChange={(e) => setFormState((s) => ({ ...s, recipientName: e.target.value }))}
                placeholder="Full name"
                className="mt-1"
              />
              {fieldErrors.recipientName && (
                <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.recipientName}</p>
              )}
            </div>

            <div>
              <label htmlFor="addr-phone" className="block text-xs font-medium text-[#172B3A]">
                Indian Mobile Number (+91) *
              </label>
              <Input
                id="addr-phone"
                type="tel"
                inputMode="numeric"
                value={formState.phone}
                onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
                placeholder="10-digit mobile starting with 6–9"
                className="mt-1 font-mono-tabular"
              />
              {fieldErrors.phone && <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.phone}</p>}
            </div>

            <div>
              <label htmlFor="addr-pincode" className="block text-xs font-medium text-[#172B3A]">
                6-Digit PIN Code *
              </label>
              <Input
                id="addr-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={formState.pincode}
                onChange={(e) => setFormState((s) => ({ ...s, pincode: e.target.value.replace(/\D/g, '') }))}
                placeholder="e.g., 400001"
                className="mt-1 font-mono-tabular"
              />
              {fieldErrors.pincode && (
                <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.pincode}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="addr-line1" className="block text-xs font-medium text-[#172B3A]">
                Flat, House No., Building, Street *
              </label>
              <Input
                id="addr-line1"
                value={formState.addressLine1}
                onChange={(e) => setFormState((s) => ({ ...s, addressLine1: e.target.value }))}
                placeholder="Street address"
                className="mt-1"
              />
              {fieldErrors.addressLine1 && (
                <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.addressLine1}</p>
              )}
            </div>

            <div>
              <label htmlFor="addr-line2" className="block text-xs font-medium text-[#172B3A]">
                Area / Locality (Optional)
              </label>
              <Input
                id="addr-line2"
                value={formState.addressLine2}
                onChange={(e) => setFormState((s) => ({ ...s, addressLine2: e.target.value }))}
                placeholder="Colony, sector, road"
                className="mt-1"
              />
            </div>

            <div>
              <label htmlFor="addr-landmark" className="block text-xs font-medium text-[#172B3A]">
                Landmark (Optional)
              </label>
              <Input
                id="addr-landmark"
                value={formState.landmark}
                onChange={(e) => setFormState((s) => ({ ...s, landmark: e.target.value }))}
                placeholder="Near park, metro station, etc."
                className="mt-1"
              />
            </div>

            <div>
              <label htmlFor="addr-city" className="block text-xs font-medium text-[#172B3A]">
                City / Town *
              </label>
              <Input
                id="addr-city"
                value={formState.city}
                onChange={(e) => setFormState((s) => ({ ...s, city: e.target.value }))}
                placeholder="e.g., Mumbai, Bengaluru, Jaipur"
                className="mt-1"
              />
              {fieldErrors.city && <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.city}</p>}
            </div>

            <div>
              <label htmlFor="addr-state" className="block text-xs font-medium text-[#172B3A]">
                State / Union Territory *
              </label>
              <select
                id="addr-state"
                value={formState.state}
                onChange={(e) => setFormState((s) => ({ ...s, state: e.target.value }))}
                className="mt-1 flex min-h-[44px] w-full rounded-[2px] border border-[#CCC4B6] bg-white px-3.5 py-2.5 text-sm text-[#202326] focus:border-[#172B3A] focus-visible:outline-2 focus-visible:outline-[#172B3A]"
              >
                {INDIAN_STATES_AND_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {fieldErrors.state && <p className="mt-1 text-xs text-[#7A2E2A]">{fieldErrors.state}</p>}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-[#172B3A]">
            <input
              type="checkbox"
              checked={formState.isDefault}
              onChange={(e) => setFormState((s) => ({ ...s, isDefault: e.target.checked }))}
              className="h-4 w-4 accent-[#172B3A]"
            />
            <span>Set as my default shipping address</span>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button type="submit" variant="primary" size="md" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Update Address' : 'Save Address'}
            </Button>
            <Button
              type="button"
              variant="subtle"
              size="md"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              disabled={busy}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="border border-[#E2DDD3] bg-white p-6 text-sm text-[#5B6066]">
          Loading saved addresses…
        </div>
      ) : addresses.length === 0 ? (
        <div className="border border-[#E2DDD3] bg-white p-8 text-center">
          <MapPin className="mx-auto h-6 w-6 text-[#B89563]" />
          <p className="mt-3 text-sm font-medium text-[#172B3A]">No saved Indian addresses yet</p>
          <p className="mt-1 text-xs text-[#5B6066]">
            Add a delivery address to prepare your checkout quote quickly.
          </p>
          {!showForm && (
            <Button variant="primary" size="sm" className="mt-5" onClick={openCreateForm}>
              <Plus className="h-3.5 w-3.5" />
              Add Your First Address
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {addresses.map((addr) => {
            const isSelected = selectable && selectedAddressId === addr.id;
            return (
              <div
                key={addr.id}
                className={`flex flex-col justify-between border p-5 transition-colors ${
                  isSelected
                    ? 'border-[#172B3A] bg-[#FAF8F4]'
                    : 'border-[#E2DDD3] bg-white'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold tracking-[0.12em] uppercase text-[#172B3A]">
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="border border-[#B89563] px-1.5 py-0.5 text-[10px] font-medium tracking-wider uppercase text-[#8A6A3B]">
                          Default
                        </span>
                      )}
                    </div>
                    {selectable && onSelectAddress && (
                      <button
                        type="button"
                        onClick={() => onSelectAddress(addr)}
                        className={`inline-flex items-center gap-1 border px-2.5 py-1 text-xs font-medium ${
                          isSelected
                            ? 'border-[#172B3A] bg-[#172B3A] text-white'
                            : 'border-[#CCC4B6] text-[#172B3A] hover:border-[#172B3A]'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                        {isSelected ? 'Selected' : 'Deliver Here'}
                      </button>
                    )}
                  </div>

                  <p className="mt-3 text-sm font-medium text-[#172B3A]">{addr.recipientName}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5B6066]">
                    {addr.addressLine1}
                    {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                    {addr.landmark ? ` (${addr.landmark})` : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5B6066]">
                    {addr.city}, {addr.state} —{' '}
                    <span className="font-mono-tabular font-medium text-[#172B3A]">
                      {addr.pincode}
                    </span>
                    , India
                  </p>
                  <p className="mt-1.5 font-mono-tabular text-xs text-[#5B6066]">
                    +91 {addr.phone}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#E2DDD3] pt-3 text-xs">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSetDefault(addr.id)}
                      className="font-medium text-[#263D32] underline underline-offset-4 hover:text-[#172B3A] disabled:opacity-50"
                    >
                      Set as Default
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEditForm(addr)}
                    className="inline-flex items-center gap-1 text-[#5B6066] hover:text-[#172B3A] disabled:opacity-50"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(addr.id)}
                    className="inline-flex items-center gap-1 text-[#7A2E2A] hover:underline disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
