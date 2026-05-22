import { createElement, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Baby,
  Banknote,
  BarChart3,
  Bell,
  ChevronRight,
  Clock3,
  CreditCard,
  Droplets,
  FileText,
  Flame,
  Fuel,
  Keyboard,
  Phone,
  PieChart as PieChartIcon,
  Plus,
  QrCode,
  ReceiptText,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Trophy,
  Tv,
  User,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./index.css";

const APP_NAME = "Arcadia";
const STORAGE_KEY = "arcadia-pwa-state-v1";
const MALIZA_LIMIT = 55_000;

type ServiceItem = {
  name: string;
  icon: LucideIcon;
  subtitle: string;
  lipaNamba?: string;
};

type Transaction = {
  id: number;
  title: string;
  subtitle: string;
  amount: number;
  rail: string;
};

type AppState = {
  balance: number;
  malizaUsed: number;
  transactions: Transaction[];
};

type ActiveFlow =
  | "home"
  | "add"
  | "payMerchant"
  | "bills"
  | "spendstory"
  | "activity";

type MalizaOffer = {
  title: string;
  subtitle: string;
  rail: string;
  amount: number;
  shortfall: number;
  blocked?: boolean;
};

type TransactionMeta = {
  kind: "Merchant" | "Bill" | "Other";
  category: string;
};

type StatementGroup = {
  category: string;
  total: number;
  items: Transaction[];
};

const billers: ServiceItem[] = [
  { name: "DSTV", icon: Tv, subtitle: "TV subscription payment" },
  { name: "Airtime", icon: Phone, subtitle: "Buy airtime instantly" },
  { name: "GePG", icon: ShieldCheck, subtitle: "Government payments" },
  { name: "DAWASCO", icon: Droplets, subtitle: "Water bill payment" },
  { name: "LUKU", icon: Zap, subtitle: "Electricity token payment" },
  { name: "SupaBets", icon: Trophy, subtitle: "Betting wallet top-up" },
  { name: "BetWay", icon: Trophy, subtitle: "Betting wallet top-up" },
];

const merchants: ServiceItem[] = [
  {
    name: "Puma",
    lipaNamba: "901245",
    icon: Fuel,
    subtitle: "Fuel payment via TanQR",
  },
  {
    name: "Oilcom",
    lipaNamba: "884203",
    icon: Fuel,
    subtitle: "Fuel payment via TanQR",
  },
  {
    name: "Zuku",
    lipaNamba: "778900",
    icon: Wifi,
    subtitle: "Internet and TV merchant",
  },
  {
    name: "Piki Delivery",
    lipaNamba: "662190",
    icon: Store,
    subtitle: "Delivery merchant payment",
  },
  {
    name: "Oryx Gas",
    lipaNamba: "550120",
    icon: Flame,
    subtitle: "Gas refill payment",
  },
  {
    name: "Hekima Day Care",
    lipaNamba: "443088",
    icon: Baby,
    subtitle: "School and care payment",
  },
  {
    name: "Shoppers",
    lipaNamba: "331477",
    icon: Store,
    subtitle: "Retail merchant payment",
  },
];

const spendStoryColors = [
  "#60a5fa",
  "#f97316",
  "#f43f5e",
  "#22c55e",
  "#a855f7",
  "#06b6d4",
  "#eab308",
];

const defaultState: AppState = {
  balance: 128_500,
  malizaUsed: 18_500,
  transactions: [
    {
      id: 1,
      title: "Puma",
      subtitle: "Merchant payment • Free forever",
      amount: -25_000,
      rail: "TanQR",
    },
    {
      id: 2,
      title: "Mobile money top-up",
      subtitle: "Money added to Arcadia wallet",
      amount: 50_000,
      rail: "Mobile Money",
    },
    {
      id: 3,
      title: "LUKU",
      subtitle: "Biller payment • Free forever",
      amount: -12_000,
      rail: "Arcadia Network",
    },
    {
      id: 4,
      title: "Airtime",
      subtitle: "Mobile top-up • Free forever",
      amount: -5_000,
      rail: "Arcadia Network",
    },
    {
      id: 5,
      title: "DAWASCO",
      subtitle: "Water bill • Free forever",
      amount: -9_000,
      rail: "Arcadia Network",
    },
  ],
};

function classifyTransaction(title: string): TransactionMeta {
  const merchantCategories: Record<string, string> = {
    Puma: "Fuel",
    Oilcom: "Fuel",
    "Oryx Gas": "Gas",
    Zuku: "Internet & TV",
    "Piki Delivery": "Delivery",
    "Hekima Day Care": "Education",
    Shoppers: "Retail",
  };

  const billerCategories: Record<string, string> = {
    DSTV: "Entertainment",
    Airtime: "Telecom",
    GePG: "Government",
    DAWASCO: "Water",
    LUKU: "Electricity",
    SupaBets: "Betting",
    BetWay: "Betting",
  };

  const merchantCategory = merchantCategories[title];
  if (merchantCategory) {
    return { kind: "Merchant", category: merchantCategory };
  }

  const billerCategory = billerCategories[title];
  if (billerCategory) {
    return { kind: "Bill", category: billerCategory };
  }

  return { kind: "Other", category: "Other" };
}

function formatTZS(amount: number) {
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCompactTZS(amount: number) {
  return new Intl.NumberFormat("en-TZ", {
    style: "currency",
    currency: "TZS",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);
}

function getSpendColor(index: number) {
  return spendStoryColors[index % spendStoryColors.length] ?? "#60a5fa";
}

function isTransaction(value: unknown): value is Transaction {
  if (!value || typeof value !== "object") return false;

  const transaction = value as Partial<Transaction>;

  return (
    typeof transaction.id === "number" &&
    typeof transaction.title === "string" &&
    typeof transaction.subtitle === "string" &&
    typeof transaction.amount === "number" &&
    typeof transaction.rail === "string"
  );
}

function IconButton({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="h-11 w-11 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-white hover:bg-white/15 transition"
    >
      {icon}
    </button>
  );
}

function QuickAction({
  icon,
  label,
  hint,
  onClick,
  featured = false,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
  featured?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`quick-action ${featured ? "quick-action--featured" : ""}`}
    >
      <span className="quick-action__icon">{icon}</span>
      <span className="quick-action__copy">
        <span className="quick-action__label">{label}</span>
        <span className="quick-action__hint">{hint}</span>
      </span>
    </button>
  );
}

function MalizaBadge({
  label,
  compact = false,
  title = "Maliza",
}: {
  label: string;
  compact?: boolean;
  title?: string;
}) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-orange-200/40 bg-orange-300/15 text-orange-50 shadow-lg shadow-orange-950/20 ${
        compact ? "px-3 py-1.5" : "px-3.5 py-2"
      }`}
    >
      <Sparkles size={compact ? 14 : 16} />
      <span className="text-xs font-semibold">{title}</span>
      <span className="text-xs text-orange-50/80">{label}</span>
    </div>
  );
}

function AmountPad({
  amount,
  setAmount,
  title,
  helper,
}: {
  amount: string;
  setAmount: (amount: string) => void;
  title: string;
  helper: string;
}) {
  return (
    <div className="rounded-3xl bg-white/10 border border-white/10 p-4 mb-4">
      <p className="text-sm text-white/60">{title}</p>

      <input
        value={amount}
        onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, ""))}
        inputMode="numeric"
        placeholder="Enter amount"
        className="mt-2 w-full bg-transparent text-4xl font-bold outline-none placeholder:text-white/25"
      />

      <p className="mt-2 text-xs text-white/45">{helper}</p>

      <div className="grid grid-cols-3 gap-2 mt-4">
        {[5_000, 10_000, 25_000].map((value) => (
          <button
            key={value}
            onClick={() => setAmount(String(value))}
            className="rounded-2xl bg-white/10 border border-white/10 px-3 py-2 text-sm text-white/80"
          >
            {formatTZS(value)}
          </button>
        ))}
      </div>
    </div>
  );
}

function FlowHeader({
  title,
  onClose,
  rightSlot,
}: {
  title: string;
  onClose: () => void;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-4 gap-3">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-white/40">Arcadia</p>
        <h2 className="text-2xl font-semibold">{title}</h2>
      </div>

      <div className="flex items-center gap-2">
        {rightSlot}
        <IconButton icon={<X size={18} />} label="Close" onClick={onClose} />
      </div>
    </div>
  );
}

function ServiceRow({
  item,
  onClick,
  meta,
}: {
  item: ServiceItem;
  onClick: () => void;
  meta?: string;
}) {
  const Icon = item.icon;

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between rounded-2xl bg-white/10 border border-white/10 p-4 hover:bg-white/15 transition text-left"
    >
      <span className="flex items-center gap-3 min-w-0">
        <span className="h-11 w-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
          <Icon size={20} />
        </span>

        <span className="min-w-0">
          <span className="block font-medium truncate">{item.name}</span>
          <span className="block text-xs text-white/50 truncate">
            {meta || item.subtitle}
          </span>
        </span>
      </span>

      <ChevronRight size={18} className="text-white/40 shrink-0" />
    </button>
  );
}

function TransactionRow({ transaction }: { transaction: Transaction }) {
  return (
    <div className="rounded-2xl bg-white/10 border border-white/10 p-4 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-11 w-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
          {transaction.amount > 0 ? (
            <ArrowUpRight size={20} />
          ) : (
            <Banknote size={20} />
          )}
        </div>

        <div className="min-w-0">
          <p className="font-medium truncate">{transaction.title}</p>
          <p className="text-xs text-white/45 truncate">{transaction.subtitle}</p>
          <p className="text-[11px] text-white/35 truncate">{transaction.rail}</p>
        </div>
      </div>

      <p
        className={`font-semibold ${
          transaction.amount > 0 ? "text-emerald-200" : "text-white"
        }`}
      >
        {transaction.amount > 0 ? "+" : ""}
        {formatTZS(transaction.amount)}
      </p>
    </div>
  );
}

export function App() {
  const [balance, setBalance] = useState(defaultState.balance);
  const [malizaUsed, setMalizaUsed] = useState(defaultState.malizaUsed);
  const [transactions, setTransactions] = useState<Transaction[]>(
    defaultState.transactions,
  );
  const [amount, setAmount] = useState("");
  const [lipaNamba, setLipaNamba] = useState("");
  const [activeFlow, setActiveFlow] = useState<ActiveFlow>("home");
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [malizaOffer, setMalizaOffer] = useState<MalizaOffer | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);

    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as Record<string, unknown>;

      if (typeof parsed.balance === "number") setBalance(parsed.balance);
      if (typeof parsed.malizaUsed === "number") setMalizaUsed(parsed.malizaUsed);
      if (Array.isArray(parsed.transactions)) {
        const savedTransactions = parsed.transactions.filter(isTransaction);
        if (savedTransactions.length) setTransactions(savedTransactions);
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        balance,
        malizaUsed,
        transactions,
      }),
    );
  }, [balance, malizaUsed, transactions]);

  const parsedAmount = Number(amount || 0);

  const malizaAvailable = Math.max(0, MALIZA_LIMIT - malizaUsed);
  const malizaOwed = -malizaUsed;

  const balanceLabel = useMemo(() => formatTZS(balance), [balance]);
  const malizaOwedLabel = useMemo(() => formatTZS(malizaOwed), [malizaOwed]);
  const malizaAvailableLabel = useMemo(
    () => formatTZS(malizaAvailable),
    [malizaAvailable],
  );

  const recentlyPaidMerchants = useMemo(() => {
    const paidNames = transactions
      .filter((transaction) => transaction.amount < 0)
      .map((transaction) => transaction.title);

    const uniqueNames = [...new Set(paidNames)];

    const recent = uniqueNames
      .map((name) => merchants.find((merchant) => merchant.name === name))
      .filter((merchant): merchant is ServiceItem => Boolean(merchant));

    return recent.length ? recent.slice(0, 4) : merchants.slice(0, 4);
  }, [transactions]);

  const matchedMerchant = useMemo(() => {
    if (!lipaNamba) return null;

    return merchants.find((merchant) => merchant.lipaNamba === lipaNamba) || null;
  }, [lipaNamba]);

  const spendTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.amount < 0),
    [transactions],
  );

  const totalSpend = useMemo(
    () =>
      spendTransactions.reduce(
        (sum, transaction) => sum + Math.abs(transaction.amount),
        0,
      ),
    [spendTransactions],
  );

  const spendByCategory = useMemo(() => {
    const grouped: Record<string, number> = {};

    spendTransactions.forEach((transaction) => {
      const meta = classifyTransaction(transaction.title);
      const value = Math.abs(transaction.amount);

      grouped[meta.category] = (grouped[meta.category] || 0) + value;
    });

    return Object.entries(grouped)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [spendTransactions]);

  const spendByType = useMemo(() => {
    const totals = {
      Bills: 0,
      Merchants: 0,
      Other: 0,
    };

    spendTransactions.forEach((transaction) => {
      const meta = classifyTransaction(transaction.title);
      const value = Math.abs(transaction.amount);

      if (meta.kind === "Bill") totals.Bills += value;
      else if (meta.kind === "Merchant") totals.Merchants += value;
      else totals.Other += value;
    });

    return [
      { name: "Bills", value: totals.Bills },
      { name: "Merchants", value: totals.Merchants },
      { name: "Other", value: totals.Other },
    ];
  }, [spendTransactions]);

  const groupedStatement = useMemo(() => {
    const groups: Record<string, StatementGroup> = {};

    spendTransactions.forEach((transaction) => {
      const meta = classifyTransaction(transaction.title);
      const value = Math.abs(transaction.amount);
      const group =
        groups[meta.category] ||
        (groups[meta.category] = {
          category: meta.category,
          total: 0,
          items: [],
        });

      group.total += value;
      group.items.push(transaction);
    });

    return Object.values(groups).sort((a, b) => b.total - a.total);
  }, [spendTransactions]);

  function resetFlow() {
    setAmount("");
    setLipaNamba("");
    setSelectedService(null);
    setMalizaOffer(null);
    setActiveFlow("home");
  }

  function addMoney(title: string, rail: string) {
    if (!parsedAmount || parsedAmount <= 0) return;

    const repayment = Math.min(parsedAmount, malizaUsed);
    const walletTopUp = parsedAmount - repayment;

    setMalizaUsed((current) => Math.max(0, current - repayment));
    setBalance((currentBalance) => currentBalance + walletTopUp);

    setTransactions((currentTransactions) => [
      {
        id: Date.now(),
        title,
        subtitle:
          repayment > 0
            ? `Cash-in received • Maliza repaid ${formatTZS(repayment)}`
            : "Money added to Arcadia wallet",
        amount: parsedAmount,
        rail,
      },
      ...currentTransactions,
    ]);

    resetFlow();
  }

  function requestPayment(title: string, subtitle: string, rail = "Arcadia Network") {
    if (!parsedAmount || parsedAmount <= 0) return;

    if (parsedAmount <= balance) {
      completePayment(title, subtitle, rail, false);
      return;
    }

    const shortfall = parsedAmount - balance;

    if (shortfall <= malizaAvailable) {
      setMalizaOffer({
        title,
        subtitle,
        rail,
        amount: parsedAmount,
        shortfall,
      });

      return;
    }

    setMalizaOffer({
      title: "Payment not available",
      subtitle: "This payment is above your wallet balance and Maliza limit.",
      rail: "Arcadia",
      amount: parsedAmount,
      shortfall,
      blocked: true,
    });
  }

  function completePayment(
    title: string,
    subtitle: string,
    rail: string,
    usedMaliza: boolean,
  ) {
    const shortfall = Math.max(0, parsedAmount - balance);
    const finalBalance = Math.max(0, balance - parsedAmount);

    setBalance(finalBalance);

    if (usedMaliza) {
      setMalizaUsed((current) => current + shortfall);
    }

    setTransactions((currentTransactions) => [
      {
        id: Date.now(),
        title,
        subtitle: usedMaliza
          ? `${subtitle} • Maliza used ${formatTZS(shortfall)}`
          : subtitle,
        amount: -parsedAmount,
        rail: usedMaliza ? `Maliza + ${rail}` : rail,
      },
      ...currentTransactions,
    ]);

    resetFlow();
  }

  function acceptMaliza() {
    if (!malizaOffer || malizaOffer.blocked) return;

    completePayment(
      malizaOffer.title,
      malizaOffer.subtitle,
      malizaOffer.rail,
      true,
    );
  }

  function selectMerchant(merchant: ServiceItem) {
    setSelectedService(merchant);
    setLipaNamba(merchant.lipaNamba || "");
  }

  function scanSampleMerchant() {
    const sampleMerchant = merchants[0];
    if (sampleMerchant) selectMerchant(sampleMerchant);
  }

  function continueWithLipaNamba() {
    if (!lipaNamba) return;

    const merchant =
      matchedMerchant || {
        name: `Lipa Namba ${lipaNamba}`,
        lipaNamba,
        icon: Store,
        subtitle: "Merchant payment via Lipa Namba",
      };

    selectMerchant(merchant);
  }

  const selectedIcon = selectedService?.icon;

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-950 via-slate-950 to-red-950 text-white flex justify-center px-4 py-6">
      <div className="w-full max-w-md">
        {activeFlow === "home" && (
          <>
            <header className="flex items-center justify-between mb-5">
              <div>
                <p className="text-sm text-white/60">{APP_NAME}</p>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Free Payments Forever
                </h1>
              </div>

              <div className="flex gap-2">
                <IconButton icon={<Bell size={18} />} label="Notifications" />
                <IconButton icon={<User size={18} />} label="Profile" />
              </div>
            </header>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="bg-gradient-to-br from-blue-600 via-red-500 to-orange-400 rounded-3xl p-6 shadow-2xl mb-5 min-h-[178px] flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-white/80">Available balance</p>
                    <h2 className="text-4xl font-bold mt-1">{balanceLabel}</h2>
                  </div>

                  <div className="h-12 w-12 rounded-2xl bg-white/20 flex items-center justify-center">
                    <CreditCard size={22} />
                  </div>
                </div>

                <div className="flex justify-end">
                  <MalizaBadge title="Maliza used" label={malizaOwedLabel} compact />
                </div>
              </div>
            </motion.div>

            <div className="quick-action-grid">
              <QuickAction
                icon={<QrCode size={22} />}
                label="Pay merchant"
                hint="Scan or enter"
                onClick={() => setActiveFlow("payMerchant")}
                featured
              />

              <QuickAction
                icon={<Plus size={22} />}
                label="Add money"
                hint="Top up wallet"
                onClick={() => setActiveFlow("add")}
              />

              <QuickAction
                icon={<ReceiptText size={22} />}
                label="Pay bills"
                hint="Utilities"
                onClick={() => setActiveFlow("bills")}
              />

              <QuickAction
                icon={<PieChartIcon size={22} />}
                label="SpendStory"
                hint="Insights"
                onClick={() => setActiveFlow("spendstory")}
              />
            </div>

            <div className="rounded-3xl bg-white/10 border border-orange-200/30 p-4 mb-5 shadow-lg shadow-orange-950/10">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-orange-100" />

                  <div>
                    <p className="text-sm font-semibold">Maliza available</p>
                    <p className="text-xs text-white/50">
                      Available to complete payments when balance is short
                    </p>
                  </div>
                </div>

                <span className="text-sm font-bold text-orange-50">
                  {malizaAvailableLabel}
                </span>
              </div>

              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-100 rounded-full"
                  style={{
                    width: `${(malizaAvailable / MALIZA_LIMIT) * 100}%`,
                  }}
                />
              </div>
            </div>

            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold">Recent activity</h3>
                <button
                  className="view-all-button"
                  onClick={() => setActiveFlow("activity")}
                >
                  <span>View all</span>
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="space-y-3">
                {transactions.slice(0, 5).map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} />
                ))}
              </div>
            </section>
          </>
        )}

        {activeFlow === "activity" && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <FlowHeader title="Activity" onClose={resetFlow} />

            <div className="rounded-3xl bg-white/10 border border-white/10 p-4 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">All transactions</p>
                  <p className="text-xs text-white/50">
                    Wallet cash-ins, merchant payments, and bill payments
                  </p>
                </div>

                <span className="text-sm font-bold text-orange-50">
                  {transactions.length}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {transactions.map((transaction) => (
                <TransactionRow key={transaction.id} transaction={transaction} />
              ))}
            </div>
          </motion.div>
        )}

        {activeFlow === "add" && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <FlowHeader
              title="Add money"
              onClose={resetFlow}
              rightSlot={<MalizaBadge title="Owed" label={malizaOwedLabel} compact />}
            />

            <AmountPad
              amount={amount}
              setAmount={setAmount}
              title="Amount to add"
              helper="Cash-in first repays Maliza owed, then the remainder goes to available balance."
            />

            <div className="rounded-3xl bg-white/10 border border-orange-200/30 p-4 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Maliza repayment</p>
                  <p className="text-xs text-white/50">
                    Outstanding Maliza will be cleared automatically.
                  </p>
                </div>

                <span className="text-sm font-bold text-orange-50">
                  {malizaOwedLabel}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => addMoney("Lipa Namba cash-in", "Lipa Namba")}
                className="rounded-2xl bg-white text-slate-950 p-4 font-semibold flex flex-col items-center gap-2"
              >
                <QrCode size={24} />
                Lipa Namba
              </button>

              <button
                onClick={() => addMoney("Debit card top-up", "Debit Card")}
                className="rounded-2xl bg-white/10 border border-white/10 p-4 font-semibold flex flex-col items-center gap-2"
              >
                <CreditCard size={24} />
                Debit card
              </button>

              <button
                onClick={() => addMoney("Mobile money top-up", "Mobile Money")}
                className="rounded-2xl bg-white/10 border border-white/10 p-4 font-semibold flex flex-col items-center gap-2"
              >
                <Phone size={24} />
                Mobile money
              </button>

              <button
                onClick={() => addMoney("Agent cash-in", "Agent Network")}
                className="rounded-2xl bg-white/10 border border-white/10 p-4 font-semibold flex flex-col items-center gap-2"
              >
                <Store size={24} />
                Agent cash-in
              </button>
            </div>
          </motion.div>
        )}

        {activeFlow === "payMerchant" && !selectedService && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <FlowHeader
              title="Pay merchant"
              onClose={resetFlow}
              rightSlot={<MalizaBadge label={malizaOwedLabel} compact />}
            />

            <div className="rounded-3xl bg-white/10 border border-white/10 p-4 mb-4">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  onClick={scanSampleMerchant}
                  className="rounded-2xl bg-white text-slate-950 p-4 font-semibold flex flex-col items-center gap-2"
                >
                  <ScanLine size={24} />
                  Scan TanQR
                </button>

                <button
                  onClick={() => setLipaNamba("901245")}
                  className="rounded-2xl bg-white/10 border border-white/10 p-4 font-semibold flex flex-col items-center gap-2"
                >
                  <Keyboard size={24} />
                  Type Lipa Namba
                </button>
              </div>

              <label className="text-sm text-white/60">Merchant Lipa Namba</label>

              <div className="mt-2 flex items-center gap-2 rounded-2xl bg-black/20 border border-white/10 px-4 py-3">
                <Search size={18} className="text-white/40" />

                <input
                  value={lipaNamba}
                  onChange={(event) =>
                    setLipaNamba(event.target.value.replace(/[^0-9]/g, ""))
                  }
                  inputMode="numeric"
                  placeholder="Example 901245"
                  className="w-full bg-transparent outline-none placeholder:text-white/25 text-lg font-semibold"
                />
              </div>

              {matchedMerchant && (
                <button
                  onClick={() => selectMerchant(matchedMerchant)}
                  className="mt-3 w-full rounded-2xl bg-white/10 border border-white/10 p-3 flex items-center justify-between text-left"
                >
                  <span>
                    <span className="block font-semibold">{matchedMerchant.name}</span>
                    <span className="block text-xs text-white/45">
                      Matched Lipa Namba {matchedMerchant.lipaNamba}
                    </span>
                  </span>

                  <ChevronRight size={18} className="text-white/40" />
                </button>
              )}

              <button
                onClick={continueWithLipaNamba}
                disabled={!lipaNamba}
                className="mt-3 w-full rounded-2xl bg-white text-slate-950 py-3.5 font-semibold disabled:opacity-40"
              >
                Continue
              </button>
            </div>

            <section>
              <div className="flex items-center gap-2 mb-3">
                <Clock3 size={16} className="text-white/50" />
                <h3 className="font-semibold">Recently paid merchants</h3>
              </div>

              <div className="space-y-3">
                {recentlyPaidMerchants.map((item) => (
                  <ServiceRow
                    key={item.name}
                    item={item}
                    meta={`Lipa Namba ${item.lipaNamba} • ${item.subtitle}`}
                    onClick={() => selectMerchant(item)}
                  />
                ))}
              </div>
            </section>
          </motion.div>
        )}

        {activeFlow === "bills" && !selectedService && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <FlowHeader
              title="Pay biller"
              onClose={resetFlow}
              rightSlot={<MalizaBadge label={malizaOwedLabel} compact />}
            />

            <div className="space-y-3">
              {billers.map((item) => (
                <ServiceRow
                  key={item.name}
                  item={item}
                  onClick={() => setSelectedService(item)}
                />
              ))}
            </div>
          </motion.div>
        )}

        {activeFlow === "spendstory" && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <FlowHeader title="SpendStory" onClose={resetFlow} />

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-3xl bg-white/10 border border-white/10 p-4">
                <p className="text-xs text-white/50">Total spend</p>
                <h3 className="text-2xl font-bold mt-1">{formatTZS(totalSpend)}</h3>
              </div>

              <div className="rounded-3xl bg-white/10 border border-white/10 p-4">
                <p className="text-xs text-white/50">Top category</p>

                <h3 className="text-lg font-bold mt-1 truncate">
                  {spendByCategory[0]?.name || "No spend"}
                </h3>

                <p className="text-sm text-white/50 mt-1">
                  {spendByCategory[0]
                    ? formatTZS(spendByCategory[0].value)
                    : "TZS 0"}
                </p>
              </div>
            </div>

            <div className="rounded-3xl bg-white/10 border border-white/10 p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <PieChartIcon size={18} />
                <h3 className="font-semibold">Spend by category</h3>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={spendByCategory}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={82}
                      innerRadius={42}
                      paddingAngle={4}
                    >
                      {spendByCategory.map((entry, index) => (
                        <Cell
                          key={`category-${entry.name}`}
                          fill={getSpendColor(index)}
                        />
                      ))}
                    </Pie>

                    <Tooltip formatter={(value) => formatTZS(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 mt-3">
                {spendByCategory.map((item, index) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: getSpendColor(index) }}
                      />
                      <span className="truncate">{item.name}</span>
                    </div>

                    <span className="text-white/70">{formatTZS(item.value)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-white/10 border border-white/10 p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <BarChart3 size={18} />
                <h3 className="font-semibold">Bills vs merchants</h3>
              </div>

              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={spendByType}>
                    <XAxis
                      dataKey="name"
                      stroke="#94a3b8"
                      tickLine={false}
                      axisLine={false}
                    />

                    <YAxis
                      stroke="#94a3b8"
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => formatCompactTZS(Number(value))}
                    />

                    <Tooltip formatter={(value) => formatTZS(Number(value))} />

                    <Bar dataKey="value" radius={[10, 10, 0, 0]} fill="#60a5fa" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl bg-white/10 border border-white/10 p-4">
              <div className="flex items-center gap-2 mb-3">
                <FileText size={18} />
                <h3 className="font-semibold">Grouped statement</h3>
              </div>

              <div className="space-y-4">
                {groupedStatement.map((group) => (
                  <div
                    key={group.category}
                    className="rounded-2xl bg-black/20 border border-white/5 p-4"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="font-semibold">{group.category}</p>
                        <p className="text-xs text-white/45">
                          {group.items.length} transactions
                        </p>
                      </div>

                      <p className="font-bold">{formatTZS(group.total)}</p>
                    </div>

                    <div className="space-y-2">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between text-sm gap-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate">{item.title}</p>
                            <p className="text-xs text-white/40 truncate">
                              {item.rail}
                            </p>
                          </div>

                          <p className="text-white/70 shrink-0">
                            {formatTZS(Math.abs(item.amount))}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {selectedService && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <FlowHeader
              title={selectedService.name}
              onClose={resetFlow}
              rightSlot={<MalizaBadge label={malizaOwedLabel} compact />}
            />

            <div className="rounded-3xl bg-white/10 border border-white/10 p-5 mb-4 flex items-center gap-3">
              <div className="h-14 w-14 rounded-2xl bg-white/10 flex items-center justify-center">
                {selectedIcon && createElement(selectedIcon, { size: 24 })}
              </div>

              <div>
                <p className="font-semibold">{selectedService.name}</p>
                <p className="text-sm text-white/50">{selectedService.subtitle}</p>

                {selectedService.lipaNamba && (
                  <p className="text-xs text-white/35 mt-1">
                    Lipa Namba {selectedService.lipaNamba}
                  </p>
                )}
              </div>
            </div>

            <AmountPad
              amount={amount}
              setAmount={setAmount}
              title="Amount to pay"
              helper="If your balance is short, Maliza can cover the difference."
            />

            <button
              onClick={() =>
                requestPayment(
                  selectedService.name,
                  `${selectedService.subtitle} • Free forever`,
                  selectedService.lipaNamba
                    ? "TanQR / Lipa Namba"
                    : "Arcadia Network",
                )
              }
              className="w-full rounded-2xl bg-white text-slate-950 py-4 font-semibold"
            >
              Pay {selectedService.name}
            </button>
          </motion.div>
        )}

        {malizaOffer && (
          <div className="fixed inset-0 bg-black/70 flex items-end justify-center px-4 pb-4 z-50">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-md rounded-[2rem] bg-slate-950 border border-orange-200/30 p-5 shadow-2xl shadow-orange-950/20"
            >
              <MalizaBadge label={malizaOwedLabel} />

              <h3 className="text-xl font-semibold mt-4">
                {malizaOffer.blocked
                  ? "Payment blocked"
                  : "Use Maliza to complete payment?"}
              </h3>

              <p className="text-sm text-white/55 mt-2">{malizaOffer.subtitle}</p>

              <div className="rounded-2xl bg-white/10 border border-white/10 p-4 my-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-white/50">Amount</span>
                  <span>{formatTZS(malizaOffer.amount)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-white/50">Wallet balance</span>
                  <span>{formatTZS(balance)}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-white/50">Maliza covers</span>
                  <span className="font-semibold text-orange-50">
                    {formatTZS(malizaOffer.shortfall)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setMalizaOffer(null)}
                  className="rounded-2xl bg-white/10 border border-white/10 py-4 font-semibold"
                >
                  Cancel
                </button>

                <button
                  onClick={acceptMaliza}
                  disabled={malizaOffer.blocked}
                  className="rounded-2xl bg-white text-slate-950 py-4 font-semibold disabled:opacity-40"
                >
                  {malizaOffer.blocked ? "Unavailable" : "Use Maliza"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
