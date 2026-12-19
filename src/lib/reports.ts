import { format } from 'date-fns'
import { Transaction } from '@/types'
import { useCountryStore } from '@/stores/countryStore'
import {
  formatMarketCurrency,
  formatMarketDate,
  getLocalizedCategoryLabel,
  getLocalizedPaymentMethodLabel,
  getTransactionSourceCurrency,
} from '@/lib/localization'
import { convertMinorUnits } from '@/lib/currency'

export function exportCSV(
  transactions: Transaction[],
  currency?: string,
  periodName = 'all'
) {
  const { countryCode, language } = useCountryStore.getState()
  const activeCountry = currency === 'TWD' ? 'TW' : currency === 'INR' ? 'IN' : countryCode
  const activeCurrency = activeCountry === 'TW' ? 'TWD' : 'INR'

  const headers = [
    'Date',
    'Type',
    `Amount (${activeCurrency})`,
    'Category',
    'Merchant',
    'Description',
    'Payment Method',
    'Tags',
    'Notes',
  ]

  const rows = transactions.map((tx) => {
    const convertedMinor = convertMinorUnits(
      tx.amount_minor,
      getTransactionSourceCurrency(tx),
      activeCurrency
    )
    const primaryAmount = convertedMinor / 100
    const categoryLabel = getLocalizedCategoryLabel(
      tx.category?.id || tx.category_id || tx.category?.name,
      activeCountry,
      language
    )
    const paymentLabel = getLocalizedPaymentMethodLabel(
      tx.payment_method,
      activeCountry,
      language
    )

    return [
      tx.date,
      tx.type,
      primaryAmount.toFixed(activeCurrency === 'TWD' ? 0 : 2),
      categoryLabel,
      tx.merchant || '',
      tx.description || '',
      paymentLabel,
      tx.tags?.join('; ') || '',
      tx.notes || '',
    ]
  })

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const cleanPeriod = periodName.toLowerCase().replace(/[^a-z0-9]/g, '-')
  link.download = `spendwise-${activeCountry.toLowerCase()}-${cleanPeriod}-${format(new Date(), 'yyyyMMdd')}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function exportPrintablePDFReport(
  transactions: Transaction[],
  currency?: string,
  incomeMinor = 0,
  expenseMinor = 0,
  periodTitle = 'Monthly Statement',
  budgetLimitMinor?: number
) {
  const { countryCode, language } = useCountryStore.getState()
  const activeCountry = currency === 'TWD' ? 'TW' : currency === 'INR' ? 'IN' : countryCode
  const activeCurrency = activeCountry === 'TW' ? 'TWD' : 'INR'
  const marketLabel = activeCountry === 'TW' ? 'Taiwan · TWD (NT$)' : 'India · INR (₹)'
  const fmt = (m: number) => formatMarketCurrency(m, activeCountry, language)
  const now = new Date()
  const netMinor = incomeMinor - expenseMinor
  const savingsRatePct =
    incomeMinor > 0 ? Math.max(0, (netMinor / incomeMinor) * 100).toFixed(1) : '0'

  const categoryMap = new Map<string, { name: string; total: number; count: number }>()
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((tx) => {
      const catName = getLocalizedCategoryLabel(
        tx.category?.id || tx.category_id || tx.category?.name,
        activeCountry,
        language
      )
      const cur = categoryMap.get(catName) || { name: catName, total: 0, count: 0 }
      cur.total += convertMinorUnits(tx.amount_minor, getTransactionSourceCurrency(tx), activeCurrency)
      cur.count += 1
      categoryMap.set(catName, cur)
    })
  const categorySummary = Array.from(categoryMap.values()).sort((a, b) => b.total - a.total)

  const rowsHtml = transactions
    .map((tx, idx) => {
      const isIncome = tx.type === 'income'
      const catName = getLocalizedCategoryLabel(
        tx.category?.id || tx.category_id || tx.category?.name,
        activeCountry,
        language
      )
      const payLabel = getLocalizedPaymentMethodLabel(
        tx.payment_method,
        activeCountry,
        language
      )
      return `
        <tr style="border-bottom: 1px solid #e4e4e7; font-size: 11.5px; background: ${idx % 2 === 0 ? '#ffffff' : '#fafafa'};">
          <td style="padding: 8px 10px; white-space: nowrap; color: #52525b;">${formatMarketDate(tx.date, activeCountry, language)}</td>
          <td style="padding: 8px 10px; font-weight: 600; color: #09090b;">${tx.merchant || tx.description || catName}</td>
          <td style="padding: 8px 10px;">
            <span style="background: #f4f4f5; padding: 2px 7px; border-radius: 4px; font-size: 10.5px; color: #27272a; font-weight: 500;">
              ${catName}
            </span>
          </td>
          <td style="padding: 8px 10px; color: #52525b;">${payLabel}</td>
          <td style="padding: 8px 10px; text-align: right; font-weight: 700; color: ${isIncome ? '#09090b' : '#991b1b'}; white-space: nowrap;">
            ${isIncome ? '+' : '-'}${fmt(convertMinorUnits(tx.amount_minor, getTransactionSourceCurrency(tx), activeCurrency))}
          </td>
        </tr>
      `
    })
    .join('')

  const catRowsHtml = categorySummary
    .slice(0, 10)
    .map((c) => {
      const pct = expenseMinor > 0 ? ((c.total / expenseMinor) * 100).toFixed(1) : '0'
      return `
        <tr style="border-bottom: 1px solid #e4e4e7; font-size: 11px;">
          <td style="padding: 6px 10px; font-weight: 600; color: #18181b;">${c.name}</td>
          <td style="padding: 6px 10px; text-align: center; color: #52525b;">${c.count}</td>
          <td style="padding: 6px 10px; text-align: right; font-weight: 700; color: #09090b;">${fmt(c.total)}</td>
          <td style="padding: 6px 10px; text-align: right; font-weight: 600; color: #3f3f46;">${pct}%</td>
        </tr>
      `
    })
    .join('')

  const budgetInfoCard = budgetLimitMinor
    ? `
    <div class="stat-card">
      <div class="stat-label">Budget Allocated</div>
      <div class="stat-val">${fmt(budgetLimitMinor)}</div>
      <div style="font-size: 10px; color: #71717a; margin-top: 2px;">
        ${((expenseMinor / budgetLimitMinor) * 100).toFixed(1)}% utilized
      </div>
    </div>
  `
    : ''

  const html = `
    <!DOCTYPE html>
    <html lang="${activeCountry === 'TW' && language === 'zh-TW' ? 'zh-Hant-TW' : activeCountry === 'IN' ? 'en-IN' : 'en'}">
      <head>
        <meta charset="utf-8" />
        <title>SpendWise AI — ${periodTitle} (${activeCurrency})</title>
        <style>
          @page { size: A4; margin: 12mm; }
          * { box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #09090b;
            margin: 0;
            padding: 24px;
            background: #ffffff;
          }
          .action-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f4f4f5;
            border: 1px solid #d4d4d8;
            border-radius: 10px;
            padding: 12px 18px;
            margin-bottom: 24px;
          }
          .btn {
            background: #09090b;
            color: #ffffff;
            border: none;
            padding: 9px 18px;
            border-radius: 8px;
            font-weight: 600;
            font-size: 13px;
            cursor: pointer;
          }
          .btn-secondary {
            background: #ffffff;
            color: #27272a;
            border: 1px solid #d4d4d8;
            margin-left: 8px;
          }
          .header {
            border-bottom: 2px solid #09090b;
            padding-bottom: 14px;
            margin-bottom: 20px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; color: #09090b; }
          .subtitle { font-size: 12.5px; color: #71717a; margin-top: 3px; }
          .badge {
            background: #f4f4f5;
            color: #18181b;
            font-size: 11px;
            padding: 5px 10px;
            border-radius: 6px;
            font-weight: 600;
            border: 1px solid #d4d4d8;
          }
          .stats-grid {
            display: grid;
            grid-template-columns: repeat(${budgetLimitMinor ? '5' : '4'}, 1fr);
            gap: 10px;
            margin-bottom: 22px;
          }
          .stat-card {
            border: 1px solid #e4e4e7;
            border-radius: 10px;
            padding: 12px;
            background: #fafafa;
          }
          .stat-label { font-size: 10px; color: #71717a; text-transform: uppercase; font-weight: 700; letter-spacing: 0.06em; }
          .stat-val { font-size: 17px; font-weight: 700; color: #09090b; margin-top: 4px; font-variant-numeric: tabular-nums; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th {
            text-align: left;
            padding: 8px 10px;
            font-size: 10.5px;
            text-transform: uppercase;
            color: #3f3f46;
            border-bottom: 2px solid #d4d4d8;
            background: #f4f4f5;
            font-weight: 700;
          }
          .section-title { font-weight: 700; font-size: 13.5px; color: #09090b; margin-top: 20px; margin-bottom: 6px; display: flex; justify-content: space-between; }
          .footer { margin-top: 28px; border-top: 1px solid #e4e4e7; padding-top: 12px; font-size: 10px; color: #71717a; display: flex; justify-content: space-between; }
          @media print { .action-bar { display: none !important; } body { padding: 0 !important; } }
        </style>
      </head>
      <body>
        <div class="action-bar">
          <div>
            <strong style="color: #09090b; font-size: 13.5px;">SpendWise AI Statement Ready</strong>
            <p style="margin: 2px 0 0; font-size: 11px; color: #52525b;">Click "Print or Save as PDF" and choose "Save as PDF".</p>
          </div>
          <div>
            <button class="btn" onclick="window.print()">Print or Save as PDF</button>
            <button class="btn btn-secondary" onclick="window.close()">Close</button>
          </div>
        </div>

        <div class="header">
          <div>
            <div class="brand">SpendWise AI — Financial Statement</div>
            <div class="subtitle">${periodTitle}</div>
          </div>
          <div style="text-align: right;">
            <span class="badge">${marketLabel}</span>
            <div style="font-size: 11px; color: #71717a; margin-top: 6px;">
              Generated: ${format(now, 'dd MMM yyyy, HH:mm')}
            </div>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">Total Expenses</div>
            <div class="stat-val" style="color: #991b1b;">${fmt(expenseMinor)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Income</div>
            <div class="stat-val">${fmt(incomeMinor)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Net Balance</div>
            <div class="stat-val" style="color: ${netMinor >= 0 ? '#09090b' : '#991b1b'};">${fmt(netMinor)}</div>
            <div style="font-size: 10px; color: #71717a; margin-top: 2px;">${netMinor >= 0 ? 'Surplus' : 'Deficit'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Savings Rate</div>
            <div class="stat-val">${savingsRatePct}%</div>
            <div style="font-size: 10px; color: #71717a; margin-top: 2px;">Of total income</div>
          </div>
          ${budgetInfoCard}
        </div>

        ${
          categorySummary.length > 0
            ? `
          <div class="section-title">
            <span>Category Spending Breakdown</span>
            <span style="font-size: 11px; font-weight: normal; color: #71717a;">${categorySummary.length} Categories</span>
          </div>
          <table style="margin-bottom: 20px;">
            <thead>
              <tr>
                <th>Category</th>
                <th style="text-align: center;">Transactions</th>
                <th style="text-align: right;">Total Spent</th>
                <th style="text-align: right;">Share (%)</th>
              </tr>
            </thead>
            <tbody>${catRowsHtml}</tbody>
          </table>
        `
            : ''
        }

        <div class="section-title">
          <span>Transaction Ledger</span>
          <span style="font-size: 11px; font-weight: normal; color: #71717a;">${transactions.length} Records</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Merchant / Description</th>
              <th>Category</th>
              <th>Payment Method</th>
              <th style="text-align: right;">Amount (${activeCurrency})</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="5" style="text-align: center; padding: 20px; color: #71717a;">No transactions found for this period.</td></tr>'}
          </tbody>
        </table>

        <div class="footer">
          <span>SpendWise AI — Black Label</span>
          <span>Market: ${marketLabel}</span>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 350);
          };
        </script>
      </body>
    </html>
  `

  const printWindow = window.open('', '_blank', 'width=980,height=850')
  if (printWindow) {
    printWindow.document.open()
    printWindow.document.write(html)
    printWindow.document.close()
  } else {
    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    document.body.appendChild(iframe)
    const doc = iframe.contentWindow?.document
    if (doc) {
      doc.open()
      doc.write(html)
      doc.close()
      setTimeout(() => {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
        setTimeout(() => document.body.removeChild(iframe), 2000)
      }, 500)
    }
  }
}
