import React, { useState, useRef } from 'react';
import { X, Copy, Check, Share2, ExternalLink, Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { SocialShareButtons } from './SocialLinks';

export default function ShareModal({
  isOpen,
  onClose,
  publicUrl,
  title,
  amountText = '',
  startsAt = null,
  payoutMode = 'fixed',
  tiers = [],
  currency = 'NGN',
}) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const qrRef = useRef(null);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQr = () => {
    const svgEl = qrRef.current?.querySelector('svg');
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const size = 600;
      const padding = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }

      // White background with quiet-zone margin for reliable scanning
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, padding, padding, size - padding * 2, size - padding * 2);

      URL.revokeObjectURL(url);

      const safeTitle = (title || 'giveaway')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'giveaway';

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `sprinkl-${safeTitle}-qrcode.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2000);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl max-w-sm w-full p-6 shadow-2xl relative text-center animate-in fade-in zoom-in duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto mb-3">
          <Share2 className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Share Giveaway</h3>
        <p className="text-xs text-slate-500 dark:text-dark-muted mb-4 line-clamp-1">{title}</p>

        {/* QR Code Container */}
        <div className="flex flex-col items-center mb-4">
          <div
            ref={qrRef}
            className="bg-white p-3.5 rounded-xl inline-block shadow-inner border border-slate-100"
          >
            <QRCodeSVG value={publicUrl} size={150} level="H" includeMargin={false} />
          </div>
          <button
            type="button"
            onClick={handleDownloadQr}
            className="mt-2.5 px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 dark:border-dark-border"
          >
            {downloaded ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">QR Code Downloaded</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download QR Code</span>
              </>
            )}
          </button>
        </div>

        {/* Direct Social Media Sharing */}
        <div className="mb-4 text-left">
          <SocialShareButtons
            url={publicUrl}
            title={title}
            amountText={amountText}
            startsAt={startsAt}
            payoutMode={payoutMode}
            tiers={tiers}
            currency={currency}
            buttonSize="sm"
          />
        </div>

        {/* URL Box */}
        <div className="bg-slate-50 dark:bg-dark-bg p-2 rounded-xl border border-slate-200 dark:border-dark-border flex items-center gap-2 mb-3 text-left">
          <input
            type="text"
            readOnly
            value={publicUrl}
            className="bg-transparent text-xs text-slate-700 dark:text-slate-300 font-mono flex-1 outline-none truncate"
          />
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-slate-950 font-bold text-xs rounded-lg flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <a
          href={publicUrl}
          target="_blank"
          rel="noreferrer"
          className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          <span>Open Public Claim Page</span>
        </a>
      </div>
    </div>
  );
}
