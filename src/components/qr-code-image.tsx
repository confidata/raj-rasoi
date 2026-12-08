"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * Renders a QR code in the browser so the edge Worker never spends CPU
 * compressing PNGs on SSR requests.
 */
export function QrCodeImage({
  value,
  alt,
  size = 160,
  className,
}: {
  value: string;
  alt: string;
  size?: number;
  className?: string;
}) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { margin: 1, width: size })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        // Ignore transient encoding errors.
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        aria-label={alt}
        className={`flex items-center justify-center rounded bg-muted text-[10px] text-muted-foreground ${className ?? ""}`}
      >
        QR
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  );
}
