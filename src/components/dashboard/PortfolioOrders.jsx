import { isClosedOrder } from '../../lib/portfolioState'

export default function PortfolioOrders({ orders, onModify, onCancel }) {
  return <div className="space-y-5">{[false, true].map((closed) => {
    const rows = orders.filter((order) => isClosedOrder(order) === closed).slice().reverse()
    return <section key={String(closed)} className="surface overflow-hidden">
      <div className="flex justify-between border-b border-ink/[.07] px-6 py-5"><h2 className="text-lg font-black">{closed ? 'Closed orders' : 'Open orders'}</h2><span className="text-xs text-ink/50">{rows.length}</span></div>
      <div className="divide-y divide-ink/[.06]">{rows.map((order) => <div key={order.order_id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs">
        <div><p className="font-black">{order.trading_symbol}</p><p className="mt-1 text-ink/50">{order.transaction_type} · {order.order_type} · Filled {order.filled_quantity ?? 0}/{order.quantity}</p></div>
        <span className="font-bold uppercase">{order.status || 'Status unavailable'}</span>
        {!closed && ['open', 'pending', 'trigger pending', 'after market order req received'].includes(String(order.status).toLowerCase()) && <div className="flex gap-3"><button onClick={() => onModify(order)} className="font-bold text-cobalt">Modify</button><button onClick={() => onCancel(order)} className="font-bold text-coral">Cancel</button></div>}
      </div>)}{!rows.length && <p className="p-6 text-center text-xs text-ink/40">No {closed ? 'closed' : 'open'} orders today.</p>}</div>
    </section>
  })}</div>
}
