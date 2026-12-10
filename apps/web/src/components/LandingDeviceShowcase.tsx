'use client';

const SHOWCASE_SCREENSHOTS = [
  {
    src: '/screenshots/overview-top.png',
    alt: 'Runway Overview showing $23,000.00 treasury balance, 90-day projection, Day +17 shortfall, and 18.2 days stable runway',
  },
  {
    src: '/screenshots/fix-swap.png',
    alt: 'Sized Corrective Swap drawer converting 61.67 SOL ($9,250) to USDC and improving stable runway from 18.2 to 39.3 days',
  },
  {
    src: '/screenshots/runway-guard.png',
    alt: 'Runway Guard displaying critical PAYROLL AT RISK and warning alerts',
  },
  {
    src: '/screenshots/solana-pay.png',
    alt: 'Solana Pay Request drawer generating a USDC top-up URI for the treasury wallet',
  },
] as const;

export function HeroPhonePair({
  onEnterApp,
  onStartSample,
}: {
  onEnterApp: () => void;
  onStartSample: () => void;
}) {
  return (
    <div className="lp-hero-phones" aria-label="Runway live dashboard screenshots">
      {/* Left tilted phone: Actual Reserves Pastel Bento */}
      <div
        className="lp-phone lp-phone--left"
        onClick={onStartSample}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onStartSample();
        }}
      >
        <div className="lp-phone-notch" aria-hidden="true" />
        <div className="lp-shot-frame">
          <img
            src="/screenshots/overview-reserves.png"
            alt="Runway Your Reserves screen showing 18.2 days stable runway, 52.4 days market runway, and $13,371 monthly burn"
            className="lp-shot-img"
          />
        </div>
      </div>

      {/* Right tilted phone: Actual Overview Treasury & Chart */}
      <div
        className="lp-phone lp-phone--right"
        onClick={onEnterApp}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onEnterApp();
        }}
      >
        <div className="lp-phone-notch" aria-hidden="true" />
        <div className="lp-shot-frame">
          <img
            src="/screenshots/overview-top.png"
            alt="Runway Overview screen showing $23,000.00 treasury balance and Day +17 shortfall projection"
            className="lp-shot-img"
          />
        </div>
      </div>
    </div>
  );
}

export function PhoneScreenTrack({ activeStep }: { activeStep: number }) {
  return (
    <div className="lp-sticky-phone">
      <div className="lp-phone-notch" aria-hidden="true" />
      <div className="lp-sticky-phone-viewport">
        <div
          className="lp-sticky-phone-track"
          style={{ transform: `translate3d(0, -${activeStep * 25}%, 0)` }}
        >
          {SHOWCASE_SCREENSHOTS.map((shot) => (
            <div key={shot.src} className="lp-sticky-screen lp-sticky-screen--shot">
              <img src={shot.src} alt={shot.alt} className="lp-shot-img" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
