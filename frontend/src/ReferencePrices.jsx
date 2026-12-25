// Public catalogue snapshot only. Never use these figures for a cart or payment.
const packs = [
  ["Ponni Raw Rice", "5 kg", 485],
  ["Red Matta Rice", "5 kg", 585],
  ["Seeraga Samba", "5 kg", 845],
  ["Sona Masuri", "10 kg", 875],
];

export default function ReferencePrices() {
  return <section className="reference-prices" aria-label="Rice price guide">
    <h2>Rice price guide</h2>
    <p role="status">Online ordering and stock checks are temporarily unavailable. These prices were listed on 25 December 2026. Please confirm today's price and availability with us.</p>
    <table>
      <thead><tr><th scope="col">Rice variety</th><th scope="col">Pack</th><th scope="col">Price (INR)</th></tr></thead>
      <tbody>{packs.map(([name, weight, price]) =>
        <tr key={name}><th scope="row">{name}</th><td>{weight}</td><td>&#8377;{price}</td></tr>
      )}</tbody>
    </table>
    <p>MSS counter pickup freight is separate from the pack price.</p>
    <a href="/contact-us/">Contact Us</a>
    <button type="button" onClick={() => location.reload()}>Retry live prices</button>
  </section>;
}
