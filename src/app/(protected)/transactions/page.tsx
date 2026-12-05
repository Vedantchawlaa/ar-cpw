import { getPnLStats, getTransactions } from "@/lib/actions/transaction-actions";
import { getMonthlyBalance } from "@/lib/actions/balance-actions";
import { getBalanceCheckHistory } from "@/lib/actions/bank-balance-actions";
import { businessNow } from "@/lib/staff-attendance";
import { TransactionForm } from "@/components/transactions/TransactionForm";
import { TransactionList } from "@/components/transactions/TransactionList";
import { BalanceWidget } from "@/components/transactions/BalanceWidget";
import { DailyBalanceCheck } from "@/components/transactions/DailyBalanceCheck";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
// @ts-ignore
import { TrendingUp, TrendingDown, DollarSign, ListFilter } from "lucide-react";
import { PeriodFilter } from "@/components/transactions/PeriodFilter";
import { periodDateFilter, periodLabel, readPeriod } from "@/lib/transaction-period";
import { ExpensePieChart } from "@/components/transactions/ExpensePieChart";
import { TransactionSearch } from "@/components/transactions/TransactionSearch";
import { SyncButton } from "@/components/transactions/SyncButton";
import { ImportTransactions } from "@/components/transactions/ImportTransactions";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";
import { RealtimeListener } from "@/components/RealtimeListener";
import { FundAllocationCard } from "@/components/transactions/FundAllocationCard";
import { getFundAllocation } from "@/lib/actions/fund-allocation-actions";

export default async function TransactionsPage(props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const searchParams = await props.searchParams;
    const search = searchParams.search as string;
    // Period: one month (default), any window of days/months, or all time
    const today = businessNow().date;
    const period = readPeriod(searchParams, today);
    const range = period.kind;
    const dateFilter = periodDateFilter(period);

    const selectedMonth = period.kind === "month" ? period.month : Number(today.slice(5, 7)) - 1;
    const selectedYear = period.kind === "month" ? period.year : Number(today.slice(0, 4));

    // Independent loads, run in parallel (each is a round trip to the database)
    const [stats, allTransactions, monthlyBalance, fundAllocation, balanceChecks] = await Promise.all([
        getPnLStats(dateFilter, search),
        getTransactions(500, dateFilter, search),
        // Monthly balance for the reconciliation widget
        range === "month" ? getMonthlyBalance(selectedMonth, selectedYear) : null,
        // Fund allocation works per calendar month, ignoring the search box
        range === "month" ? getFundAllocation(selectedMonth, selectedYear) : null,
        // Daily bank + cash check
        getBalanceCheckHistory(14),
    ]);
    const displayTransactions = allTransactions.slice(0, 6);

    const todayCheck = balanceChecks[0]?.day === businessNow().date ? balanceChecks[0] : null;
    // The daily check that set this month's Actual Cash in Hand (its bank + cash), if any
    const monthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
    const syncedCheck = balanceChecks.find((c) => c.day.startsWith(monthKey) && Math.abs(c.total - (monthlyBalance?.endingBalance ?? NaN)) < 0.01) ?? null;

    // Aggregate expenses for the pie chart using all period transactions
    const expenseDataMap: Record<string, number> = {};
    allTransactions.forEach((t: any) => {
        if (t.type === 'EXPENSE') {
            expenseDataMap[t.category] = (expenseDataMap[t.category] || 0) + Number(t.amount);
        }
    });

    const expenseData = Object.entries(expenseDataMap).map(([category, amount]) => ({
        category,
        amount
    }));

    // Dynamic Labels based on filter
    const currentViewLabel = periodLabel(period, today);
    const subTextLabel = range === "month" ? "This month's performance" : range === "all" ? "All-time performance" : `Performance for ${currentViewLabel}`;

    return (
        <div className="flex flex-col gap-8 p-6">
            <RealtimeListener tables={['Transaction']} />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Financial Overview</h1>
                    <p className="text-muted-foreground flex items-center gap-1">
                        Viewing <span className="text-slate-900 font-semibold">{currentViewLabel}</span>
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <TransactionSearch />
                    <PeriodFilter />
                    <ImportTransactions />
                    <SyncButton />
                </div>
            </div>

            {/* P&L Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="border-l-4 border-l-green-500 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-bold text-slate-500 uppercase tracking-wider">Total Revenue</CardTitle>
                        <TrendingUp className="h-4 w-4 text-green-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-green-600">₹{formatCurrency(stats.income)}</div>
                        <p className="text-xs text-muted-foreground mt-1">{subTextLabel}</p>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-red-500 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-bold text-slate-500 uppercase tracking-wider">Total Expenses</CardTitle>
                        <TrendingDown className="h-4 w-4 text-red-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-red-600">₹{formatCurrency(stats.expenses)}</div>
                        <p className="text-xs text-muted-foreground mt-1">{subTextLabel}</p>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-blue-500 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-bold text-slate-500 uppercase tracking-wider">Net Profit</CardTitle>
                        <DollarSign className="h-4 w-4 text-blue-600" />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-3xl font-bold ${stats.netProfit >= 0 ? 'text-blue-600' : 'text-red-500'}`}>
                            {stats.netProfit >= 0 ? '+' : '-'}₹{formatCurrency(Math.abs(stats.netProfit))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{stats.netProfit >= 0 ? "You're profitable!" : "In loss for this period"}</p>
                    </CardContent>
                </Card>
            </div>

            {fundAllocation && (fundAllocation.ok ? (
                <FundAllocationCard
                    summary={fundAllocation.summary}
                    month={fundAllocation.month}
                    year={fundAllocation.year}
                    monthLabel={currentViewLabel}
                    today={today}
                />
            ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{fundAllocation.error}</div>
            ))}

            <div className="grid gap-8 lg:grid-cols-3">
                {/* Transaction Entry Form & Chart */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="sticky top-6 space-y-6">
                        <TransactionForm />
                        {range === "month" && (
                            <BalanceWidget
                                // remount when the saved balances change (e.g. after a daily check)
                                key={`${selectedMonth}-${selectedYear}-${monthlyBalance?.startingBalance}-${monthlyBalance?.endingBalance}`}
                                syncedFrom={syncedCheck?.day ?? null}
                                month={selectedMonth}
                                year={selectedYear}
                                income={stats.income}
                                expenses={stats.expenses}
                                initialStarting={monthlyBalance?.startingBalance ?? 0}
                                initialEnding={monthlyBalance?.endingBalance ?? null}
                                carriedForward={monthlyBalance?.carriedForward ?? false}
                            />
                        )}
                        <DailyBalanceCheck key={todayCheck?.id ?? "none"} today={todayCheck} history={balanceChecks} />
                        <ExpensePieChart data={expenseData} />
                    </div>
                </div>

                {/* Transaction History */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b">
                        <div>
                            <h2 className="text-lg font-bold tracking-tight">Statement</h2>
                            <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest">{currentViewLabel}</p>
                        </div>
                        <div className="h-8 px-3 rounded-full bg-slate-100 flex items-center gap-2 text-[10px] font-bold text-slate-500">
                            <ListFilter className="h-3 w-3" />
                            SHOWING LATEST {displayTransactions.length}
                        </div>
                    </div>
                    <TransactionList transactions={displayTransactions} />

                    <div className="pt-4 flex justify-center">
                        <Link
                            href={`/transactions/statement?${new URLSearchParams(Object.fromEntries(Object.entries(searchParams).map(([k, v]) => [k, String(v)]))).toString()}`}
                            className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors py-2 px-4 rounded-full bg-blue-50 hover:bg-blue-100"
                        >
                            View More Statement
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
