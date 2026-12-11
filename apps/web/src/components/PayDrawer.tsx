'use client';

import { useEffect, useState } from 'react';
import {
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Send, X } from 'lucide-react';
import { runwayApi } from '../lib/api.ts';
import { isValidSolanaAddress } from '../lib/base58.ts';
import type { AuthSession } from '../lib/types.ts';
import { AssetLogo } from './AssetLogo.tsx';

const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const USDC_MINT_PK = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');

function findAssociatedTokenAddress(owner: PublicKey, mint: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [owner.toBytes(), TOKEN_PROGRAM_ID.toBytes(), mint.toBytes()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  )[0];
}

function buildCreateAtaInstruction(
  payer: PublicKey,
  ata: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    programId: ASSOCIATED_TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: ata, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: new Uint8Array(0) as never,
  });
}

function buildSplTransferCheckedInstruction(
  sourceAta: PublicKey,
  mint: PublicKey,
  destAta: PublicKey,
  owner: PublicKey,
  amountBaseUnits: bigint,
  decimals: number,
): TransactionInstruction {
  const buf = new Uint8Array(10);
  buf[0] = 12; // SPL Token TransferChecked instruction index
  const view = new DataView(buf.buffer);
  view.setBigUint64(1, amountBaseUnits, true);
  buf[9] = decimals;

  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: sourceAta, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: destAta, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data: buf as never,
  });
}

export function PayDrawer({
  open,
  session,
  spendableNowUsd,
  largePaymentThresholdUsd,
  solPriceUsd,
  onClose,
  onCompleted,
}: {
  open: boolean;
  session: AuthSession;
  spendableNowUsd: number;
  largePaymentThresholdUsd: number;
  solPriceUsd?: number | null;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const [recipient, setRecipient] = useState('');
  const [asset, setAsset] = useState<'USDC' | 'SOL'>('USDC');
  const [amount, setAmount] = useState('');
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [stateLabel, setStateLabel] = useState<string>('DRAFT');
  const [ataNote, setAtaNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const numericAmount = Number(amount || 0);
  const effectiveSolPrice = solPriceUsd && Number.isFinite(solPriceUsd) && solPriceUsd > 0 ? solPriceUsd : 150;
  const needsLargeConfirm =
    asset === 'USDC' ? numericAmount > largePaymentThresholdUsd : numericAmount * effectiveSolPrice > largePaymentThresholdUsd;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAtaNote(null);

    if (session.mode !== 'owner') {
      setError('Connect the owner wallet to act.');
      return;
    }
    if (!isValidSolanaAddress(recipient.trim())) {
      setError('Enter a valid 32-byte Solana base58 address.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (needsLargeConfirm && !confirmLarge) {
      setError(`Confirm large payment over $${largePaymentThresholdUsd.toLocaleString()} before sending.`);
      return;
    }

    setBusy(true);
    let actionId: string | null = null;
    try {
      setStateLabel('DRAFT');
      const draft = await runwayApi.createPaymentDraft(session, {
        recipient: recipient.trim(),
        asset,
        amount: numericAmount,
        idempotency_key: crypto.randomUUID(),
      });
      actionId = draft.payment.id;

      const built = await runwayApi.buildPayment(session, actionId, confirmLarge);
      const ownerPk = publicKey ?? new PublicKey(session.address);
      const recipientPk = new PublicKey(recipient.trim());
      const tx = new Transaction();

      if (asset === 'SOL') {
        tx.add(
          SystemProgram.transfer({
            fromPubkey: ownerPk,
            toPubkey: recipientPk,
            lamports: Math.round(numericAmount * 1_000_000_000),
          }),
        );
      } else {
        const senderAta = findAssociatedTokenAddress(ownerPk, USDC_MINT_PK);
        const recipientAta = findAssociatedTokenAddress(recipientPk, USDC_MINT_PK);
        const destInfo = await connection.getAccountInfo(recipientAta);
        if (!destInfo) {
          setAtaNote(
            `Recipient has no USDC token account; creating ATA (+${built.transfer.estimated_ata_creation_sol} SOL rent).`,
          );
          tx.add(buildCreateAtaInstruction(ownerPk, recipientAta, recipientPk, USDC_MINT_PK));
        }
        const baseUnits = BigInt(Math.round(numericAmount * 1_000_000));
        tx.add(
          buildSplTransferCheckedInstruction(
            senderAta,
            USDC_MINT_PK,
            recipientAta,
            ownerPk,
            baseUnits,
            6,
          ),
        );
      }

      setStateLabel('AWAITING_WALLET');
      const signature = await sendTransaction(tx, connection);
      setStateLabel('SUBMITTED');
      const reported = await runwayApi.reportAction(session, actionId, { signature });
      setStateLabel(reported.status);
      onCompleted();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment failed';
      setError(msg);
      if (actionId && msg.toLowerCase().includes('reject')) {
        setStateLabel('REJECTED');
        await runwayApi.reportAction(session, actionId, { rejected: true }).catch(() => undefined);
      } else {
        setStateLabel('FAILED');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              Simple Payout · Guarded by spendable_now
            </div>
            <h2 style={{ margin: '4px 0 0' }}>Pay Contributor / Vendor</h2>
          </div>
          <button className="btn sm" onClick={onClose} aria-label="Close Pay drawer">
            <X size={16} />
          </button>
        </div>

        <div className="honesty-box">
          Spendable now (after 30-day float reserve):{' '}
          <strong className="mono">${spendableNowUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
          <div className="muted" style={{ marginTop: 4 }}>
            State: <span className="mono">{stateLabel}</span> (never shown as paid before on-chain confirmation)
          </div>
        </div>

        {ataNote && (
          <div className="banner sample">
            <span>{ataNote}</span>
          </div>
        )}

        <form onSubmit={handlePay} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label>
            <div className="muted" style={{ fontSize: '0.85rem', marginBottom: 6 }}>
              Recipient Solana address
            </div>
            <input
              className="input mono"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Paste base58 address"
            />
          </label>

          <div className="grid-2">
            <div>
              <div className="muted" style={{ fontSize: '0.85rem', marginBottom: 6 }}>
                Asset
              </div>
              <div className="row" role="group" aria-label="Asset">
                {(['USDC', 'SOL'] as const).map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    aria-pressed={asset === sym}
                    className={`rw-asset-choice ${asset === sym ? 'active' : ''}`}
                    onClick={() => setAsset(sym)}
                  >
                    <AssetLogo symbol={sym} size={18} />
                    <span>{sym}</span>
                  </button>
                ))}
              </div>
            </div>
            <label>
              <div className="muted" style={{ fontSize: '0.85rem', marginBottom: 6 }}>
                Amount
              </div>
              <input
                className="input mono"
                type="number"
                step="any"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </label>
          </div>

          {needsLargeConfirm && (
            <label className="row card" style={{ padding: 12, borderColor: 'rgba(245,158,11,0.5)' }}>
              <input
                type="checkbox"
                checked={confirmLarge}
                onChange={(e) => setConfirmLarge(e.target.checked)}
              />
              <span style={{ fontSize: '0.86rem' }}>
                Confirm large payment above ${largePaymentThresholdUsd.toLocaleString()} threshold.
              </span>
            </label>
          )}

          {error && (
            <div className="card" style={{ borderColor: '#fecaca', background: '#fef2f2', color: '#b91c1c' }}>
              {error}
            </div>
          )}

          <button className="btn primary" type="submit" disabled={session.mode !== 'owner' || busy}>
            <Send size={15} />
            {session.mode !== 'owner' ? 'Connect the owner wallet to act' : busy ? 'Sending…' : 'Review in wallet'}
          </button>
        </form>
      </div>
    </div>
  );
}
