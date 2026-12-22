export default function ForecastDistribution({ quantileList }) {
  if (!quantileList?.length) {
    return <p className="mt-2 text-xs text-ink/65">The volatility percentiles are unavailable for this forecast.</p>
  }

  return (
    <table className="mt-3 w-full text-xs tabular-nums">
      <thead className="text-ink/65">
        <tr>
          <th scope="col" className="py-1.5 text-left font-semibold">Percentile</th>
          <th scope="col" className="py-1.5 text-right font-semibold">Annualized volatility</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-ink/[.07] border-t border-ink/[.07]">
        {quantileList.map(({ key, label, pct }) => (
          <tr key={key} className={key === '0.50' ? 'font-bold text-cobalt' : 'text-ink/75'}>
            <th scope="row" className="py-1.5 text-left font-medium">{label}{key === '0.50' && ' (median)'}</th>
            <td className="py-1.5 text-right"><span className="ai-highlight inline-block px-1.5 py-0.5">{pct.toFixed(1)}%</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
