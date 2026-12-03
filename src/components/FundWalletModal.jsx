import React, { useState, useEffect, useRef } from 'react';
import { X, Building2, Copy, Check, Coins, AlertCircle, ExternalLink, RefreshCw, Clock, ShieldAlert, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import api from '../api/client';
import socket from '../lib/socket';

export default function FundWalletModal({
  isOpen,
  onClose,
  dva,
  cryptoAddresses,
  kycThreshold = 500000,
  kycRequestStatus = 'none',
  onFunded,
  initialAmount,
  defaultCurrency = 'NGN',
  returnPath,
  onBeforeRedirect,
}) {
  const [currency, setCurrency] = useState(defaultCurrency || 'NGN');
  const [ngnAmount, setNgnAmount] = useState(
    initialAmount ? String(Math.max(1000, Math.ceil(Number(initialAmount)))) : '1000'
  );
  const [selectedChain, setSelectedChain] = useState('TRC20');
  const [usdtAmount, setUsdtAmount] = useState(
    initialAmount && defaultCurrency === 'USDT' ? String(Math.max(12, Number(initialAmount))) : '15'
  );
  const [cryptoAddr, setCryptoAddr] = useState('');
  const [copied, setCopied] = useState(null); // which text was copied
  const [loading, setLoading] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [msg, setMsg] = useState(null);
  const [localDva, setLocalDva] = useState(dva);
  const [nowpaymentsInvoice, setNowpaymentsInvoice] = useState(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedDetails, setCompletedDetails] = useState(null);
  const closeTimerRef = useRef(null);

  const handleCloseModal = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsCompleted(false);
    setCompletedDetails(null);
    setNowpaymentsInvoice(null);
    setMsg(null);
    onClose();
  };

  const handleCompletePayment = (amount) => {
    if (isCompleted) return;
    setIsCompleted(true);
    const resolvedAmount = amount || nowpaymentsInvoice?.amount || usdtAmount || 0;
    setCompletedDetails({
      amount: resolvedAmount,
      network: nowpaymentsInvoice?.network || selectedChain,
    });
    // Automatically close the QR code view
    setNowpaymentsInvoice(null);
    setMsg(null);

    // Refresh host balance in background
    if (typeof onFunded === 'function') {
      onFunded();
    }

    try {
      confetti({
        particleCount: 75,
        spread: 65,
        origin: { y: 0.55 },
      });
    } catch {
      // Safe fallback if confetti is unavailable
    }

    // Automatically close the fund modal after 2.5 seconds
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      handleCloseModal();
    }, 2500);
  };

  // Real-time socket listener for instant deposit confirmation
  useEffect(() => {
    if (!isOpen) return;

    const onCryptoDepositCompleted = (data) => {
      handleCompletePayment(data?.amount);
    };
    const onWalletUpdated = (data) => {
      if (data?.currency === 'NGN' && data?.amount) {
        handleCompletePayment(data.amount / 100);
      } else if (typeof onFunded === 'function') {
        onFunded();
      }
    };

    socket.on('crypto_deposit_completed', onCryptoDepositCompleted);
    socket.on('wallet_updated', onWalletUpdated);
    return () => {
      socket.off('crypto_deposit_completed', onCryptoDepositCompleted);
      socket.off('wallet_updated', onWalletUpdated);
    };
  }, [isOpen, nowpaymentsInvoice, isCompleted]);

  // Auto-poll NOWPayments status while invoice is open
  useEffect(() => {
    if (!nowpaymentsInvoice?.trackId || !isOpen || isCompleted) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const res = await api.post('/wallet/fund/nowpayments-check-status', {
          trackId: nowpaymentsInvoice.trackId,
        });
        if (isMounted && res.data?.credited) {
          handleCompletePayment(res.data.amount);
        }
      } catch (e) {
        // silent background check
      }
    }, 3500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [nowpaymentsInvoice?.trackId, isOpen, isCompleted]);

  const handleManualCheckStatus = async () => {
    if (!nowpaymentsInvoice?.trackId || isCompleted) return;
    try {
      setCheckingStatus(true);
      setMsg(null);
      const res = await api.post('/wallet/fund/nowpayments-check-status', {
        trackId: nowpaymentsInvoice.trackId,
      });
      if (res.data?.credited) {
        handleCompletePayment(res.data.amount);
      } else {
        setMsg({
          type: 'error',
          text: res.data.message || 'Payment is still awaiting confirmation on the blockchain. Please try again in 1-2 minutes.',
        });
      }
    } catch (err) {
      setMsg({
        type: 'error',
        text: err.response?.data?.error || 'Could not verify payment status with payment gateway.',
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  // Sync state when modal is opened or props change
  useEffect(() => {
    if (isOpen) {
      if (defaultCurrency) {
        setCurrency(defaultCurrency);
      }
      if (initialAmount) {
        const val = Number(initialAmount);
        if (val > 0) {
          if (defaultCurrency === 'USDT') {
            setUsdtAmount(String(Math.max(2, val)));
          } else {
            setNgnAmount(String(Math.max(1000, Math.ceil(val))));
          }
        }
      }
    }
  }, [isOpen, initialAmount, defaultCurrency]);

  useEffect(() => {
    setLocalDva(dva);
  }, [dva]);

  if (!isOpen) return null;

  const hasDva = !!(localDva?.accountNumber);

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleCreateNowpaymentsInvoice = async () => {
    const minAmount = selectedChain === 'TRC20' ? 12 : 1;
    const amount = parseFloat(usdtAmount) || 0;
    if (amount < minAmount) {
      setMsg({
        type: 'error',
        text: selectedChain === 'TRC20'
          ? 'Minimum deposit for USDT (TRC-20) is $12 due to Tron blockchain network limits. For smaller deposits starting from $1, switch to BSC (BEP-20).'
          : 'Minimum USDT deposit is $1.',
      });
      return;
    }
    try {
      setLoading(true);
      setMsg(null);
      setNowpaymentsInvoice(null);
      const res = await api.post('/wallet/fund/nowpayments-invoice', {
        amountUsdt: amount,
        chain: selectedChain,
      });
      setNowpaymentsInvoice(res.data.invoice);
    } catch (err) {
      setMsg({
        type: 'error',
        text: err.response?.data?.error || 'Failed to generate crypto payment address.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSetupDva = async () => {
    try {
      setSetupLoading(true);
      setMsg(null);
      const res = await api.post('/wallet/setup-ngn-dva');
      setLocalDva(res.data.dva);
      setMsg({ type: 'success', text: 'Dedicated bank account set up successfully!' });
      onFunded(); // refresh wallet data
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Failed to set up bank account. Please try again.' });
    } finally {
      setSetupLoading(false);
    }
  };

  const handleFetchCryptoAddress = async (chain) => {
    try {
      setLoading(true);
      setCryptoAddr('');
      const res = await api.post('/wallet/fund/usdt/address', { chain });
      setCryptoAddr(res.data.address);
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Could not generate deposit address.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={handleCloseModal}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {isCompleted ? (
          <div className="py-8 px-2 text-center space-y-5 animate-in fade-in zoom-in-95 duration-200">
            {/* Animated Check Icon */}
            <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
              <div className="absolute inset-0 bg-emerald-500/20 rounded-full animate-ping" />
              <div className="w-20 h-20 bg-emerald-500/15 border-2 border-emerald-500 rounded-full flex items-center justify-center text-emerald-500 shadow-xl shadow-emerald-500/20">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 animate-in zoom-in" />
              </div>
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                Completed
              </span>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                Payment Completed!
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                <span className="font-bold text-emerald-600 dark:text-brand-400 font-mono text-base">
                  ${parseFloat(completedDetails?.amount || usdtAmount || 0).toFixed(2)} USDT
                </span>{' '}
                has been successfully credited to your wallet balance.
              </p>
            </div>

            {/* Auto-closing progress indicator */}
            <div className="pt-2 max-w-xs mx-auto">
              <div className="w-full bg-slate-100 dark:bg-dark-bg h-1.5 rounded-full overflow-hidden border border-slate-200 dark:border-dark-border">
                <div className="bg-emerald-500 h-full w-full animate-pulse" />
              </div>
              <p className="text-[11px] text-slate-400 dark:text-dark-muted mt-2">
                Closing payment window automatically...
              </p>
            </div>

            <button
              type="button"
              onClick={handleCloseModal}
              className="mt-2 px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md shadow-brand-500/20"
            >
              Done &amp; Close
            </button>
          </div>
        ) : (
          <>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">Fund Your Wallet</h3>
            <p className="text-xs text-slate-500 dark:text-dark-muted mb-5">
              Top up your host balance to start creating giveaways.
            </p>

        {/* Currency Toggle */}
        <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-dark-bg p-1 rounded-xl border border-slate-200 dark:border-dark-border mb-5">
          <button
            onClick={() => { setCurrency('NGN'); setMsg(null); }}
            className={`py-2.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
              currency === 'NGN'
                ? 'bg-brand-500 text-slate-950 shadow-md'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>NGN (Naira)</span>
          </button>
          <button
            type="button"
            onClick={() => { setCurrency('USDT'); setMsg(null); }}
            className={`py-2.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
              currency === 'USDT'
                ? 'bg-brand-500 text-slate-950 shadow-md'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>USDT (Crypto)</span>
          </button>
        </div>

        {/* Alert Messages */}
        {msg && (
          <div className={`p-3 rounded-lg text-xs font-medium mb-4 flex items-start gap-2 ${
            msg.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
          }`}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{msg.text}</span>
          </div>
        )}

        {/* ──────────── NGN VIEW ──────────── */}
        {currency === 'NGN' && (
          <div className="space-y-4">
            {/* Primary Option: Flutterwave Instant Checkout (Card & Bank Transfer) */}
            <div className="bg-slate-50 dark:bg-dark-bg p-4 rounded-xl border border-slate-200 dark:border-dark-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-800 dark:text-slate-200 font-bold flex items-center gap-1.5">
                  <span>Pay via Bank Transfer or Card</span>
                </span>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-bold">
                  SECURE &amp; INSTANT
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-dark-muted mb-1">
                  Enter Deposit Amount (₦)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-sm text-slate-400 dark:text-dark-muted font-bold font-mono">₦</span>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    value={ngnAmount}
                    onChange={(e) => setNgnAmount(e.target.value)}
                    className="w-full bg-white dark:bg-dark-card border border-slate-300 dark:border-dark-border rounded-xl pl-8 pr-4 py-2.5 text-base font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
                    placeholder="1000"
                  />
                </div>
                <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500 dark:text-dark-muted">
                  <span>Minimum: ₦1,000</span>
                  <span>Instant wallet credit</span>
                </div>
              </div>

              {/* Amount Quick Presets */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {[1000, 3000, 5000, 10000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setNgnAmount(String(val))}
                    className={`py-1 text-[11px] font-mono rounded-lg border transition-all ${
                      Number(ngnAmount) === val
                        ? 'bg-brand-500/15 border-brand-500 text-emerald-600 dark:text-brand-400 font-bold'
                        : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    ₦{(val / 1000).toLocaleString()}k
                  </button>
                ))}
              </div>

              {/* Flutterwave Pay Button */}
              <button
                onClick={async () => {
                  const amt = parseFloat(ngnAmount);
                  if (!amt || amt < 1000) {
                    setMsg({ type: 'error', text: 'Minimum NGN deposit is ₦1,000.' });
                    return;
                  }
                  try {
                    setLoading(true);
                    setMsg(null);
                    const res = await api.post('/wallet/fund/flw-initialize', {
                      amountNaira: amt,
                      returnPath: returnPath || undefined,
                    });
                    if (res.data?.paymentLink) {
                      if (typeof onBeforeRedirect === 'function') {
                        onBeforeRedirect();
                      }
                      window.location.href = res.data.paymentLink;
                    } else {
                      setMsg({ type: 'error', text: 'Could not generate payment link' });
                    }
                  } catch (err) {
                    setMsg({ type: 'error', text: err.response?.data?.error || 'Payment initialization failed.' });
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={loading || parseFloat(ngnAmount) < 1000}
                className="w-full py-3.5 bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-brand-500/20 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Connecting to Flutterwave...</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-4 h-4" />
                    <span>Pay ₦{Number(ngnAmount || 0).toLocaleString()} with Flutterwave</span>
                  </>
                )}
              </button>
            </div>

            {/* Dedicated Virtual Account info (if already generated) */}
            {hasDva && (
              <div className="bg-slate-50 dark:bg-dark-bg p-3.5 rounded-xl border border-slate-200 dark:border-dark-border">
                <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium uppercase tracking-wider block mb-1">
                  Or Direct Transfer to Your Dedicated Account:
                </span>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{localDva.bankName}</p>
                <div className="flex items-center justify-between mt-1 pt-1.5 border-t border-slate-200 dark:border-dark-border">
                  <span className="text-base font-mono font-black text-emerald-600 dark:text-brand-400">
                    {localDva.accountNumber}
                  </span>
                  <button
                    onClick={() => handleCopy(localDva.accountNumber, 'ngn-acct')}
                    className="flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded transition-colors"
                  >
                    {copied === 'ngn-acct' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copied === 'ngn-acct' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ──────────── USDT VIEW (NOWPayments Live Gateway) ──────────── */}
        {currency === 'USDT' && (
          <div className="space-y-4 animate-in fade-in">
            {!nowpaymentsInvoice ? (
              <div className="space-y-4">
                {/* Network Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Select Blockchain Network
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedChain('TRC20');
                        if (parseFloat(usdtAmount || 0) < 12) {
                          setUsdtAmount('15');
                        }
                      }}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5 ${
                        selectedChain === 'TRC20'
                          ? 'border-brand-500 bg-brand-500/10 text-emerald-600 dark:text-brand-400 shadow-sm'
                          : 'border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="font-extrabold text-slate-900 dark:text-white">TRC20</span>
                      <span className="text-[10px] text-slate-500 dark:text-dark-muted">Tron (Min $12)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedChain('BEP20')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-0.5 ${
                        selectedChain === 'BEP20'
                          ? 'border-brand-500 bg-brand-500/10 text-emerald-600 dark:text-brand-400 shadow-sm'
                          : 'border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="font-extrabold text-slate-900 dark:text-white">BEP20</span>
                      <span className="text-[10px] text-slate-500 dark:text-dark-muted">BSC (Min $1)</span>
                    </button>
                  </div>
                </div>

                {/* Amount */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Amount to Deposit (USDT)
                    </label>
                    <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">
                      Min: {selectedChain === 'TRC20' ? '$12.00 USDT' : '$1.00 USDT'}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-dark-muted font-bold text-sm">$</span>
                    <input
                      type="number"
                      min={selectedChain === 'TRC20' ? '12' : '1'}
                      step="any"
                      value={usdtAmount}
                      onChange={(e) => setUsdtAmount(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-300 dark:border-dark-border rounded-xl pl-8 pr-16 py-3 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
                      placeholder={selectedChain === 'TRC20' ? '15.00' : '10.00'}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 dark:text-slate-400">
                      USDT
                    </span>
                  </div>

                  {/* Preset quick buttons */}
                  <div className="flex gap-1.5 sm:gap-2 mt-2">
                    {(selectedChain === 'TRC20' ? ['15', '25', '50', '100', '250'] : ['5', '10', '25', '50', '100']).map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setUsdtAmount(amt)}
                        className={`flex-1 min-h-[32px] py-1.5 text-[11px] font-bold rounded-lg border transition-all active:scale-95 touch-manipulation ${
                          usdtAmount === amt
                            ? 'bg-brand-500/20 border-brand-500 text-brand-600 dark:text-brand-400'
                            : 'border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-400 dark:hover:border-slate-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>

                  {selectedChain === 'TRC20' && parseFloat(usdtAmount || 0) < 12 && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-2 flex items-center gap-1.5 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>TRC-20 requires min. $12 due to Tron network gas limits. For smaller deposits, switch to BEP-20 (BSC).</span>
                    </p>
                  )}
                </div>

                {/* Generate Address Button */}
                <button
                  type="button"
                  onClick={handleCreateNowpaymentsInvoice}
                  disabled={loading || parseFloat(usdtAmount || 0) < (selectedChain === 'TRC20' ? 12 : 1)}
                  className="w-full py-3.5 bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-brand-500/20 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Generating Crypto Address...</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-4 h-4" />
                      <span>Deposit ${parseFloat(usdtAmount || 0).toFixed(2)} USDT ({selectedChain})</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-slate-500 dark:text-dark-muted text-center leading-relaxed">
                  Automated deposit powered by NOWPayments. Your wallet will credit automatically as soon as the transaction confirms on the blockchain.
                </p>
              </div>
            ) : (
              /* Invoice Result State */
              <div className="space-y-4">
                <div className="bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl border border-slate-200 dark:border-dark-border text-center space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-dark-border/60">
                    <span className="text-xs text-slate-500 dark:text-dark-muted font-bold">Send Exactly</span>
                    <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
                      {nowpaymentsInvoice.amount} USDT
                    </span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-dark-border/60">
                    <span className="text-xs text-slate-500 dark:text-dark-muted font-bold">Network</span>
                    <span className="text-xs font-black text-emerald-600 dark:text-brand-400 bg-brand-500/10 px-2 py-0.5 rounded border border-brand-500/20">
                      {nowpaymentsInvoice.network || selectedChain}
                    </span>
                  </div>

                  {/* QR Code */}
                  {nowpaymentsInvoice.qrCode && (
                    <div className="py-2 flex flex-col items-center">
                      <div className="p-2.5 bg-white rounded-xl shadow-lg inline-block border border-slate-200">
                        <img
                          src={nowpaymentsInvoice.qrCode}
                          alt="USDT Deposit QR"
                          className="w-40 h-40 object-contain mx-auto"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-dark-muted mt-2">
                        Scan with your crypto wallet
                      </span>
                    </div>
                  )}

                  {/* Payment Address */}
                  {nowpaymentsInvoice.payAddress && (
                    <div className="space-y-1.5 text-left">
                      <span className="text-[10px] text-slate-500 dark:text-dark-muted font-bold uppercase tracking-wider block">
                        Deposit Address ({nowpaymentsInvoice.network || selectedChain}):
                      </span>
                      <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-dark-border">
                        <span className="text-xs font-mono font-bold text-emerald-600 dark:text-brand-400 break-all select-all">
                          {nowpaymentsInvoice.payAddress}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(nowpaymentsInvoice.payAddress, 'usdt-address')}
                          className="flex items-center gap-1 text-[11px] text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-200 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg shrink-0 transition-colors"
                        >
                          {copied === 'usdt-address' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copied === 'usdt-address' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Hosted Checkout Link (if available) */}
                  {nowpaymentsInvoice.payLink && (
                    <a
                      href={nowpaymentsInvoice.payLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors border border-slate-200 dark:border-dark-border mt-2"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-brand-400" />
                      <span>Open Hosted Checkout</span>
                    </a>
                  )}

                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] leading-relaxed flex items-start gap-2 text-left">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-500 dark:text-amber-400" />
                    <span>
                      Only send <strong>USDT</strong> via <strong>{nowpaymentsInvoice.network || selectedChain}</strong>. Your balance updates automatically upon blockchain confirmation.
                    </span>
                  </div>

                  {/* Manual Check Status Button */}
                  <button
                    type="button"
                    onClick={handleManualCheckStatus}
                    disabled={checkingStatus}
                    className="w-full py-3 bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-brand-500/20 disabled:opacity-50 mt-2"
                  >
                    {checkingStatus ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verifying with Payment Gateway...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>I Have Sent USDT — Check Status Now</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setNowpaymentsInvoice(null);
                      setMsg(null);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white underline transition-colors"
                  >
                    ← Change amount or network
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFunded();
                      handleCloseModal();
                    }}
                    className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-slate-950 font-bold text-xs rounded-xl transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
