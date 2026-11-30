import { getPnLStats, getTransactions } from "@/lib/actions/transaction-actions";
import { StatementTable } from "@/components/transactions/StatementTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { TrendingUp, TrendingDown, DollarSign, ListFilter, ArrowLeft, Search } from "lucide-react";
import { TransactionSearch } from "@/components/transactions/TransactionSearch";
import { PeriodFilter } from "@/components/transactions/PeriodFilter";
import { businessNow } from "@/lib/staff-attendance";
import { periodDateFilter, periodLabel, readPeriod } from "@/lib/transaction-period";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";

export default async function StatementPage(props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const searchParams = await props.searchParams;
    const search = searchParams.search as string;
    // Same period rules as the overview page
    const today = businessNow().date;
    const period = readPeriod(searchParams, today);
    const dateFilter = periodDateFilter(period);

    const [stats, transactions] = await Promise.all([
        getPnLStats(dateFilter, search),
        getTransactions(2000, dateFilter, search), // High limit for statement
    ]);

    const currentViewLabel = periodLabel(period, today);

    return (
        <div className="flex flex-col gap-8 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <Link
                        href="/transactions"
                        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-slate-900 transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Overview
                    </Link>
                    <h1 className="text-2xl font-bold tracking-tight">Full Statement</h1>
                    <p className="text-muted-foreground">Detailed transaction record for {currentViewLabel}</p>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <TransactionSearch />
                    <PeriodFilter />
                </div>
            </div>

            {/* P&L Summary Row (Compact) */}
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                <Card className="bg-green-50/50 border-green-100">
                    <CardContent className="p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Revenue</p>
                            <p className="text-xl font-bold text-green-700">₹{formatCurrency(stats.income)}</p>
                        </div>
                        <TrendingUp className="h-8 w-8 text-green-200" />
                    </CardContent>
                </Card>
                <Card className="bg-red-50/50 border-red-100">
                    <CardContent className="p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider">Expenses</p>
                            <p className="text-xl font-bold text-red-700">₹{formatCurrency(stats.expenses)}</p>
                        </div>
                        <TrendingDown className="h-8 w-8 text-red-200" />
                    </CardContent>
                </Card>
                <Card className="bg-blue-50/50 border-blue-100">
                    <CardContent className="p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Net</p>
                            <p className="text-xl font-bold text-blue-700">
                                {stats.netProfit >= 0 ? '+' : '-'}₹{formatCurrency(Math.abs(stats.netProfit))}
                            </p>
                        </div>
                        <DollarSign className="h-8 w-8 text-blue-200" />
                    </CardContent>
                </Card>
            </div>

            <Card className="shadow-sm border-slate-200 overflow-hidden">
                <CardHeader className="bg-slate-50 border-b border-slate-200 py-4">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-bold text-slate-600 uppercase tracking-widest flex items-center gap-2">
                            <ListFilter className="h-4 w-4 text-slate-400" />
                            Transaction Record ({transactions.length})
                        </CardTitle>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500 uppercase">
                            {currentViewLabel}
                        </span>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <StatementTable transactions={transactions} />
                </CardContent>
            </Card>
        </div>
    );
}
