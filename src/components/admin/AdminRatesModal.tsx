import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { DailyRates } from '../../types';

interface AdminRatesModalProps {
  rates: DailyRates;
  isOpen: boolean;
  onClose: () => void;
  onSave: (rates: DailyRates) => Promise<void>;
}

export const AdminRatesModal: React.FC<AdminRatesModalProps> = ({
  rates,
  isOpen,
  onClose,
  onSave,
}) => {
  const [gold24K, setGold24K] = useState(rates.gold24K_10g || 76850);
  const [gold22K, setGold22K] = useState(
    rates.gold22K_10g || Math.round((rates.gold24K_10g || 76850) * 0.916)
  );
  const [gold18K, setGold18K] = useState(
    rates.gold18K_10g || Math.round((rates.gold24K_10g || 76850) * 0.75)
  );
  const [silver1kg, setSilver1kg] = useState(rates.silver1kg || 94800);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handle24KChange = (val: number) => {
    setGold24K(val);
    setGold22K(Math.round(val * 0.916));
    setGold18K(Math.round(val * 0.75));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const updated: DailyRates = {
        gold24K_10g: Number(gold24K),
        gold22K_10g: Number(gold22K),
        gold18K_10g: Number(gold18K),
        silver1kg: Number(silver1kg),
        gold22K_1g: Math.round(Number(gold22K) / 10),
        silver1g: Math.round(Number(silver1kg) / 1000),
        lastUpdated:
          new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) +
          ' Updated',
        source: 'manual',
      };
      await onSave(updated);
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error saving rates');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white text-slate-900 w-full max-w-lg rounded-xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Update Daily Gold &amp; Silver Rates</h3>
            <p className="text-xs text-slate-300">Updates the live ticker bar on the website</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              24K Pure Gold (per 10g) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">₹</span>
              <input
                type="number"
                required
                value={gold24K}
                onChange={(e) => handle24KChange(Number(e.target.value))}
                className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500 font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                22K Hallmark Gold (per 10g)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">₹</span>
                <input
                  type="number"
                  required
                  value={gold22K}
                  onChange={(e) => setGold22K(Number(e.target.value))}
                  className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Per 1g: ₹{Math.round(gold22K / 10)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                18K Gold (per 10g)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">₹</span>
                <input
                  type="number"
                  required
                  value={gold18K}
                  onChange={(e) => setGold18K(Number(e.target.value))}
                  className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
                />
              </div>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Per 1g: ₹{Math.round(gold18K / 10)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Pure Silver (per 1kg) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">₹</span>
              <input
                type="number"
                required
                value={silver1kg}
                onChange={(e) => setSilver1kg(Number(e.target.value))}
                className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
              />
            </div>
            <span className="text-[11px] text-slate-500 mt-0.5 block">
              Per 1g: ₹{Math.round(silver1kg / 1000)}
            </span>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Save Rates'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
