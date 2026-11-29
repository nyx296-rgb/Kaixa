import React, { useState, useEffect } from 'react';
import { ShieldCheck } from '@phosphor-icons/react';

export default function LGPDBanner() {
  const [accepted, setAccepted] = useState(true);

  useEffect(() => {
    const isAccepted = localStorage.getItem('lgpd_accepted');
    if (!isAccepted) {
      setAccepted(false);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('lgpd_accepted', 'true');
    setAccepted(true);
  };

  if (accepted) return null;

  return (
    <div className="fixed bottom-6 left-6 right-6 max-w-[600px] mx-auto z-[99999] bg-app-elevated border border-app-line rounded-xl shadow-lg p-5 flex flex-col gap-4 animate-slideInUp">
      <div className="flex items-start gap-3">
        <ShieldCheck size={18} className="text-app-accent flex-shrink-0 mt-0.5" weight="fill" />
        <p className="text-sm leading-relaxed text-app-ink-text">
          <strong className="font-bold">Privacidade e Cookies (LGPD):</strong>{' '}
          Utilizamos cookies e tecnologias semelhantes para fornecer recursos essenciais e melhorar sua experiência no Kaixa.
          Ao continuar, você concorda com nosso uso de cookies conforme a LGPD.
        </p>
      </div>
      <div className="flex justify-end">
        <button
          onClick={handleAccept}
          className="btn btn-primary px-6"
        >
          Aceitar e Continuar
        </button>
      </div>
    </div>
  );
}
