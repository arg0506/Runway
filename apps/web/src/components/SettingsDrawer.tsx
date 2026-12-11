'use client';

import { useEffect, useState } from 'react';
import { Bell, LogOut, Trash2, X } from 'lucide-react';
import type { PolicyConfig } from '@runway/engine';
import { runwayApi } from '../lib/api.ts';
import { isWebPushSupported, subscribeBrowserPush } from '../lib/push.ts';
import type { AuthSession } from '../lib/types.ts';

export function SettingsDrawer({
  open,
  session,
  policy,
  webhookUrl,
  onSavePolicy,
  onSaveWebhook,
  onDisconnect,
  onDeletedAccount,
  onClose,
}: {
  open: boolean;
  session: AuthSession;
  policy: PolicyConfig;
  webhookUrl: string | null;
  onSavePolicy: (next: PolicyConfig) => Promise<void>;
  onSaveWebhook: (url: string | null) => Promise<void>;
  onDisconnect: () => void;
  onDeletedAccount: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<PolicyConfig>(policy);
  const [webhookInput, setWebhookInput] = useState<string>(webhookUrl ?? '');
  const [webhookMsg, setWebhookMsg] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(policy);
  }, [policy, open]);

  useEffect(() => {
    setWebhookInput(webhookUrl ?? '');
  }, [webhookUrl, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isWatch = session.mode === 'watch';
  const isSample = session.mode === 'sample';
  const isOwner = session.mode === 'owner';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isWatch) return;
    setSaving(true);
    try {
      await onSavePolicy(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleEnablePush = async () => {
    setPushStatus(null);
    if (!isOwner) {
      setPushStatus('Web Push requires an Owner SIWS wallet session.');
      return;
    }
    try {
      const { public_key } = await runwayApi.getVapidPublicKey();
      const sub = await subscribeBrowserPush(public_key);
      await runwayApi.registerPushSubscription(session, sub);
      setPushStatus('Web Push notifications enabled for this browser.');
    } catch (err) {
      setPushStatus(err instanceof Error ? err.message : 'Unable to enable Web Push');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete all stored obligations, policy, alerts, and push subscriptions?')) {
      return;
    }
    if (session.mode !== 'sample') {
      await runwayApi.deleteAccount(session);
    }
    onDeletedAccount();
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <h2 style={{ margin: 0 }}>Policy & Settings</h2>
          <button className="btn sm" onClick={onClose} aria-label="Close Settings">
            <X size={16} />
          </button>
        </div>

        {isWatch && (
          <div className="banner watch">
            <span>Watch-only mode: Connect the owner wallet via SIWS to edit policy, push alerts, webhooks, or delete account data.</span>
          </div>
        )}

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="grid-2">
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                Min Market runway (months)
              </div>
              <input
                className="input"
                type="number"
                step="0.5"
                min="0.5"
                disabled={isWatch}
                value={draft.minMarketRunwayMonths}
                onChange={(e) => setDraft({ ...draft, minMarketRunwayMonths: Number(e.target.value) })}
              />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                Payroll lookahead (days)
              </div>
              <input
                className="input"
                type="number"
                min="1"
                disabled={isWatch}
                value={draft.payrollLookaheadDays}
                onChange={(e) => setDraft({ ...draft, payrollLookaheadDays: Number(e.target.value) })}
              />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                Max volatile exposure (%)
              </div>
              <input
                className="input"
                type="number"
                min="0"
                max="100"
                disabled={isWatch}
                value={draft.maxVolatileExposurePct}
                onChange={(e) => setDraft({ ...draft, maxVolatileExposurePct: Number(e.target.value) })}
              />
            </label>
            <label>
              <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                Max swap slippage (bps)
              </div>
              <input
                className="input"
                type="number"
                min="1"
                disabled={isWatch}
                value={draft.maxSwapSlippageBps}
                onChange={(e) => setDraft({ ...draft, maxSwapSlippageBps: Number(e.target.value) })}
              />
            </label>
          </div>

          <button className="btn primary" type="submit" disabled={saving || isWatch}>
            {isWatch ? 'Owner wallet required' : saving ? 'Saving…' : 'Save policy'}
          </button>
        </form>

        <div className="card">
          <div className="between">
            <div>
              <strong>Browser Push Alerts (VAPID)</strong>
              <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                {isWebPushSupported()
                  ? 'Receive critical payroll & depeg alerts directly in your browser.'
                  : 'Web Push unavailable here; in-app alerts remain active.'}
              </div>
            </div>
            <button className="btn sm" onClick={handleEnablePush} disabled={!isWebPushSupported() || !isOwner}>
              <Bell size={14} /> Enable
            </button>
          </div>
          {pushStatus && (
            <div className="muted" style={{ marginTop: 8, fontSize: '0.84rem' }}>
              {pushStatus}
            </div>
          )}
        </div>

        <div className="card">
          <strong>Webhook Alert Fallback (HTTPS)</strong>
          <div className="muted" style={{ fontSize: '0.82rem', margin: '4px 0 8px' }}>
            Optional endpoint for browsers without Web Push (e.g., non-PWA iOS Safari).
          </div>
          <div className="row">
            <input
              className="input mono"
              value={webhookInput}
              onChange={(e) => setWebhookInput(e.target.value)}
              placeholder="https://hooks.example.com/runway"
              disabled={!isOwner}
              style={{ flex: 1 }}
            />
            <button
              className="btn sm"
              disabled={!isOwner}
              onClick={async () => {
                setWebhookMsg(null);
                try {
                  await onSaveWebhook(webhookInput.trim() || null);
                  setWebhookMsg(webhookInput.trim() ? 'Webhook saved.' : 'Webhook cleared.');
                } catch (err) {
                  setWebhookMsg(err instanceof Error ? err.message : 'Invalid webhook URL');
                }
              }}
            >
              Save
            </button>
          </div>
          {webhookMsg && (
            <div className="muted" style={{ marginTop: 6, fontSize: '0.82rem' }}>
              {webhookMsg}
            </div>
          )}
        </div>

        <div className="honesty-box">
          <strong>Privacy & Attribution</strong>
          <div style={{ marginTop: 6 }}>
            Runway Treasury is non-custodial and stores only your public address, policy, obligations,
            alerts, and revocable push subscriptions. Market data is provided by{' '}
            <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">
              CoinGecko
            </a>
            .
          </div>
        </div>

        <div className="between">
          <button className="btn" onClick={onDisconnect}>
            <LogOut size={15} /> Disconnect
          </button>
          <button className="btn danger" onClick={handleDelete} disabled={isWatch}>
            <Trash2 size={15} /> {isSample ? 'Reset sample' : 'Delete my data'}
          </button>
        </div>
      </div>
    </div>
  );
}
