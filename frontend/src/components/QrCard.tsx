import { QRCodeSVG } from 'qrcode.react';

interface QrCardProps {
  shortUrl: string;
  fullUrl?: string;
  etiqueta?: string;
  qrElementId?: string;
  disabled?: boolean;
  size?: number;
}

export function QrCard({
  shortUrl,
  fullUrl,
  etiqueta,
  qrElementId = 'vidaqr-svg',
  disabled = false,
  size = 188,
}: QrCardProps) {
  const qrValue = fullUrl || `https://${shortUrl}`;

  return (
    <div
      className={`rounded-[14px] border border-[#EAECF0] bg-white p-5 text-center shadow-xs ${
        disabled ? 'opacity-60' : ''
      }`}
    >
      {etiqueta && (
        <p className="mb-3 text-[13px] font-semibold text-[#101828]">
          {etiqueta}
        </p>
      )}
      <div className="mx-auto inline-flex rounded-[14px] border border-[#EAECF0] bg-white p-2">
        <QRCodeSVG
          id={qrElementId}
          value={qrValue}
          size={size}
          level="H"
          bgColor="#FFFFFF"
          fgColor="#000000"
          includeMargin
        />
      </div>
      <p className="mt-4 text-[13px] leading-[18px] font-bold tracking-wide text-[#D92D20]">
        EMERGENCIA MÉDICA – ESCANEE AQUÍ
      </p>
      <p className="mt-1 text-[13px] leading-[19px] font-medium text-[#475467]">
        {shortUrl}
      </p>
    </div>
  );
}
